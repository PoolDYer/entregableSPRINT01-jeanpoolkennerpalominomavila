import React, { useEffect, useState } from 'react';
import { calcularEscena, construirUrlTile, desproyectarPunto, zoomOptimo } from './gis.js';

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
  const [estadoRuta, setEstadoRuta] = useState('inactiva');

  useEffect(() => {
    setZoom(zoomOptimo(puntos, ancho, alto));
  }, [clavePuntos, ancho, alto]);

  useEffect(() => {
    setFalloTiles(false);
  }, [gis?.url, gis?.apiKey]);

  useEffect(() => {
    if (modo !== 'ruta') {
      setGeometriaRuta([]);
      setEstadoRuta('inactiva');
      return undefined;
    }

    const coordenadas = puntos.filter(p => Number.isFinite(Number(p?.[0])) && Number.isFinite(Number(p?.[1])));
    const routingUrl = String(gis?.routingUrl ?? '').trim().replace(/\/+$/, '');
    if (coordenadas.length < 2 || !routingUrl) {
      setGeometriaRuta([]);
      setEstadoRuta('error');
      return undefined;
    }

    const controller = new AbortController();
    setGeometriaRuta([]);
    setEstadoRuta('cargando');
    const puntosRuta = coordenadas.map(([lon, lat]) => `${Number(lon)},${Number(lat)}`).join(';');
    const url = `${routingUrl}/${puntosRuta}?overview=full&geometries=geojson&steps=false`;

    fetch(url, { signal: controller.signal })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error('Respuesta de rutas no disponible');
        return respuesta.json();
      })
      .then(datos => {
        const coordenadasRuta = datos?.code === 'Ok' ? datos.routes?.[0]?.geometry?.coordinates : null;
        const geometriaValida = Array.isArray(coordenadasRuta)
          && coordenadasRuta.length > 1
          && coordenadasRuta.every(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
        if (!geometriaValida) throw new Error('El servicio no devolvió una ruta válida');
        setGeometriaRuta(coordenadasRuta);
        setEstadoRuta('lista');
      })
      .catch(error => {
        if (error.name === 'AbortError') return;
        setGeometriaRuta([]);
        setEstadoRuta('error');
      });

    return () => controller.abort();
  }, [modo, clavePuntos, gis?.routingUrl]);

  useEffect(() => {
    if (modo === 'ruta' && geometriaRuta.length > 1) {
      setZoom(zoomOptimo([...puntos, ...geometriaRuta], ancho, alto));
    }
  }, [modo, clavePuntos, geometriaRuta, ancho, alto]);

  const puntosEscena = modo === 'ruta' && geometriaRuta.length > 1 ? [...puntos, ...geometriaRuta] : puntos;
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
                <polyline points={proyectadosRuta.map(p => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="3.5">
                  <title>Recorrido por calles</title>
                </polyline>
              )}
              {proyectados.map(([cx, cy], i) => (
                <g key={i}>
                  <circle cx={cx} cy={cy} r={modo === 'selector' ? '10' : '7'} fill={modo === 'selector' ? '#BA1A1A' : 'currentColor'} />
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

  return (
    <div className="gis-visor" data-testid="mapa-gis">
      <div className="gis-controles">
        <span className="sello">GIS · Zoom {zoom}</span>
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
          {modo === 'poligono' && proyectados.length > 0 && (
            <polygon
              points={proyectados.map(p => p.join(',')).join(' ')}
              fill="rgba(0, 38, 34, 0.22)"
              stroke="#002622"
              strokeWidth="3"
            />
          )}
          {modo === 'ruta' && proyectadosRuta.length > 1 && (
            <polyline
              points={proyectadosRuta.map(p => p.join(',')).join(' ')}
              fill="none"
              stroke="#002622"
              strokeWidth="3.5"
            ><title>Recorrido por calles</title></polyline>
          )}
          {proyectados.map(([cx, cy], i) =>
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
                <circle cx={cx} cy={cy} r="7" fill="#002622" stroke="#FFFFFF" strokeWidth="2" />
                {etiquetas[i] && <title>{etiquetas[i]}</title>}
              </g>
            ),
          )}
        </svg>

        {modo === 'ruta' && estadoRuta === 'cargando' && <p className="gis-aviso gis-estado-ruta" role="status">Calculando recorrido por calles…</p>}
        {modo === 'ruta' && estadoRuta === 'error' && puntos.length > 1 && <p className="gis-aviso gis-estado-ruta" role="status">No se pudo calcular el recorrido vial; se muestran las visitas sin conectarlas.</p>}

        <div className="gis-atribucion">{atribucion}</div>
      </div>
    </div>
  );
}
