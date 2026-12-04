import { createHash } from 'node:crypto';

export type Ficha = {
  operacion:string; prestador_id:string; ruta_id:string; version:number;
  formulario:Record<string,unknown>; foto:string; firma:string;
};

export const sha256 = (datos:string|Buffer) => createHash('sha256').update(datos).digest('hex');
function canon(valor:unknown):unknown {
  if(Array.isArray(valor)) return valor.map(canon);
  if(valor===null || typeof valor!=='object') return valor;
  return Object.fromEntries(Object.entries(valor).sort(([a],[b])=>a.localeCompare(b)).map(([clave,item])=>[clave,canon(item)]));
}
export const huellaFicha = (ficha:Ficha) => sha256(JSON.stringify(canon(ficha)));
