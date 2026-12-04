import { createHash } from 'node:crypto';
import { diaLima } from '../../../infra/calendario';

type Filtros = {categoria:string; distrito:string};
type Lector = (version:string,q:string,id:string|undefined,filtros:Filtros)=>Promise<unknown[]>;
interface CacheConsulta {
  leer(clave:string,cargar:()=>Promise<unknown[]>):Promise<{datos:unknown[];cache:string}>;
}

export class ConsultaPublica {
  constructor(private readonly revision:()=>Promise<string>, private readonly leer:Lector,private readonly cache:CacheConsulta) {}

  async consulta(q:string,id?:string,filtros={categoria:'',distrito:''}) {
    const version=await this.revision();
    const termino=/^\d{11}$/.test(q)?createHash('sha256').update(q).digest('hex'):q;
    const parametros=filtros.categoria||filtros.distrito?[termino,id,filtros]:[termino,id];
    return this.cache.leer('publico:'+version+':'+diaLima()+':'+JSON.stringify(parametros),()=>this.leer(version,q,id,filtros));
  }
}
