import { ConflictException,ForbiddenException,NotFoundException,UnprocessableEntityException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Auditoria,Contexto,interno } from '../../auditoria/auditoria.module';
import { Usuario } from '../../identidad/seguridad';
import { BaseDatos,Conexion } from '../../../infra/db';
import { GestionRutas } from '../../operativos/operativos.module';
import { Padron } from '../../padron/padron.module';
import type { RegistrarInspeccionCasoUso } from '../aplicacion/registrar-inspeccion.caso-uso';
import { ActaPendiente,ArchivoEvidencia,CargaEvidencia,DespachoInspecciones,Evidencia,Inspecciones,RepositorioActas,TareaActa,TransaccionActa } from '../dominio/contratos';
import { EvidenciaInvalida } from '../dominio/errores';
import { archivoValido } from '../dominio/evidencia';
import { Ficha,codigoActa,huellaFicha,sha256 } from '../dominio/inspeccion';
import { Objetos } from './almacen-s3';

type Fila={id:string;operacion:string;prestador_id:string;inspector_id:string;estado:string;huella:string;acta_objeto:string|null;acta_hash:string|null;plazo:Date|null;fecha?:Date|string};

export class RepositorioInspeccionesPostgres implements Inspecciones,RepositorioActas,DespachoInspecciones {
  constructor(private db:BaseDatos,private rutas:GestionRutas,private padron:Padron,private objetos:Objetos,private audit:Auditoria,private registro:RegistrarInspeccionCasoUso) {}
  async subir(file:ArchivoEvidencia|undefined,b:CargaEvidencia,u:Usuario){
    const permite=b.tipo==='DESCARGO' ? u.rol==='PRESTADOR'&&u.prestador_id===b.prestador_id : u.rol==='INSPECTOR'&&await this.rutas.tienePrestador(u.id,b.prestador_id);
    if(!permite) throw new ForbiddenException('No tienes acceso a esa evidencia');
    await this.padron.uno(b.prestador_id);
    if(!file||!archivoValido(b.tipo,file.mimetype,file.buffer)||sha256(file.buffer)!==b.sha256) throw new UnprocessableEntityException('Formato, tamaño o integridad inválidos');
    const id=randomUUID(),objeto='originales/'+id;
    await this.objetos.guardar(objeto,file.buffer,file.mimetype);
    try {
      return await this.db.una('INSERT INTO evidencias(id,prestador_id,autor,tipo,mime,objeto,sha256,bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,tipo,sha256,bytes,fecha',[id,b.prestador_id,u.id,b.tipo,file.mimetype,objeto,b.sha256,file.buffer.length]);
    } catch(error) {
      await this.objetos.borrar(objeto).catch(()=>{});
      throw error;
    }
  }
  private async ruta(f:Ficha,u:string,cx:Conexion){
    if(!await this.rutas.autorizada(u,f.prestador_id,f.ruta_id,f.version,cx)) throw new ForbiddenException('Ruta, prestador o versión sin asignar');
  }
  private async operacion(f:Ficha,u:string,huella:string,cx:Conexion){
    await cx.query('INSERT INTO inspecciones(operacion,prestador_id,inspector_id,ruta_id,version,formulario,foto,firma,huella) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(operacion) DO NOTHING',[f.operacion,f.prestador_id,u,f.ruta_id,f.version,JSON.stringify(f.formulario),f.foto,f.firma,huella]);
    const row=await this.db.una<Fila>('SELECT * FROM inspecciones WHERE operacion=$1 FOR UPDATE',[f.operacion],cx);
    if(row!.inspector_id!==u) throw new ForbiddenException('Operación ajena');
    if(row!.huella!==huella) throw new ConflictException('La operación ya existe con otro contenido');
    return row!;
  }
  async borrador(f:Ficha,u:string){
    return this.db.transaccion(async cx=>{
      await this.ruta(f,u,cx);
      return this.operacion(f,u,huellaFicha(f),cx);
    }).catch(e=>{if(e.code==='23503')throw new UnprocessableEntityException('Referencias de evidencia inexistentes');throw e;});
  }
  async confirmar(f:Ficha,u:string,c:Contexto){
    return this.db.transaccion(cx=>this.registro.ejecutar(f,u,{
      operacion:(datos,inspector,huella)=>this.operacion(datos,inspector,huella,cx),
      comprobarRuta:(datos,inspector)=>this.ruta(datos,inspector,cx),
      vincular:async (datos,inspector,id)=>{
        const r=await this.db.filas<Evidencia>('UPDATE evidencias SET inspeccion_id=$1 WHERE inspeccion_id IS NULL AND prestador_id=$2 AND autor=$3 AND ((id=$4 AND tipo=\'FOTO\') OR (id=$5 AND tipo=\'FIRMA\')) RETURNING id,tipo,objeto,sha256',[id,datos.prestador_id,inspector,datos.foto,datos.firma],cx);
        if(r.length!==2) throw new EvidenciaInvalida('Foto o firma ajena, inválida o ya vinculada');
        return r;
      },
      confirmar:async id=>{
        const resultado=await this.db.una<Fila>("UPDATE inspecciones SET estado='RECIBIDA',fecha=now() WHERE id=$1 RETURNING *",[id],cx);
        await this.audit.registrar(cx,c,'INSPECCION_CONFIRMADA',id);
        await cx.query("INSERT INTO outbox(tipo,recurso,datos) VALUES('EMITIR',$1,'{}')",[id]);
        return resultado!;
      },
    })).catch(e=>{if(e instanceof EvidenciaInvalida||e.code==='23503')throw new UnprocessableEntityException(e.message);throw e;});
  }
  listar(u:Usuario){
    const filtro=u.rol==='INSPECTOR'?'i.inspector_id=$1':u.rol==='PRESTADOR'?"i.prestador_id=$1 AND i.estado<>'BORRADOR'":'true';
    return this.db.filas(
      'SELECT i.id,i.operacion,i.prestador_id,i.inspector_id,i.estado,i.fecha,i.plazo,i.acta_hash,i.version,i.formulario,p.nombre AS prestador_nombre,p.direccion AS prestador_direccion,p.distrito AS prestador_distrito,o.nombre AS operativo_nombre FROM inspecciones i LEFT JOIN prestadores p ON p.id=i.prestador_id LEFT JOIN rutas r ON r.id=i.ruta_id LEFT JOIN operativos o ON o.id=r.operativo_id WHERE '+filtro+' ORDER BY i.fecha DESC LIMIT 200',
      u.rol==='INSPECTOR'?[u.id]:u.rol==='PRESTADOR'?[u.prestador_id]:[],
    );
  }
  async propia(operacion:string,u:Usuario,cx:Conexion=this.db.pool){
    const i=await this.db.una<Fila>('SELECT * FROM inspecciones WHERE operacion=$1',[operacion],cx);
    if(!i)throw new NotFoundException('Inspección inexistente');
    if((u.rol==='INSPECTOR'&&i.inspector_id!==u.id)||(u.rol==='PRESTADOR'&&(i.prestador_id!==u.prestador_id||i.estado==='BORRADOR')))throw new ForbiddenException('Inspección ajena');
    return i;
  }
  async descargarPdf(operacion:string,u:Usuario){
    const i=await this.propia(operacion,u);
    if(i.estado!=='EMITIDA'||!i.acta_objeto)throw new NotFoundException('Acta no disponible');
    const bytes=await this.objetos.obtener(i.acta_objeto);
    if(sha256(bytes)!==i.acta_hash)throw new UnprocessableEntityException('El acta no coincide con su hash');
    const p=await this.padron.uno(i.prestador_id);
    return {contenido:bytes,archivo:codigoActa(p.nombre,i.fecha,i.operacion)+'.pdf'};
  }
  async pdf(operacion:string,u:Usuario){
    return (await this.descargarPdf(operacion,u)).contenido;
  }
  actualizar(operacion:string,c:Contexto,datos:{motivo:string}|{plazo:string}){
    return this.db.transaccion(async cx=>{
      const i='motivo' in datos
        ? await this.db.una<Fila>("UPDATE inspecciones SET estado='ANULADA' WHERE operacion=$1 AND estado='EMITIDA' RETURNING *",[operacion],cx)
        : await this.db.una<Fila>("UPDATE inspecciones SET plazo=$1 WHERE operacion=$2 AND estado='EMITIDA' RETURNING *",[datos.plazo,operacion],cx);
      if(!i)throw new ConflictException('Se necesita un acta emitida');
      await this.audit.registrar(cx,c,'motivo' in datos?'ACTA_ANULADA':'PLAZO_ESTABLECIDO',i.id,datos);
      return i;
    });
  }
  async vincularDescargo(inspeccion:string,prestador:string,actor:string,ids:string[],cx:Conexion){
    const {rowCount}=await cx.query("UPDATE evidencias SET inspeccion_id=$1 WHERE prestador_id=$2 AND autor=$3 AND tipo='DESCARGO' AND inspeccion_id IS NULL AND id=ANY($4::uuid[])",[inspeccion,prestador,actor,ids]);
    if(rowCount!==ids.length)throw new UnprocessableEntityException('Prueba ajena, ya vinculada o duplicada');
  }
  metricas(desde:string,hasta:string){
    return this.db.filas<{prestador_id:string;total:number}>("SELECT prestador_id,count(*)::int AS total FROM inspecciones WHERE estado IN('RECIBIDA','EMITIDA') AND fecha BETWEEN $1 AND $2 GROUP BY prestador_id",[desde,hasta]);
  }

  trabajar(id:string,procesar:(tarea:TareaActa,acta:ActaPendiente,tx:TransaccionActa)=>Promise<void>) {
    return this.db.transaccion(async cx=>{
      const tarea=await this.db.una<TareaActa>('SELECT id,tipo,recurso FROM outbox WHERE id=$1 AND procesada IS NULL AND agota IS NULL FOR UPDATE',[id],cx);
      if(!tarea)return;
      const acta=await this.db.una<ActaPendiente>('SELECT * FROM inspecciones WHERE id=$1 FOR UPDATE',[tarea.recurso],cx);
      if(!acta)throw new Error('Inspección no registrada');
      const contexto={...interno,correlacion:tarea.id};
      await procesar(tarea,acta,{
        prestador:id=>this.padron.uno(id,cx),
        contexto:async actual=>{
          const detalle=await this.db.una<{
            ruc:string;razon:string;categoria:string;direccion:string;distrito:string;
            latitud:number;longitud:number;formal:boolean;verificacion:string;
            operativo:string|null;ruta_version:number|null;inspector:string|null;
          }>(
            `SELECT p.ruc,p.razon,p.categoria,p.direccion,p.distrito,p.latitud,p.longitud,p.formal,p.verificacion,
                    o.nombre AS operativo,r.version AS ruta_version,u.nombre AS inspector
               FROM prestadores p
               LEFT JOIN rutas r ON r.id=$2
               LEFT JOIN operativos o ON o.id=r.operativo_id
               LEFT JOIN usuarios u ON u.id=$3
              WHERE p.id=$1`,
            [actual.prestador_id,actual.ruta_id??null,actual.inspector_id??null],
            cx,
          );
          return {
            operacion:actual.operacion,
            prestadorId:actual.prestador_id,
            fecha:actual.fecha,
            version:actual.version??detalle?.ruta_version??undefined,
            operativo:detalle?.operativo??undefined,
            inspector:detalle?.inspector??undefined,
            ruc:detalle?.ruc,
            razon:detalle?.razon,
            categoria:detalle?.categoria,
            direccion:detalle?.direccion,
            distrito:detalle?.distrito,
            latitud:detalle?.latitud,
            longitud:detalle?.longitud,
            formal:detalle?.formal,
            verificacion:detalle?.verificacion,
          };
        },
        firma:async acta=>{
          const resultado=await this.db.una<{objeto:string;sha256:string}>("SELECT objeto,sha256 FROM evidencias WHERE id=$1 AND inspeccion_id=$2 AND tipo='FIRMA'",[acta.firma,acta.id],cx);
          if(!resultado)throw new Error('Firma no encontrada');
          return resultado;
        },
        emitir:async (id,objeto,hash)=>{
          await cx.query("UPDATE inspecciones SET estado='EMITIDA',acta_objeto=$1,acta_hash=$2 WHERE id=$3",[objeto,hash,id]);
          await this.audit.registrar(cx,contexto,'ACTA_EMITIDA',id,{hash});
          await cx.query("INSERT INTO outbox(tipo,recurso,datos) VALUES('AVISAR',$1,'{}') ON CONFLICT DO NOTHING",[id]);
        },
        notificar:async id=>{await this.audit.registrar(cx,contexto,'ACTA_NOTIFICADA',id);},
      });
      await cx.query('UPDATE outbox SET procesada=now(),error=NULL WHERE id=$1',[id]);
    });
  }

  reintentarTrabajo(id:string,error:unknown){
    return this.db.pool.query("UPDATE outbox SET intentos=intentos+1,publicada=NULL,proxima=now()+interval '5 seconds',error=$1,agota=CASE WHEN tipo='AVISAR' AND intentos+1>=3 THEN now() ELSE NULL END WHERE id=$2 AND procesada IS NULL",[String(error).slice(0,1000),id]);
  }

  despacharTrabajos(publicar:(id:string)=>Promise<void>){
    return this.db.transaccion(async cx=>{
      const pendientes=await this.db.filas<{id:string}>("SELECT id FROM outbox WHERE procesada IS NULL AND agota IS NULL AND proxima<=now() AND(publicada IS NULL OR publicada<now()-interval '2 minutes') ORDER BY proxima LIMIT 30 FOR UPDATE SKIP LOCKED",[],cx);
      for(const item of pendientes){
        await publicar(item.id);
        await cx.query('UPDATE outbox SET publicada=now() WHERE id=$1',[item.id]);
      }
    });
  }
}
