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

export function archivoValido(tipo:string,mime:string,bytes:Buffer) {
  if(!bytes.length || bytes.length>5*1024*1024) return false;
  const png = mime==='image/png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = mime==='image/jpeg' && bytes.length>3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  const pdf = mime==='application/pdf' && bytes.subarray(0,5).toString()==='%PDF-';
  if(tipo==='FIRMA') return png;
  if(tipo==='FOTO') return png || jpeg;
  return tipo==='DESCARGO' && (png || jpeg || pdf);
}
