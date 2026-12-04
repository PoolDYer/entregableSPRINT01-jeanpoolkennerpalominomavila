import type { PersistenciaAuditoria } from '../dominio/persistencia';
import { Injectable } from '@nestjs/common';
import { BaseDatos,Conexion } from '../../../infra/db';
import type { Contexto } from '../aplicacion/auditoria';

@Injectable()
export class RepositorioAuditoria implements PersistenciaAuditoria {
  constructor(private readonly db:BaseDatos) {}

  registrar(cx: Conexion, c: Contexto, accion: string, recurso: string, datos = {}) {
    return cx.query('INSERT INTO auditoria(actor,accion,recurso,origen,correlacion,datos) VALUES($1,$2,$3,$4,$5,$6)',
      [c.actor, accion, recurso, c.origen, c.correlacion, JSON.stringify(datos)]);
  }
  listar() { return this.db.filas('SELECT * FROM auditoria ORDER BY id DESC LIMIT 200'); }
}
