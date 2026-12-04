export type Programacion = {nombre:string;inicio:string;fin:string;poligono:{type:'Polygon';coordinates:[number,number][][]}};
export type Asignacion = {inspector:string;prestadores:string[];version:number};
export type Visita = {id:string;nombre:string;direccion:string;distrito:string;categoria:string;latitud:number;longitud:number};

export interface ConsultaRutas {
  propias(inspector:string):Promise<{prestadores:string[]}[]>;
}

export interface ConsultaPrestadores {
  visitas(ids:string[]):Promise<Visita[]>;
}
