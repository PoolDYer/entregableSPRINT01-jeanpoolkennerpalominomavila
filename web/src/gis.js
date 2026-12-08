const LAT_MAX = 85.05112878;
const TILE = 256;

export function construirUrlTile(plantilla, apiKey, z, x, y) {
  let base = String(plantilla ?? '').trim();
  if (!base) return null;
  if (/api\.maptiler\.com\/maps\/[^/]+\/(?:style|tiles)\.json/i.test(base)) {
    base = base.replace(/\/(?:style|tiles)\.json/i, '/256/{z}/{x}/{y}.png');
  }
  const sub = ['a', 'b', 'c'][Math.abs(x + y) % 3];
  const clave = String(apiKey ?? '').trim();
  let url = base
    .replaceAll('{z}', String(z))
    .replaceAll('{x}', String(x))
    .replaceAll('{y}', String(y))
    .replaceAll('{s}', sub);

  const tieneMarcadorClave = /\{(key|apikey|token)\}/i.test(url);
  if (tieneMarcadorClave) {
    url = url.replace(/\{(key|apikey|token)\}/gi, encodeURIComponent(clave));
  } else if (clave && !/[?&](key|apiKey|token)=/i.test(url)) {
    url += (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(clave);
  }
  return url;
}

export function proyectarMercator(lon, lat, z) {
  const n = 2 ** z;
  const latAcotada = Math.max(-LAT_MAX, Math.min(LAT_MAX, Number(lat)));
  const rad = (latAcotada * Math.PI) / 180;
  const tx = ((Number(lon) + 180) / 360) * n;
  const ty = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return { tx, ty };
}

export function desproyectarMercator(tx, ty, z) {
  const n = 2 ** z;
  const longitud = (tx / n) * 360 - 180;
  const rad = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n)));
  const latitud = Math.max(-LAT_MAX, Math.min(LAT_MAX, (rad * 180) / Math.PI));
  return { latitud: Number(latitud.toFixed(6)), longitud: Number(longitud.toFixed(6)) };
}

export function desproyectarPunto(px, py, puntos, zoom, ancho = 560, alto = 270) {
  const validos = puntos.filter(p => Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])));
  const base = validos.length ? validos : [[-74.2257, -13.1605]];
  const xs = base.map(p => Number(p[0]));
  const ys = base.map(p => Number(p[1]));
  const centroLon = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centroLat = (Math.min(...ys) + Math.max(...ys)) / 2;
  const centroTile = proyectarMercator(centroLon, centroLat, zoom);
  const cx = centroTile.tx * TILE;
  const cy = centroTile.ty * TILE;
  const tx = (cx + (px - ancho / 2)) / TILE;
  const ty = (cy + (py - alto / 2)) / TILE;
  return desproyectarMercator(tx, ty, zoom);
}

export function zoomOptimo(puntos, ancho = 560, alto = 270) {
  if (!puntos.length || puntos.length === 1) return 15;
  const lons = puntos.map(p => Number(p[0]));
  const lats = puntos.map(p => Number(p[1]));
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  if (maxLon - minLon < 1e-6 && maxLat - minLat < 1e-6) return 15;

  for (let z = 16; z >= 10; z--) {
    const a = proyectarMercator(minLon, maxLat, z);
    const b = proyectarMercator(maxLon, minLat, z);
    const spanX = (b.tx - a.tx) * TILE;
    const spanY = (b.ty - a.ty) * TILE;
    if (spanX <= ancho * 0.72 && spanY <= alto * 0.72) return z;
  }
  return 10;
}

export function calcularEscena(puntos, zoom, ancho = 560, alto = 270) {
  const validos = puntos.filter(p => Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
  const base = validos.length ? validos : [[-74.2236, -13.1631]];
  const xs = base.map(p => Number(p[0]));
  const ys = base.map(p => Number(p[1]));
  const centroLon = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centroLat = (Math.min(...ys) + Math.max(...ys)) / 2;
  const centroTile = proyectarMercator(centroLon, centroLat, zoom);
  const cx = centroTile.tx * TILE;
  const cy = centroTile.ty * TILE;

  const minTx = Math.floor((cx - ancho / 2) / TILE);
  const maxTx = Math.floor((cx + ancho / 2) / TILE);
  const minTy = Math.floor((cy - alto / 2) / TILE);
  const maxTy = Math.floor((cy + alto / 2) / TILE);
  const n = 2 ** zoom;

  const tiles = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wrappedX = ((tx % n) + n) % n;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        z: zoom,
        x: wrappedX,
        y: ty,
        left: ancho / 2 + (tx * TILE - cx),
        top: alto / 2 + (ty * TILE - cy),
      });
    }
  }

  const proyectar = ([lon, lat]) => {
    const t = proyectarMercator(lon, lat, zoom);
    return [ancho / 2 + (t.tx * TILE - cx), alto / 2 + (t.ty * TILE - cy)];
  };

  return { tiles, proyectar, zoom };
}
