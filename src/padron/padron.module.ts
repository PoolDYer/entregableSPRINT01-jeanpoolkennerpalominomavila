import { BadRequestException, ConflictException, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, OnApplicationBootstrap, OnModuleDestroy, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Auditoria, AuditoriaModule, Contexto, contexto } from '../auditoria/auditoria.module';
import { Identidad, IdentidadModule } from '../identidad/identidad.module';
import { Roles, Solicitud, Usuario } from '../identidad/seguridad';
import { diaLima, sumarDias } from '../infra/calendario';
import { BaseDatos, Conexion } from '../infra/db';
import { Entrada, fecha, texto, uuid, Validar } from '../infra/http';
import { estadoDocumento, Politica, riesgo } from './vigencia';
import { VerificadorInstitucional } from './verificador';
import { ValidacionPadron } from './validacion';

type LocalGuardado = {id:string;ruc:string;generacion_verificacion:string};

const local = z.object({ ruc: z.string().regex(/^\d{11}$/), razon: texto, nombre: texto, correo: z.string().email(), categoria: texto,
  direccion: texto, distrito: texto, latitud: z.number().min(-90).max(90), longitud: z.number().min(-180).max(180) }).strict();
const documento = z.object({ tipo: z.enum(['LICENCIA','ITSE','REGISTRO']), numero: texto, vence: fecha }).strict();
type Local = z.infer<typeof local>;
const columnas = 'ruc,razon,nombre,correo,categoria,direccion,distrito,latitud,longitud';
const politicaEsquema = z.object({ version: texto, autoridad: texto, pesos: z.record(z.number().nonnegative()).refine(x=>Object.keys(x).length>0), limites: z.tuple([z.number(),z.number(),z.number()]).refine(x=>x[0]<x[1]&&x[1]<x[2]) });

@Injectable()
export class Padron implements OnApplicationBootstrap, OnModuleDestroy {
  private reloj?: ReturnType<typeof setInterval>;
  private diaRevisado?: string;
  private ejecutando?: Promise<void>;
  constructor(private db: BaseDatos, private identidad: Identidad, private audit: Auditoria, private validacion: ValidacionPadron) {}

  onApplicationBootstrap() {
    this.reloj = setInterval(() => this.comprobar(), 60_000);
    this.reloj.unref();
    this.comprobar();
  }
  async onModuleDestroy() {
    clearInterval(this.reloj);
    await this.ejecutando;
  }
  private comprobar() {
    const dia = diaLima();
    if (this.ejecutando || dia === this.diaRevisado) return;
    this.ejecutando = this.revisar(dia).then(() => { this.diaRevisado = dia; })
      .catch(e => { console.error('Revisión de vigencias pendiente', e.message); })
      .finally(() => { this.ejecutando = undefined; });
  }
  async revisar(dia: string) {
    const limite = sumarDias(dia,30);
    return this.db.transaccion(async cx => {
      if (!(await cx.query('INSERT INTO revisiones VALUES($1) ON CONFLICT DO NOTHING',[dia])).rowCount) return;
      await cx.query("UPDATE documentos SET estado=CASE WHEN vence<$1 THEN 'VENCIDO' WHEN vence<$2 THEN 'POR_VENCER' ELSE 'VIGENTE' END WHERE estado IS DISTINCT FROM CASE WHEN vence<$1 THEN 'VENCIDO' WHEN vence<$2 THEN 'POR_VENCER' ELSE 'VIGENTE' END",[dia,limite]);
      const usuarios = await this.identidad.coordinadores(cx);
      await cx.query('INSERT INTO avisos SELECT u.id,d.id,d.vence FROM documentos d CROSS JOIN unnest($1::uuid[]) u(id) WHERE d.vence >= $2 AND d.vence < $3 ON CONFLICT DO NOTHING',[usuarios.map(x=>x.id),dia,limite]);
    });
  }
  revision() { return this.db.una<{revision:string}>('SELECT revision FROM revision_publica WHERE id'); }
  private cambiarRevision(cx: Conexion) { return cx.query('UPDATE revision_publica SET revision=revision+1 WHERE id'); }
  listar() { return this.db.filas('SELECT id,nombre,ruc,categoria,distrito,formal,verificacion FROM prestadores ORDER BY nombre LIMIT 500'); }
  marcas(distrito?:string) { return this.db.filas<{id:string; latitud:number; longitud:number; distrito:string; formal:boolean}>('SELECT id,latitud,longitud,distrito,formal FROM prestadores WHERE ($1::text IS NULL OR lower(distrito)=lower($1))',[distrito ?? null]); }
  async uno(id:string,cx:Conexion=this.db.pool) {
    const resultado = await this.db.una<{id:string;correo:string;nombre:string;verificacion:string}>('SELECT * FROM prestadores WHERE id=$1',[id],cx);
    if (!resultado) throw new NotFoundException('Establecimiento inexistente');
    return resultado;
  }
  async detalle(id:string, actor:Usuario) {
    if (actor.rol==='PRESTADOR' && actor.prestador_id!==id) throw new ForbiddenException('Expediente ajeno');
    const datos = await this.uno(id);
    const docs = await this.db.filas<{vence:string}>('SELECT id,tipo,numero,vence::text FROM documentos WHERE prestador_id=$1 ORDER BY vence',[id]);
    return { ...datos, documentos: docs.map(doc=>({ ...doc, estado: estadoDocumento(doc.vence,diaLima()) })) };
  }
  async guardar(datos:Local,c:Contexto,id?:string) {
    const verificacion = 'PENDIENTE';
    const valores = columnas.split(',').map(campo=>datos[campo as keyof Local]);
    return this.db.transaccion(async cx=>{
      let fila: LocalGuardado | undefined;
      if (id) {
        const anterior = await this.db.una('SELECT * FROM prestadores WHERE id=$1 FOR UPDATE',[id],cx);
        if (!anterior) throw new NotFoundException('Establecimiento inexistente');
        await cx.query('INSERT INTO prestador_historial(prestador_id,datos) VALUES($1,$2)',[id,JSON.stringify(anterior)]);
        fila = await this.db.una<LocalGuardado>('UPDATE prestadores SET ('+columnas+',verificacion)=('+Array.from({length:10},(_,i)=>'$'+(i+1)).join(',')+'),formal=false,generacion_verificacion=gen_random_uuid(),actualizado=now() WHERE id=$11 RETURNING *',[...valores,verificacion,id],cx);
      } else {
        fila = await this.db.una<LocalGuardado>('INSERT INTO prestadores('+columnas+',verificacion) VALUES('+Array.from({length:10},(_,i)=>'$'+(i+1)).join(',')+') RETURNING *',[...valores,verificacion],cx);
      }
      await this.validacion.encolar(cx,fila!);
      await this.audit.registrar(cx,c,id ? 'PADRON_ACTUALIZADO' : 'PADRON_CREADO',fila!.id);
      await this.cambiarRevision(cx);
      return fila;
    }).catch(e=>{ if(e.code==='23505') throw new ConflictException('Ya existe ese local para el RUC'); throw e; });
  }
  async guardarDocumento(id:string,b:z.infer<typeof documento>,c:Contexto) {
    return this.db.transaccion(async cx=>{
      await this.uno(id,cx);
      const d = await this.db.una<{id:string}>('INSERT INTO documentos(prestador_id,tipo,numero,vence,estado) VALUES($1,$2,$3,$4,$5) ON CONFLICT(prestador_id,tipo,numero) DO UPDATE SET vence=excluded.vence,estado=excluded.estado RETURNING *',[id,b.tipo,b.numero,b.vence,estadoDocumento(b.vence,diaLima())],cx);
      await this.audit.registrar(cx,c,'DOCUMENTO_REGISTRADO',d!.id);
      await this.cambiarRevision(cx);
      return d;
    });
  }
  async formalidad(id:string,formal:boolean,c:Contexto) {
    return this.db.transaccion(async cx=>{
      await this.uno(id,cx);
      if(formal) {
        const docs=await this.db.filas<{tipo:string;vence:string}>('SELECT tipo,vence::text FROM documentos WHERE prestador_id=$1',[id],cx);
        if(new Set(docs.filter(x=>x.vence >= diaLima()).map(x=>x.tipo)).size<3) throw new BadRequestException('Se requieren licencia, ITSE y registro vigentes');
        await cx.query("UPDATE prestadores SET verificacion=CASE WHEN verificacion='VERIFICADO' THEN verificacion ELSE 'VERIFICADO_MANUAL' END WHERE id=$1",[id]);
      }
      const r=await this.db.una('UPDATE prestadores SET formal=$1,actualizado=now() WHERE id=$2 RETURNING id,formal',[formal,id],cx);
      await this.cambiarRevision(cx);
      await this.audit.registrar(cx,c,'FORMALIDAD',id,{formal});
      return r;
    });
  }
  avisos(usuario:string) {
    return this.db.filas('SELECT a.vence::text,d.tipo,d.numero,p.nombre FROM avisos a JOIN documentos d ON d.id=a.documento AND d.vence=a.vence JOIN prestadores p ON p.id=d.prestador_id WHERE a.destinatario=$1 AND a.vence >= $2 ORDER BY a.vence',[usuario,diaLima()]);
  }
  async evaluar(id:string) {
    await this.uno(id);
    const d=await this.db.una<{vencidos:number}>('SELECT count(*)::int AS vencidos FROM documentos WHERE prestador_id=$1 AND vence<$2',[id,diaLima()]);
    const registro=await this.db.una<{antecedentes: Record<string,number>}>('SELECT antecedentes FROM prestadores WHERE id=$1',[id]);
    let politica: Politica | undefined;
    if(process.env.POLITICA_RIESGO) politica=politicaEsquema.parse(JSON.parse(process.env.POLITICA_RIESGO));
    return riesgo({ ...registro?.antecedentes, vencidos:d?.vencidos ?? 0 },politica);
  }
  antecedentes(id:string,datos:Record<string,number>,c:Contexto) {
    return this.db.transaccion(async cx=>{
      await this.uno(id,cx);
      await cx.query('UPDATE prestadores SET antecedentes=$1 WHERE id=$2',[JSON.stringify(datos),id]);
      await this.audit.registrar(cx,c,'ANTECEDENTES_ACTUALIZADOS',id);
      return { actualizado:true };
    });
  }
  publico(q:string,id?:string,cx:Conexion=this.db.pool,filtros={categoria:'',distrito:''}) {
    return this.db.filas(`
      SELECT p.id,p.nombre,p.categoria,p.direccion,p.distrito,p.latitud,p.longitud,
        p.actualizado AS fecha_actualizacion,true AS formal
      FROM prestadores p
      WHERE p.formal AND ($1::uuid IS NULL OR p.id=$1)
        AND ($2='' OR CASE WHEN $2 ~ '^[0-9]{11}$' THEN p.ruc=$2
          ELSE position(lower($2) in lower(p.nombre))>0 OR position(lower($2) in lower(p.razon))>0 END)
        AND ($4='' OR lower(p.categoria)=lower($4))
        AND ($5='' OR lower(p.distrito)=lower($5))
        AND NOT EXISTS(SELECT 1 FROM documentos d WHERE d.prestador_id=p.id AND d.vence<$3)
      ORDER BY p.nombre LIMIT 40
    `,[id??null,q,diaLima(),filtros.categoria,filtros.distrito],cx);
  }
}

@ApiTags('Padrón') @ApiBearerAuth()
@Controller('prestadores')
class PadronController {
  constructor(private s:Padron) {}
  @Get() @Roles('COORDINADOR','ADMIN_TI') listar(){return this.s.listar();}
  @Get('avisos') @Roles('COORDINADOR') avisos(@Req() r:Solicitud){return this.s.avisos(r.usuario.id);}
  @Get(':id/riesgo') @Roles('COORDINADOR')
  @ApiOkResponse({description:'Evaluación de riesgo o estado pendiente',schema:{type:'object', required:['nivel','datos','politica','fecha_evaluacion'], properties:{nivel:{type:'string',enum:['PENDIENTE','BAJO','MEDIO','ALTO','CRITICO']},datos:{type:'object',additionalProperties:{type:'number'}},politica:{type:'string',nullable:true},fecha_evaluacion:{type:'string',format:'date-time'},autoridad:{type:'string'},puntaje:{type:'number'},desglose:{type:'object',additionalProperties:{type:'number'}}}}})
  riesgo(@Param('id',new Validar(uuid)) id:string){return this.s.evaluar(id);}
  @Patch(':id/antecedentes') @Roles('COORDINADOR') antecedentes(@Param('id',new Validar(uuid)) id:string,@Entrada(z.object({clausuras:z.number().int().nonnegative(),infracciones:z.number().int().nonnegative(),denuncias:z.number().int().nonnegative(),aforo:z.number().int().nonnegative()}).strict()) b:Record<string,number>,@Req() r:Solicitud){return this.s.antecedentes(id,b,contexto(r));}
  @Get(':id') @Roles('COORDINADOR','ADMIN_TI','PRESTADOR') detalle(@Param('id',new Validar(uuid)) id:string,@Req() r:Solicitud){return this.s.detalle(id,r.usuario);}
  @Post() @Roles('COORDINADOR') crear(@Entrada(local) b:Local,@Req() r:Solicitud){return this.s.guardar(b,contexto(r));}
  @Patch(':id') @Roles('COORDINADOR') actualizar(@Param('id',new Validar(uuid)) id:string,@Entrada(local) b:Local,@Req() r:Solicitud){return this.s.guardar(b,contexto(r),id);}
  @Post(':id/documentos') @Roles('COORDINADOR') doc(@Param('id',new Validar(uuid)) id:string,@Entrada(documento) b:z.infer<typeof documento>,@Req() r:Solicitud){return this.s.guardarDocumento(id,b,contexto(r));}
  @Post(':id/formalidad') @Roles('COORDINADOR') formal(@Param('id',new Validar(uuid)) id:string,@Entrada(z.object({formal:z.boolean()}).strict()) b:{formal:boolean},@Req() r:Solicitud){return this.s.formalidad(id,b.formal,contexto(r));}
}
@Module({imports:[IdentidadModule,AuditoriaModule],providers:[Padron,VerificadorInstitucional,ValidacionPadron],exports:[Padron],controllers:[PadronController]})
export class PadronModule {}
