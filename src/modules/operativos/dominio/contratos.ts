import type { Contexto } from '../../auditoria/dominio/contexto';
import type { Conexion } from '../../../infra/db';

export type Programacion = {nombre:string;inicio:string;fin:string;poligono:{type:'Polygon';coordinates:[number,number][][]}};
export type Asignacion = {inspector:string;prestadores:string[];version:number};
export type Visita = {id:string;nombre:string;direccion:string;distrito:string;categoria:string;latitud:number;longitud:number};

export interface ConsultaRutas {
  propias(inspector:string):Promise<{prestadores:string[]}[]>;
}

export interface ConsultaPrestadores {
  visitas(ids:string[]):Promise<Visita[]>;
}

export abstract class GestionRutas implements ConsultaRutas {
  abstract propias(inspector:string):Promise<{prestadores:string[]}[]>;
  abstract listar():Promise<unknown[]>;
  abstract crear(datos:Programacion,contexto:Contexto):Promise<unknown>;
  abstract asignar(id:string,datos:Asignacion,contexto:Contexto):Promise<unknown>;
  abstract rutas(id:string):Promise<unknown[]>;
  abstract autorizada(inspector:string,prestador:string,ruta:string,version:number,cx?:Conexion):Promise<unknown>;
  abstract tienePrestador(inspector:string,prestador:string):Promise<unknown>;
}
