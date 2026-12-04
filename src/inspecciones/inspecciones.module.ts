import { Body, ConflictException, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, Post, Req, Res, UnprocessableEntityException, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { Response } from 'express';
import { z } from 'zod';
import { Auditoria, AuditoriaModule, Contexto, contexto } from '../auditoria/auditoria.module';
import { Roles, Solicitud, Usuario } from '../identidad/seguridad';
import { BaseDatos, Conexion } from '../infra/db';
import { instante,texto,uuid,Validar } from '../infra/http';
import { Operativos,OperativosModule } from '../operativos/operativos.module';
import { Padron,PadronModule } from '../padron/padron.module';
import { ConfirmarInspeccion, Evidencia, EvidenciaInvalida } from './aplicacion/confirmar';
import { archivoValido,Ficha,huellaFicha,sha256 } from './dominio/inspeccion';
import { Objetos,ObjetosModule } from './infraestructura/objetos';

const ficha=z.object({operacion:uuid,prestador_id:uuid,ruta_id:uuid,version:z.number().int().positive(),formulario:z.record(z.unknown()),foto:uuid,firma:uuid}).strict().refine(x=>x.foto!==x.firma);
const carga=z.object({prestador_id:uuid,tipo:z.enum(['FOTO','FIRMA','DESCARGO']),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
type Archivo={mimetype:string;buffer:Buffer};
type Fila={id:string;operacion:string;prestador_id:string;inspector_id:string;estado:string;huella:string;acta_objeto:string|null;acta_hash:string|null;plazo:Date|null};

@Injectable()
export class Inspecciones {
  constructor(private db:BaseDatos,private rutas:Operativos,private padron:Padron,private objetos:Objetos,private audit:Auditoria) {}
  async subir(file:Archivo|undefined,b:z.infer<typeof carga>,u:Usuario){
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
    return this.db.transaccion(cx=>new ConfirmarInspeccion(this.objetos).ejecutar(f,u,{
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
    const filtro=u.rol==='INSPECTOR'?'inspector_id=$1':u.rol==='PRESTADOR'?"prestador_id=$1 AND estado<>'BORRADOR'":'true';
    return this.db.filas('SELECT id,operacion,prestador_id,inspector_id,estado,fecha,plazo,acta_hash FROM inspecciones WHERE '+filtro+' ORDER BY fecha DESC LIMIT 200',u.rol==='INSPECTOR'?[u.id]:u.rol==='PRESTADOR'?[u.prestador_id]:[]);
  }
  async propia(operacion:string,u:Usuario,cx:Conexion=this.db.pool){
    const i=await this.db.una<Fila>('SELECT * FROM inspecciones WHERE operacion=$1',[operacion],cx);
    if(!i)throw new NotFoundException('Inspección inexistente');
    if((u.rol==='INSPECTOR'&&i.inspector_id!==u.id)||(u.rol==='PRESTADOR'&&(i.prestador_id!==u.prestador_id||i.estado==='BORRADOR')))throw new ForbiddenException('Inspección ajena');
    return i;
  }
  async pdf(operacion:string,u:Usuario){
    const i=await this.propia(operacion,u);
    if(i.estado!=='EMITIDA'||!i.acta_objeto)throw new NotFoundException('Acta no disponible');
    const bytes=await this.objetos.obtener(i.acta_objeto);
    if(sha256(bytes)!==i.acta_hash)throw new UnprocessableEntityException('El acta no coincide con su hash');
    return bytes;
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
}

@ApiTags('Inspecciones') @ApiBearerAuth()
@Controller()
class InspeccionesController {
  constructor(private s:Inspecciones) {}
  @Post('evidencias') @Roles('INSPECTOR','PRESTADOR')
  @UseInterceptors(FileInterceptor('archivo',{limits:{fileSize:5*1024*1024}}))
  @ApiConsumes('multipart/form-data')
  @ApiBody({schema:{type:'object',required:['archivo','prestador_id','tipo','sha256'],properties:{archivo:{type:'string',format:'binary'},prestador_id:{type:'string',format:'uuid'},tipo:{type:'string'},sha256:{type:'string'}}}})
  subir(@UploadedFile() f:Archivo,@Body(new Validar(carga)) b:z.infer<typeof carga>,@Req() r:Solicitud){return this.s.subir(f,b,r.usuario);}
  @Post('inspecciones') @Roles('INSPECTOR')
  guardar(@Body(new Validar(ficha)) f:Ficha,@Req() r:Solicitud){return this.s.borrador(f,r.usuario.id);}
  @Post('inspecciones/:operacion/confirmar') @Roles('INSPECTOR')
  confirmar(@Param('operacion',new Validar(uuid)) id:string,@Body(new Validar(ficha)) f:Ficha,@Req() r:Solicitud){
    if(id!==f.operacion)throw new ConflictException('El identificador de operación no coincide');
    return this.s.confirmar(f,r.usuario.id,contexto(r));
  }
  @Get('inspecciones') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  listar(@Req() r:Solicitud){return this.s.listar(r.usuario);}
  @Get('inspecciones/:operacion') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  recuperar(@Param('operacion',new Validar(uuid)) id:string,@Req() r:Solicitud){return this.s.propia(id,r.usuario);}
  @Get('inspecciones/:operacion/acta') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  async pdf(@Param('operacion',new Validar(uuid)) id:string,@Req() r:Solicitud,@Res() respuesta:Response){respuesta.type('application/pdf').send(await this.s.pdf(id,r.usuario));}
  @Post('inspecciones/:operacion/plazo') @Roles('COORDINADOR')
  plazo(@Param('operacion',new Validar(uuid)) id:string,@Body(new Validar(z.object({plazo:instante}).strict())) b:{plazo:string},@Req() r:Solicitud){return this.s.actualizar(id,contexto(r),b);}
  @Post('inspecciones/:operacion/anular') @Roles('COORDINADOR')
  anular(@Param('operacion',new Validar(uuid)) id:string,@Body(new Validar(z.object({motivo:texto}).strict())) b:{motivo:string},@Req() r:Solicitud){return this.s.actualizar(id,contexto(r),b);}
}
@Module({imports:[AuditoriaModule,OperativosModule,PadronModule,ObjetosModule],providers:[Inspecciones],exports:[Inspecciones],controllers:[InspeccionesController]})
export class InspeccionesModule {}
