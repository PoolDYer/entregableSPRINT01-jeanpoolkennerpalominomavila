import { Politica,riesgo } from '../dominio/riesgo';

export class EvaluarRiesgo {
  constructor(private readonly hechos:(id:string)=>Promise<Record<string,number>>,
    private readonly politica:()=>Politica|undefined) {}

  async ejecutar(id:string) {
    return riesgo(await this.hechos(id),this.politica());
  }
}
