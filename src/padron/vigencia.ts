import { sumarDias } from '../infra/calendario';

export function estadoDocumento(vence: string, dia: string) {
  if (vence < dia) return 'VENCIDO';
  return vence < sumarDias(dia, 30) ? 'POR_VENCER' : 'VIGENTE';
}

export type Politica = { version: string; autoridad: string; pesos: Record<string, number>; limites: [number, number, number] };
export function riesgo(datos: Record<string, number>, politica?: Politica, ahora = new Date()) {
  const fecha_evaluacion = ahora.toISOString();
  if (!politica || Object.keys(politica.pesos).some(campo => !Number.isFinite(datos[campo]))) {
    return { nivel: 'PENDIENTE', datos, politica: politica?.version ?? null, fecha_evaluacion };
  }
  const desglose = Object.fromEntries(Object.entries(politica.pesos).map(([campo,peso]) => [campo, peso * datos[campo]]));
  const puntaje = Object.values(desglose).reduce((total,valor) => total + valor, 0);
  const tramo = politica.limites.filter(limite => puntaje >= limite).length;
  return { nivel: ['BAJO','MEDIO','ALTO','CRITICO'][tramo], datos, politica: politica.version, autoridad: politica.autoridad, puntaje, desglose, fecha_evaluacion };
}
