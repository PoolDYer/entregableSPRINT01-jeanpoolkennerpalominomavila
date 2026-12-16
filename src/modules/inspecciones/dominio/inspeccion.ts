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

const PREFIJOS_GENERICOS = new Set([
  'hotel', 'hostal', 'hospedaje', 'apart', 'resort', 'albergue', 'casa',
  'villa', 'residencial', 'restaurante', 'agencia', 'cafeteria', 'cafe',
  'bar', 'posada', 'lodge', 'estancia', 'el', 'la', 'los', 'las', 'de', 'del',
]);

export function prefijoEstablecimiento(nombre: string): string {
  const tokens = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const clave = tokens.find(t => !PREFIJOS_GENERICOS.has(t.toLowerCase())) ?? tokens[0] ?? 'ACTA';
  return clave.slice(0, 4);
}

export function codigoActa(nombre: string, fecha?: string | Date, identificador?: string): string {
  const base = fecha ? new Date(fecha) : new Date();
  const dia = Number.isNaN(base.getTime())
    ? '00000000'
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(base).replaceAll('-', '');
  const corto = (identificador ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase();
  const prefijo = prefijoEstablecimiento(nombre);
  return corto ? `${prefijo}-${dia}-${corto}` : `${prefijo}-${dia}`;
}
