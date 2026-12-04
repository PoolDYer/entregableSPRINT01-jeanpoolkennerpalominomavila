import { PUERTO_SUBSANACIONES,PersistenciaSubsanaciones } from '../dominio/persistencia';
import { ConflictException,Inject,Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Auditoria,contexto } from '../../auditoria/auditoria.module';
import { Solicitud } from '../../identidad/seguridad';
import { texto,uuid } from '../../../infra/http';
import { Inspecciones } from '../../inspecciones';


export const escrito=z.object({operacion:uuid,texto:z.string().trim().min(1).max(4000),pruebas:z.array(uuid).min(1).max(12)}).strict();
export const decision=z.object({decision:z.enum(['SUBSANADO','RECHAZADO']),motivo:texto}).strict();


@Injectable()
export class Subsanaciones {
  constructor(@Inject(PUERTO_SUBSANACIONES) private repo:PersistenciaSubsanaciones,private inspecciones:Inspecciones,private audit:Auditoria){}
  listar(r:Solicitud){
    return r.usuario.rol==='PRESTADOR'
      ? this.repo.delAutor(r.usuario.id)
      : this.repo.listar();
  }
  enviar(b:z.infer<typeof escrito>,r:Solicitud){
    return this.repo.transaccion(async cx=>{
      const i=await this.inspecciones.propia(b.operacion,r.usuario,cx);
      if(i.estado!=='EMITIDA'||!i.plazo)throw new ConflictException('El expediente no tiene plazo de subsanación');
      const datos=await this.repo.crear(i.id,r.usuario.id,b.texto,b.pruebas,i.plazo,cx);
      if(!datos)throw new ConflictException('Este expediente ya tiene un descargo');
      await this.inspecciones.vincularDescargo(i.id,i.prestador_id,r.usuario.id,b.pruebas,cx);
      await this.audit.registrar(cx,contexto(r),'DESCARGO_PRESENTADO',datos.id);
      return datos;
    });
  }
  evaluar(id:string,b:z.infer<typeof decision>,r:Solicitud){
    return this.repo.transaccion(async cx=>{
      const datos=await this.repo.evaluar(id,b.decision,b.motivo,r.usuario.id,cx);
      if(!datos)throw new ConflictException('Descargo inexistente o evaluado');
      await this.audit.registrar(cx,contexto(r),'DESCARGO_EVALUADO',id,b);
      return datos;
    });
  }
}
