import { Body, ConflictException, Controller, Get, Injectable, Module, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Auditoria,AuditoriaModule,contexto } from '../auditoria/auditoria.module';
import { Roles,Solicitud } from '../identidad/seguridad';
import { BaseDatos } from '../infra/db';
import { texto,uuid,Validar } from '../infra/http';
import { Inspecciones,InspeccionesModule } from '../inspecciones/inspecciones.module';

const escrito=z.object({operacion:uuid,texto:z.string().trim().min(1).max(4000),pruebas:z.array(uuid).min(1).max(12)}).strict();
const decision=z.object({decision:z.enum(['SUBSANADO','RECHAZADO']),motivo:texto}).strict();
@Injectable()
class Subsanaciones {
  constructor(private db:BaseDatos,private inspecciones:Inspecciones,private audit:Auditoria){}
  listar(r:Solicitud){
    return r.usuario.rol==='PRESTADOR'
      ? this.db.filas('SELECT * FROM descargos WHERE autor=$1 ORDER BY fecha DESC',[r.usuario.id])
      : this.db.filas('SELECT * FROM descargos ORDER BY fecha DESC LIMIT 200');
  }
  enviar(b:z.infer<typeof escrito>,r:Solicitud){
    return this.db.transaccion(async cx=>{
      const i=await this.inspecciones.propia(b.operacion,r.usuario,cx);
      if(i.estado!=='EMITIDA'||!i.plazo)throw new ConflictException('El expediente no tiene plazo de subsanación');
      const datos=await this.db.una<{id:string}>('INSERT INTO descargos(inspeccion_id,autor,texto,evidencia_ids,tardio) VALUES($1,$2,$3,$4,now()>$5) ON CONFLICT DO NOTHING RETURNING *',[i.id,r.usuario.id,b.texto,b.pruebas,i.plazo],cx);
      if(!datos)throw new ConflictException('Este expediente ya tiene un descargo');
      await this.inspecciones.vincularDescargo(i.id,i.prestador_id,r.usuario.id,b.pruebas,cx);
      await this.audit.registrar(cx,contexto(r),'DESCARGO_PRESENTADO',datos.id);
      return datos;
    });
  }
  evaluar(id:string,b:z.infer<typeof decision>,r:Solicitud){
    return this.db.transaccion(async cx=>{
      const datos=await this.db.una('UPDATE descargos SET decision=$1,motivo=$2,revisor=$3,evaluado=now() WHERE id=$4 AND decision IS NULL RETURNING *',[b.decision,b.motivo,r.usuario.id,id],cx);
      if(!datos)throw new ConflictException('Descargo inexistente o evaluado');
      await this.audit.registrar(cx,contexto(r),'DESCARGO_EVALUADO',id,b);
      return datos;
    });
  }
}
@ApiTags('Subsanaciones') @ApiBearerAuth()
@Controller('subsanaciones')
class SubsanacionesController {
  constructor(private s:Subsanaciones){}
  @Get() @Roles('COORDINADOR','PRESTADOR') listar(@Req() r:Solicitud){return this.s.listar(r);}
  @Post() @Roles('PRESTADOR') enviar(@Body(new Validar(escrito)) b:z.infer<typeof escrito>,@Req() r:Solicitud){return this.s.enviar(b,r);}
  @Post(':id/evaluar') @Roles('COORDINADOR') evaluar(@Param('id',new Validar(uuid)) id:string,@Body(new Validar(decision)) b:z.infer<typeof decision>,@Req() r:Solicitud){return this.s.evaluar(id,b,r);}
}
@Module({imports:[InspeccionesModule,AuditoriaModule],providers:[Subsanaciones],controllers:[SubsanacionesController]})
export class SubsanacionesModule {}
