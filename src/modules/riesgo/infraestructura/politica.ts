import { z } from 'zod';
import { texto } from '../../../infra/http';
import { Politica } from '../dominio/riesgo';

const politicaEsquema = z.object({ version: texto, autoridad: texto, pesos: z.record(z.number().nonnegative()).refine(x=>Object.keys(x).length>0), limites: z.tuple([z.number(),z.number(),z.number()]).refine(x=>x[0]<x[1]&&x[1]<x[2]) });

export function politicaConfigurada():Politica|undefined {
  const valor=process.env.POLITICA_RIESGO;
  return valor?politicaEsquema.parse(JSON.parse(valor)):undefined;
}
