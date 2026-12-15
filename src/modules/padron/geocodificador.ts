import { Injectable } from '@nestjs/common';

export type Ubicacion = { latitud: number; longitud: number; etiqueta: string };

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function expandirAbreviaturas(via: string) {
  return via
    .replace(/\bJr\.?\s+/gi, 'Jirón ')
    .replace(/\bAv\.?\s+/gi, 'Avenida ')
    .replace(/\b(?:Psje|Pje)\.?\s+/gi, 'Pasaje ')
    .replace(/\bCa\.?\s+/gi, 'Calle ');
}

function variantesVia(direccion: string) {
  const base = expandirAbreviaturas(direccion.split(',')[0].trim());
  const sinNumero = base.replace(/\s+(?:N°|Nº|Nro\.?|#)?\s*\d+[A-Za-z-]*$/i, '').trim();
  const sinPrefijo = sinNumero.replace(/^(?:Jirón|Avenida|Calle|Pasaje)\s+/i, '').trim();
  return [...new Set([base, sinNumero, sinPrefijo].filter(Boolean))];
}

@Injectable()
export class Geocodificador {
  async ubicar(direccion: string, distrito = ''): Promise<Ubicacion | undefined> {
    const dir = direccion.trim();
    if (!dir) return undefined;
    const dist = distrito.trim();
    const sufijo = [dist, /huamanga/i.test(dist) ? 'Perú' : 'Huamanga, Ayacucho, Perú'].filter(Boolean).join(', ');
    const vias = variantesVia(dir);
    if (simple(vias[0]) === 'plaza mayor' && (!dist || simple(dist) === 'ayacucho')) {
      vias.push('Plaza de Armas');
    }
    for (const via of vias) {
      const hallado = await this.consultar(`${via}, ${sufijo}`, dist);
      if (hallado) return hallado;
    }
    return undefined;
  }

  private async consultar(q: string, distrito: string): Promise<Ubicacion | undefined> {
    const base = process.env.GEOCODIFICACION_URL ?? 'https://nominatim.openstreetmap.org/search';
    const params = new URLSearchParams({
      format: 'jsonv2',
      q,
      limit: '5',
      addressdetails: '1',
      viewbox: '-74.35,-13.05,-74.10,-13.28',
      bounded: '1',
    });
    try {
      const respuesta = await fetch(`${base}?${params.toString()}`, {
        headers: { 'User-Agent': 'SIFITUR-Huamanga/1.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (!respuesta.ok) return undefined;
      const filas = (await respuesta.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
      const validas = filas
        .map(f => ({ latitud: Number(f.lat), longitud: Number(f.lon), etiqueta: f.display_name ?? q }))
        .filter(x => Number.isFinite(x.latitud) && Number.isFinite(x.longitud));
      if (!validas.length) return undefined;
      const objetivo = simple(distrito);
      return (objetivo && validas.find(v => simple(v.etiqueta).includes(objetivo))) || validas[0];
    } catch {
      return undefined;
    }
  }
}
