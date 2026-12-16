import type { Contexto } from '../../auditoria/dominio/contexto';
import type { Usuario } from '../../identidad/dominio/usuario';
import type { Conexion } from '../../../infra/db';
import { Ficha } from './inspeccion';

export type Evidencia = {id:string; tipo:string; objeto:string; sha256:string};
export type InspeccionGuardada = {id:string; estado:string; huella:string};
export interface AlmacenLectura { obtener(objeto:string):Promise<Buffer> }
export interface TransaccionInspeccion {
  operacion(ficha:Ficha,inspector:string,huella:string):Promise<InspeccionGuardada>;
  comprobarRuta(ficha:Ficha,inspector:string):Promise<void>;
  vincular(ficha:Ficha,inspector:string,id:string):Promise<Evidencia[]>;
  confirmar(id:string):Promise<InspeccionGuardada>;
}


export interface AlmacenEvidencias extends AlmacenLectura {
  guardar(objeto:string,datos:Buffer,mime:string):Promise<void>;
}

export type ContextoActa = {
  operacion?: string;
  prestadorId?: string;
  ruc?: string;
  razon?: string;
  categoria?: string;
  direccion?: string;
  distrito?: string;
  latitud?: number;
  longitud?: number;
  formal?: boolean;
  verificacion?: string;
  operativo?: string;
  version?: number;
  inspector?: string;
  fecha?: string | Date;
  qrUrl?: string;
  qrImagen?: Buffer;
};

export interface GeneradorActas {
  generar(id:string,nombre:string,formulario:Record<string,unknown>,firma:Buffer,contexto?:ContextoActa):Promise<Buffer>;
}

export interface Notificador {
  enviar(correo:string,expediente:string,contenido:Buffer,tarea:string,nombreArchivo?:string):Promise<void>;
}

export type ActaPendiente = {
  id:string; prestador_id:string; estado:string; firma:string;
  formulario:Record<string,unknown>; acta_objeto:string|null;
  operacion?:string; inspector_id?:string; ruta_id?:string; version?:number; fecha?:string|Date;
};

export type TareaActa = {id:string; tipo:'EMITIR'|'AVISAR'; recurso:string};

export interface RepositorioActas {
  trabajar(id:string,procesar:(tarea:TareaActa,acta:ActaPendiente,tx:TransaccionActa)=>Promise<void>):Promise<void>;
}

export interface TransaccionActa {
  prestador(id:string):Promise<{nombre:string; correo:string}>;
  contexto?(acta:ActaPendiente):Promise<ContextoActa>;
  firma(acta:ActaPendiente):Promise<{objeto:string; sha256:string}>;
  emitir(acta:string,objeto:string,hash:string):Promise<void>;
  notificar(acta:string):Promise<void>;
}

export type CargaEvidencia = {prestador_id:string;tipo:'FOTO'|'FIRMA'|'DESCARGO';sha256:string};
export type ArchivoEvidencia = {mimetype:string;buffer:Buffer};
export type ExpedienteInspeccion = {id:string;prestador_id:string;estado:string;plazo:Date|null;fecha?:Date|string};
export type DescargaActa = {contenido:Buffer;archivo:string};

export abstract class Inspecciones {
  abstract subir(archivo:ArchivoEvidencia|undefined,carga:CargaEvidencia,actor:Usuario):Promise<unknown>;
  abstract borrador(ficha:Ficha,inspector:string):Promise<unknown>;
  abstract confirmar(ficha:Ficha,inspector:string,c:Contexto):Promise<unknown>;
  abstract listar(actor:Usuario):Promise<unknown[]>;
  abstract propia(operacion:string,actor:Usuario,cx?:Conexion):Promise<ExpedienteInspeccion>;
  abstract pdf(operacion:string,actor:Usuario):Promise<Buffer>;
  descargarPdf?(operacion:string,actor:Usuario):Promise<DescargaActa>;
  abstract actualizar(operacion:string,c:Contexto,datos:{motivo:string}|{plazo:string}):Promise<unknown>;
  abstract vincularDescargo(inspeccion:string,prestador:string,actor:string,ids:string[],cx:Conexion):Promise<void>;
  abstract metricas(desde:string,hasta:string):Promise<{prestador_id:string;total:number}[]>;
}

export abstract class DespachoInspecciones {
  abstract reintentarTrabajo(id:string,error:unknown):Promise<unknown>;
  abstract despacharTrabajos(publicar:(id:string)=>Promise<void>):Promise<void>;
}
