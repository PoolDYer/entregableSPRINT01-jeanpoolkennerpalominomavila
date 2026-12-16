import React, { useEffect, useState } from 'react';
import { calcularEscena, construirUrlTile, desproyectarPunto, zoomOptimo } from './gis.js';

function extraerVias(legs = []) {
  const vias = [];
  for (const leg of legs) {
    for (const step of leg?.steps ?? []) {
      const nombre = String(step?.name ?? '').trim();
      if (!nombre) continue;
      if (vias.at(-1) !== nombre) vias.push(nombre);
    }
  }
  return vias;
}

function formatearDistancia(metros) {
  if (!Number.isFinite(metros) || metros <= 0) return '';
  return metros >= 1000 ? `${(metros / 1000).toFixed(2)} km` : `${Math.round(metros)} m`;
}

function formatearDuracion(segundos) {
  if (!Number.isFinite(segundos) || segundos <= 0) return '';
  return `~${Math.max(1, Math.round(segundos / 60))} min`;
}

function PinUbicacion({ cx, cy, numero, etiqueta, color = '#EA4335', escala = 1 }) {
  return (
    <g
      className="gis-pin-ubicacion"
      data-testid="pin-ubicacion"
      transform={`translate(${cx}, ${cy}) scale(${escala})`}
    >
      <ellipse cx="0" cy="0" rx="5.5" ry="2.2" fill="rgba(0, 0, 0, 0.28)" />
      <circle cx="0" cy="0" r="2.8" fill="#0F766E" stroke="#FFFFFF" strokeWidth="1.4" />
      <path
        d="M 0 0 C -1.6 -4.5 -6.5 -10.5 -8.94 -14.49 A 10.5 10.5 0 1 1 8.94 -14.49 C 6.5 -10.5 1.6 -4.5 0 0 Z"
        fill={color}
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {numero != null ? (
        <text x="0" y="-16" textAnchor="middle" fill="#FFFFFF" fontSize="10.8" fontWeight="800">
          {numero}
        </text>
      ) : (
        <circle cx="0" cy="-20" r="4.2" fill="#FFFFFF" />
      )}
      {etiqueta && <title>{etiqueta}</title>}
    </g>
  );
}

/** @param {{ gis?: any, puntos?: number[][], modo?: string, etiquetas?: string[], marcadores?: { punto: number[], etiqueta?: string }[], ancho?: number, alto?: number, ariaLabel?: string, fallback?: any, onSeleccionar?: (coords: { latitud: number, longitud: number }) => void }} props */
export function MapaGis({
  gis,
  puntos = [],
  modo = 'ruta',
  etiquetas = [],
  marcadores = [],
  ancho = 560,
  alto = 270,
  ariaLabel = 'Mapa cartográfico',
  fallback,
  onSeleccionar,
}) {
  const tieneProveedor = Boolean(String(gis?.url ?? '').trim());
  const clavePuntos = JSON.stringify(puntos);
  const [zoom, setZoom] = useState(() => zoomOptimo(puntos, ancho, alto));
  const [falloTiles, setFalloTiles] = useState(false);
  const [geometriaRuta, setGeometriaRuta] = useState([]);
  const [resumenRuta, setResumenRuta] = useState(null);
  const [estadoRuta, setEstadoRuta] = useState('inactiva');

  useEffect(() => {
    setZoom(zoomOptimo(puntos, ancho, alto));
  }, [clavePuntos, ancho, alto]);

  useEffect(() => {
    setFalloTiles(false);
  }, [gis?.url, gis?.apiKey]);

  useEffect(() => {
    const usaEnrutamiento = modo === 'ruta' || modo === 'poligono';
    if (!usaEnrutamiento) {
      setGeometriaRuta([]);
      setResumenRuta(null);
      setEstadoRuta('inactiva');
      return undefined;
    }

    const coordenadas = puntos.filter(p => Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])));
    const routingUrl = String(gis?.routingUrl ?? '').trim().replace(/\/+$/, '');
    const minimo = modo === 'poligono' ? 3 : 2;
    if (coordenadas.length < minimo || !routingUrl) {
      setGeometriaRuta([]);
      setResumenRuta(null);
      setEstadoRuta('error');
      return undefined;
    }

    const secuencia = [...coordenadas];
    if (modo === 'poligono') {
      const primero = secuencia[0];
      const ultimo = secuencia[secuencia.length - 1];
      if (Number(primero[0]) !== Number(ultimo[0]) || Number(primero[1]) !== Number(ultimo[1])) {
        secuencia.push(primero);
      }
    }

    const controller = new AbortController();
    setGeometriaRuta([]);
    setResumenRuta(null);
    setEstadoRuta('cargando');
    const puntosRuta = secuencia.map(([lon, lat]) => `${Number(lon)},${Number(lat)}`).join(';');
    const url = `${routingUrl}/${puntosRuta}?overview=full&geometries=geojson&steps=true`;

    fetch(url, { signal: controller.signal })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error('Respuesta de rutas no disponible');
        return respuesta.json();
      })
      .then(datos => {
        const rutaObj = datos?.code === 'Ok' ? datos.routes?.[0] : null;
        const coordenadasRuta = rutaObj?.geometry?.coordinates ?? null;
        const geometriaValida = Array.isArray(coordenadasRuta)
          && coordenadasRuta.length > 1
          && coordenadasRuta.every(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
        if (!geometriaValida) throw new Error('El servicio no devolvió una ruta válida');
        setGeometriaRuta(coordenadasRuta);
        setResumenRuta({
          distancia: formatearDistancia(Number(rutaObj?.distance)),
          duracion: formatearDuracion(Number(rutaObj?.duration)),
          vias: extraerVias(rutaObj?.legs),
        });
        setEstadoRuta('lista');
      })
      .catch(error => {
        if (error.name === 'AbortError') return;
        setGeometriaRuta([]);
        setResumenRuta(null);
        setEstadoRuta('error');
      });

    return () => controller.abort();
  }, [modo, clavePuntos, gis?.routingUrl]);

  useEffect(() => {
    if ((modo === 'ruta' || modo === 'poligono') && geometriaRuta.length > 1) {
      setZoom(zoomOptimo([...puntos, ...geometriaRuta], ancho, alto));
    }
  }, [modo, clavePuntos, geometriaRuta, ancho, alto]);

  const puntosEscena = (modo === 'ruta' || modo === 'poligono') && geometriaRuta.length > 1
    ? [...puntos, ...geometriaRuta]
    : puntos;
  const { tiles, proyectar } = calcularEscena(puntosEscena, zoom, ancho, alto);
  const proyectados = puntos.map(proyectar);
  const proyectadosRuta = geometriaRuta.map(proyectar);
  const escalaPin = Math.max(0.75, Math.min(1.05, alto / 260));
  const marcadoresValidos = marcadores.filter(
    m => Array.isArray(m?.punto) && Number.isFinite(Number(m.punto[0])) && Number.isFinite(Number(m.punto[1])),
  );
  const marcadoresProyectados = marcadoresValidos.map(m => ({ ...m, xy: proyectar(m.punto) }));
  const leyendaParadas = modo === 'ruta'
    ? etiquetas.filter(Boolean)
    : modo === 'poligono'
      ? marcadoresValidos.map((m, idx) => m.etiqueta || `Destino ${idx + 1}`)
      : [];

  function manejarClic(e) {
    if (!onSeleccionar) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const w = rect.width || ancho;
    const h = rect.height || alto;
    const px = ((e.clientX - rect.left) / w) * ancho;
    const py = ((e.clientY - rect.top) / h) * alto;
    onSeleccionar(desproyectarPunto(px, py, puntosEscena, zoom, ancho, alto));
  }

  if (!tieneProveedor || falloTiles) {
    if (modo === 'ruta' || modo === 'selector') {
      return (
        <>
          {falloTiles && <p className="gis-aviso" role="status">Cartografía externa no disponible; mostrando esquema SVG local.</p>}
          <div className="plano">
            <svg
              viewBox={`0 0 ${ancho} ${alto}`}
              role="img"
              aria-label={ariaLabel}
              className={onSeleccionar ? 'gis-interactiva' : undefined}
              onClick={manejarClic}
            >
              {proyectadosRuta.length > 1 && (
                <polyline
                  points={proyectadosRuta.map(p => p.join(',')).join(' ')}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <title>Recorrido por calles</title>
                </polyline>
              )}
              {proyectados.map(([cx, cy], i) => (
                <PinUbicacion
                  key={i}
                  cx={cx}
                  cy={cy}
                  numero={modo === 'ruta' ? i + 1 : null}
                  etiqueta={etiquetas[i] ?? (modo === 'selector' ? 'Ubicación seleccionada' : `Destino ${i + 1}`)}
                  escala={escalaPin}
                />
              ))}
            </svg>
          </div>
          {estadoRuta === 'cargando' && <p className="gis-aviso" role="status">Calculando recorrido por calles…</p>}
          {estadoRuta === 'error' && puntos.length > 1 && <p className="gis-aviso" role="status">No se pudo calcular el recorrido vial; se muestran las visitas sin conectarlas.</p>}
        </>
      );
    }
    return (
      <>
        {falloTiles && (
          <p className="gis-aviso" role="status">
            Cartografía externa no disponible; mostrando esquema SVG local.
          </p>
        )}
        {fallback}
      </>
    );
  }

  const atribucion = String(gis?.atribucion ?? '').trim() || '© OpenStreetMap contributors';
  const puntosPoligono = proyectadosRuta.length > 2 ? proyectadosRuta : proyectados;
  const viasVisibles = resumenRuta?.vias?.length
    ? resumenRuta.vias.slice(0, 6).join(' → ') + (resumenRuta.vias.length > 6 ? ' → …' : '')
    : '';

  return (
    <div className="gis-visor" data-testid="mapa-gis">
      <div className="gis-controles">
        <span className="sello">
          {modo === 'ruta' && estadoRuta === 'lista'
            ? `OSM · Ruta vial · Zoom ${zoom}`
            : modo === 'poligono' && estadoRuta === 'lista'
              ? `OSM · Perímetro vial · Zoom ${zoom}`
              : `GIS · Zoom ${zoom}`}
        </span>
        <div className="acciones">
          <button
            type="button"
            className="secundario gis-btn"
            aria-label="Alejar mapa"
            disabled={zoom <= 4}
            onClick={() => setZoom(z => Math.max(4, z - 1))}
          >
            −
          </button>
          <button
            type="button"
            className="secundario gis-btn"
            aria-label="Acercar mapa"
            disabled={zoom >= 18}
            onClick={() => setZoom(z => Math.min(18, z + 1))}
          >
            +
          </button>
        </div>
      </div>

      <div className="gis-escena" style={{ aspectRatio: `${ancho} / ${alto}` }}>
        <div className="gis-capa-tiles" aria-hidden="true">
          {tiles.map(tile => {
            const src = construirUrlTile(gis.url, gis.apiKey, tile.z, tile.x, tile.y);
            return (
              <img
                key={tile.key}
                src={src}
                alt=""
                draggable={false}
                onError={() => setFalloTiles(true)}
                style={{
                  left: `${(tile.left / ancho) * 100}%`,
                  top: `${(tile.top / alto) * 100}%`,
                  width: `${(256 / ancho) * 100}%`,
                  height: `${(256 / alto) * 100}%`,
                }}
              />
            );
          })}
        </div>

        <svg
          className={onSeleccionar ? 'gis-capa-vector gis-interactiva' : 'gis-capa-vector'}
          viewBox={`0 0 ${ancho} ${alto}`}
          role="img"
          aria-label={ariaLabel}
          onClick={manejarClic}
        >
          {modo === 'calor' && (
            <defs>
              <radialGradient id="calor-gis">
                <stop stopColor="#BA1A1A" stopOpacity=".82" />
                <stop offset="1" stopColor="#B0853E" stopOpacity="0" />
              </radialGradient>
            </defs>
          )}
          {modo === 'poligono' && puntosPoligono.length > 0 && (
            <g>
              <polygon
                points={puntosPoligono.map(p => p.join(',')).join(' ')}
                fill="rgba(15, 118, 110, 0.14)"
                stroke="#FFFFFF"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
              <polygon
                points={puntosPoligono.map(p => p.join(',')).join(' ')}
                fill="none"
                stroke="#0F766E"
                strokeWidth="3"
                strokeDasharray="7 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <title>{proyectadosRuta.length > 2 ? 'Perímetro siguiendo vías de OpenStreetMap' : 'Zona del operativo'}</title>
              </polygon>
            </g>
          )}
          {modo === 'ruta' && proyectadosRuta.length > 1 && (
            <g>
              <polyline
                points={proyectadosRuta.map(p => p.join(',')).join(' ')}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={proyectadosRuta.map(p => p.join(',')).join(' ')}
                fill="none"
                stroke="#0F766E"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <title>Recorrido por calles</title>
              </polyline>
            </g>
          )}
          {modo !== 'poligono' && proyectados.map(([cx, cy], i) =>
            modo === 'calor' ? (
              <circle key={i} cx={cx} cy={cy} r="28" fill="url(#calor-gis)">
                <title>{etiquetas[i] ?? `Foco ${i + 1}`}</title>
              </circle>
            ) : modo === 'selector' ? (
              <PinUbicacion
                key={i}
                cx={cx}
                cy={cy}
                etiqueta={etiquetas[i] ?? 'Ubicación seleccionada'}
                escala={escalaPin}
              />
            ) : (
              <PinUbicacion
                key={i}
                cx={cx}
                cy={cy}
                numero={i + 1}
                etiqueta={etiquetas[i] ?? `Destino ${i + 1}`}
                escala={escalaPin}
              />
            ),
          )}
          {modo === 'poligono' && marcadoresProyectados.map((m, i) => (
            <PinUbicacion
              key={`m-${i}`}
              cx={m.xy[0]}
              cy={m.xy[1]}
              numero={i + 1}
              etiqueta={m.etiqueta ?? `Destino ${i + 1}`}
              escala={escalaPin * 0.9}
            />
          ))}
        </svg>

        {(modo === 'ruta' || modo === 'poligono') && estadoRuta === 'cargando' && (
          <p className="gis-aviso gis-estado-ruta" role="status">Calculando trazo sobre calles OpenStreetMap…</p>
        )}
        {modo === 'ruta' && estadoRuta === 'error' && puntos.length > 1 && (
          <p className="gis-aviso gis-estado-ruta" role="status">No se pudo calcular el recorrido vial; se muestran las visitas sin conectarlas.</p>
        )}

        <div className="gis-atribucion">{atribucion}</div>
      </div>

      {leyendaParadas.length > 0 && (
        <ul className="gis-leyenda-paradas" aria-label="Puntos de llegada">
          {leyendaParadas.map((etiqueta, idx) => (
            <li key={`${idx}-${etiqueta}`}>
              <svg className="gis-pin-mini" viewBox="-12 -32 24 34" aria-hidden="true">
                <path
                  d="M 0 0 C -1.6 -4.5 -6.5 -10.5 -8.94 -14.49 A 10.5 10.5 0 1 1 8.94 -14.49 C 6.5 -10.5 1.6 -4.5 0 0 Z"
                  fill="#EA4335"
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
                <text x="0" y="-16" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
                  {idx + 1}
                </text>
              </svg>
              <span>{String(etiqueta).replace(/^#\d+\s*/, '')}</span>
            </li>
          ))}
        </ul>
      )}

      {(modo === 'ruta' || modo === 'poligono') && estadoRuta === 'lista' && resumenRuta && (
        <p className="gis-resumen-vial" role="status">
          <strong>{modo === 'ruta' ? 'Recorrido vial OSM' : 'Perímetro vial OSM'}</strong>
          {resumenRuta.distancia ? ` · ${resumenRuta.distancia}` : ''}
          {modo === 'ruta' && resumenRuta.duracion ? ` (${resumenRuta.duracion})` : ''}
          {viasVisibles ? ` · Vías: ${viasVisibles}` : ''}
        </p>
      )}
    </div>
  );
}
