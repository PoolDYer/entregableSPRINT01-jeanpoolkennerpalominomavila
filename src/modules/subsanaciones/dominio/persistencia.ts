import type { Conexion } from '../../../infra/db';
export const PUERTO_SUBSANACIONES=Symbol('PersistenciaSubsanaciones');

export interface PersistenciaSubsanaciones {
    transaccion<T>(trabajo: (cx: Conexion) => Promise<T>): Promise<T>;
    delAutor(id: string): Promise<Record<string,unknown>[]>;
    listar(): Promise<Record<string,unknown>[]>;
    crear(id: string, actor: string, texto: string, pruebas: string[], plazo: Date, cx: Conexion): Promise<{
        id: string;
    } | undefined>;
    evaluar(id: string, decision: string, motivo: string, actor: string, cx: Conexion): Promise<Record<string,unknown> | undefined>;
}
