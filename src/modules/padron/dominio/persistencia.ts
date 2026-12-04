import type { Conexion } from '../../../infra/db';
export type LocalGuardado = {
    id: string;
    ruc: string;
    generacion_verificacion: string;
};
export const PUERTO_PADRON=Symbol('PersistenciaPadron');

export interface PersistenciaPadron {
    transaccion<T>(trabajo: (cx: Conexion) => Promise<T>): Promise<T>;
    iniciarRevision(dia: string, cx: Conexion): Promise<{rowCount:number|null}>;
    revisarDocumentos(dia: string, limite: string, cx: Conexion): Promise<unknown>;
    crearAvisos(usuarios: string[], dia: string, limite: string, cx: Conexion): Promise<unknown>;
    revision(): Promise<{
        revision: string;
    } | undefined>;
    cambiarRevision(cx: Conexion): Promise<unknown>;
    listar(): Promise<Record<string,unknown>[]>;
    marcas(distrito?: string): Promise<{
        id: string;
        latitud: number;
        longitud: number;
        distrito: string;
        formal: boolean;
    }[]>;
    uno(id: string, cx?: Conexion): Promise<{
        id: string;
        correo: string;
        nombre: string;
        verificacion: string;
    } | undefined>;
    documentos(id: string): Promise<{
        vence: string;
    }[]>;
    bloquear(id: string, cx: Conexion): Promise<Record<string,unknown> | undefined>;
    guardarHistorial(id: string, anterior: unknown, cx: Conexion): Promise<unknown>;
    actualizarPrestador(valores: unknown[], verificacion: string, id: string, cx: Conexion): Promise<LocalGuardado | undefined>;
    crearPrestador(valores: unknown[], verificacion: string, cx: Conexion): Promise<LocalGuardado | undefined>;
    guardarDocumento(id: string, tipo: string, numero: string, vence: string, estado: string, cx: Conexion): Promise<{
        id: string;
    } | undefined>;
    documentosFormalidad(id: string, cx: Conexion): Promise<{
        tipo: string;
        vence: string;
    }[]>;
    verificarFormalidad(id: string, cx: Conexion): Promise<unknown>;
    formalidad(id: string, formal: boolean, cx: Conexion): Promise<Record<string,unknown> | undefined>;
    avisos(usuario: string, dia: string): Promise<Record<string,unknown>[]>;
    vencidos(id: string, dia: string): Promise<{
        vencidos: number;
    } | undefined>;
    antecedentes(id: string): Promise<{
        antecedentes: Record<string, number>;
    } | undefined>;
    actualizarAntecedentes(id: string, datos: Record<string, number>, cx: Conexion): Promise<unknown>;
    visitas(ids: string[]): Promise<{
        id: string;
        nombre: string;
        direccion: string;
        distrito: string;
        categoria: string;
        latitud: number;
        longitud: number;
    }[]>;
    publico(q: string, id: string | undefined, dia: string, filtros: {
        categoria: string;
        distrito: string;
    }, cx?: Conexion): Promise<Record<string,unknown>[]>;
}
