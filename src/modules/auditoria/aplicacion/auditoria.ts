import { PUERTO_AUDITORIA,PersistenciaAuditoria } from '../dominio/persistencia';
import { Inject,Injectable } from '@nestjs/common';
import { Conexion } from '../../../infra/db';
import { Solicitud } from '../../identidad/seguridad';


export type { Contexto } from '../dominio/contexto';
import type { Contexto } from '../dominio/contexto';
export function contexto(req: Solicitud): Contexto {
  return { actor: req.usuario.id, origen: req.ip ?? 'desconocido', correlacion: req.id };
}
export const interno: Contexto = { actor: null, origen: 'trabajador', correlacion: 'trabajo' };



@Injectable()
export class Auditoria {
  constructor(@Inject(PUERTO_AUDITORIA) private readonly repo:PersistenciaAuditoria) {}
  registrar(cx:Conexion,contexto:Contexto,accion:string,recurso:string,datos={}) {
    return this.repo.registrar(cx,contexto,accion,recurso,datos);
  }

  listar() {
    return this.repo.listar();
  }
}
