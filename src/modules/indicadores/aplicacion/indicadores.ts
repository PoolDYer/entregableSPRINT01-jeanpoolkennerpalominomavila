import type { Writable } from 'node:stream';
import { BadRequestException,Injectable } from '@nestjs/common';
import { Inspecciones } from '../../inspecciones';
import { Padron } from '../../padron/padron.module';




@Injectable()
export class Indicadores {
  constructor(private padron:Padron,private inspecciones:Inspecciones){}
  async datos(q:{distrito?:string;desde?:string;hasta?:string}){
    const desde=q.desde??'2000-01-01',hasta=q.hasta??new Date().toISOString();
    if(!Number.isFinite(Date.parse(desde))||!Number.isFinite(Date.parse(hasta))||Date.parse(desde)>Date.parse(hasta))throw new BadRequestException('Periodo inválido');
    const [locales,cuentas]=await Promise.all([this.padron.marcas(q.distrito),this.inspecciones.metricas(desde,hasta)]);
    const inspecciones=new Map(cuentas.map(c=>[c.prestador_id,c.total]));
    const visitados=locales.filter(l=>inspecciones.has(l.id)).length;
    const informales=locales.filter(l=>!l.formal).length;
    const geojson={type:'FeatureCollection',features:locales.map(l=>({type:'Feature',geometry:{type:'Point',coordinates:[l.longitud,l.latitud]},properties:{distrito:l.distrito,formal:l.formal,inspecciones:inspecciones.get(l.id)??0}}))};
    return {total:locales.length,visitados,informales,cobertura:locales.length?visitados/locales.length*100:0,corte:hasta,geojson};
  }
}

export type Resumen = Awaited<ReturnType<Indicadores['datos']>>;

export abstract class ExportarIndicadores {
  abstract excel(resumen:Resumen):Promise<Buffer>;
  abstract pdf(resumen:Resumen,destino:Writable):void;
}
