import type { Conexion } from '../../../infra/db';
import type { Usuario } from '../seguridad';
export const PUERTO_IDENTIDAD=Symbol('PersistenciaIdentidad');

export interface PersistenciaIdentidad {
    transaccion<T>(trabajo: (cx: Conexion) => Promise<T>): Promise<T>;
    registrarSesion(secreto: string, id: string, revision: number, cx: Conexion): Promise<unknown>;
    buscarCredenciales(email: string): Promise<(Usuario & {
        clave: string;
    }) | undefined>;
    consumirSesion(secreto: string, cx: Conexion): Promise<{
        usuario_id: string;
        revision: number;
    } | undefined>;
    bloquearCuenta(id: string, cx: Conexion): Promise<Usuario | undefined>;
    buscarRecuperacion(email: string): Promise<Usuario | undefined>;
    bloquearId(id: string, cx: Conexion): Promise<unknown>;
    retirarRecuperaciones(id: string, cx: Conexion): Promise<unknown>;
    registrarRecuperacion(secreto: string, id: string, cx: Conexion): Promise<unknown>;
    cancelarRecuperacion(secreto: string): Promise<unknown>;
    consumirRecuperacion(secreto: string, cx: Conexion): Promise<{
        usuario_id: string;
    } | undefined>;
    actualizarClave(clave: string, id: string, cx: Conexion): Promise<unknown>;
    cerrarSesiones(id: string, cx: Conexion): Promise<unknown>;
    listar(): Promise<Record<string,unknown>[]>;
    inspectores(): Promise<Record<string,unknown>[]>;
    inspectorActivo(id: string, cx: Conexion): Promise<Record<string,unknown> | undefined>;
    coordinadores(cx: Conexion): Promise<{
        id: string;
    }[]>;
    crear(email: string, nombre: string, clave: string, rol: Usuario['rol'], prestador: string | null, cx: Conexion): Promise<Usuario | undefined>;
    actualizarCuenta(rol: Usuario['rol'], activo: boolean, id: string, cx: Conexion): Promise<unknown>;
}
