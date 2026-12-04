import { ConsultaPrestadores,ConsultaRutas } from '../dominio/contratos';

export class Operativos {
  constructor(private readonly rutas:ConsultaRutas,private readonly padron:ConsultaPrestadores) {}

  async propias(inspector:string) {
    const rutas=await this.rutas.propias(inspector);
    if(!rutas.length)return [];
    const ids=[...new Set(rutas.flatMap(ruta=>ruta.prestadores))];
    const fichas=new Map((await this.padron.visitas(ids)).map(ficha=>[ficha.id,ficha]));
    return rutas.map(ruta=>({...ruta,visitas:ruta.prestadores.flatMap(id=>{
      const ficha=fichas.get(id);
      return ficha?[ficha]:[];
    })}));
  }
}
