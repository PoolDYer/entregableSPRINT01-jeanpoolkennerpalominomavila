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

export interface GeneradorActas {
  generar(id:string,nombre:string,formulario:Record<string,unknown>,firma:Buffer):Promise<Buffer>;
}

export interface Notificador {
  enviar(correo:string,expediente:string,contenido:Buffer,tarea:string):Promise<void>;
}

export type ActaPendiente = {
  id:string; prestador_id:string; estado:string; firma:string;
  formulario:Record<string,unknown>; acta_objeto:string|null;
};

export type TareaActa = {id:string; tipo:'EMITIR'|'AVISAR'; recurso:string};

export interface RepositorioActas {
  trabajar(id:string,procesar:(tarea:TareaActa,acta:ActaPendiente,tx:TransaccionActa)=>Promise<void>):Promise<void>;
}

export interface TransaccionActa {
  prestador(id:string):Promise<{nombre:string; correo:string}>;
  firma(acta:ActaPendiente):Promise<{objeto:string; sha256:string}>;
  emitir(acta:string,objeto:string,hash:string):Promise<void>;
  notificar(acta:string):Promise<void>;
}
