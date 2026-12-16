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

/** @param {{ gis?: any, puntos?: number[][], modo?: string, etiquetas?: string[], ancho?: number, alto?: number, ariaLabel?: string, fallback?: any, onSeleccionar?: (coords: { latitud: number, longitud: number }) => void }} props */
export function MapaGis({
  gis,
  puntos = [],
  modo = 'ruta',
  etiquetas = [],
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
                <g key={i}>
                  <circle cx={cx} cy={cy} r={modo === 'selector' ? '10' : '9'} fill={modo === 'selector' ? '#BA1A1A' : 'currentColor'} />
                  {modo === 'ruta' && (
                    <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">
                      {i + 1}
                    </text>
                  )}
                  <title>{etiquetas[i] ?? `Visita ${i + 1}`}</title>
                </g>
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
              <g key={i}>
                <circle cx={cx} cy={cy} r="15" fill="rgba(186, 26, 26, 0.2)" />
                <circle cx={cx} cy={cy} r="8" fill="#BA1A1A" stroke="#FFFFFF" strokeWidth="2.5" />
                {etiquetas[i] && <title>{etiquetas[i]}</title>}
              </g>
            ) : (
              <g key={i}>
                <circle cx={cx} cy={cy} r="10.5" fill="#002622" stroke="#FFFFFF" strokeWidth="2.4" />
                <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {i + 1}
                </text>
                {etiquetas[i] && <title>{etiquetas[i]}</title>}
              </g>
            ),
          )}
        </svg>

        {(modo === 'ruta' || modo === 'poligono') && estadoRuta === 'cargando' && (
          <p className="gis-aviso gis-estado-ruta" role="status">Calculando trazo sobre calles OpenStreetMap…</p>
        )}
        {modo === 'ruta' && estadoRuta === 'error' && puntos.length > 1 && (
          <p className="gis-aviso gis-estado-ruta" role="status">No se pudo calcular el recorrido vial; se muestran las visitas sin conectarlas.</p>
        )}

        <div className="gis-atribucion">{atribucion}</div>
      </div>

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
