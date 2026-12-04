import type { Conexion } from '../../../infra/db';
import type { Contexto } from '../aplicacion/auditoria';
export const PUERTO_AUDITORIA=Symbol('PersistenciaAuditoria');

export interface PersistenciaAuditoria {
    registrar(cx: Conexion, c: Contexto, accion: string, recurso: string, datos?: object): Promise<unknown>;
    listar(): Promise<Record<string,unknown>[]>;
}
