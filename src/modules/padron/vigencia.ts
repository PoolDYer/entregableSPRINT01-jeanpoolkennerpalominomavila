import { sumarDias } from '../../infra/calendario';

export function estadoDocumento(vence: string, dia: string) {
  if (vence < dia) return 'VENCIDO';
  return vence < sumarDias(dia, 30) ? 'POR_VENCER' : 'VIGENTE';
}
