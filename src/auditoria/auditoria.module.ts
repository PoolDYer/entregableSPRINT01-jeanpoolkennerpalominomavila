import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { BaseDatos, Conexion } from '../infra/db';
import { Roles, Solicitud } from '../identidad/seguridad';

export type Contexto = { actor: string | null; origen: string; correlacion: string };
export function contexto(req: Solicitud): Contexto {
  return { actor: req.usuario.id, origen: req.ip ?? 'desconocido', correlacion: req.id };
}
export const interno: Contexto = { actor: null, origen: 'trabajador', correlacion: 'trabajo' };

@Injectable()
export class Auditoria {
  constructor(private readonly db: BaseDatos) {}
  registrar(cx: Conexion, c: Contexto, accion: string, recurso: string, datos = {}) {
    return cx.query('INSERT INTO auditoria(actor,accion,recurso,origen,correlacion,datos) VALUES($1,$2,$3,$4,$5,$6)',
      [c.actor, accion, recurso, c.origen, c.correlacion, JSON.stringify(datos)]);
  }
  listar() { return this.db.filas('SELECT * FROM auditoria ORDER BY id DESC LIMIT 200'); }
}

@Controller('auditoria')
class AuditoriaController {
  constructor(private readonly servicio: Auditoria) {}
  @Get() @Roles('ADMIN_TI') listar() { return this.servicio.listar(); }
}
@Module({ providers: [Auditoria], controllers: [AuditoriaController], exports: [Auditoria] })
export class AuditoriaModule {}
