import React, { useEffect, useRef, useState } from 'react';
import { MapaGis } from './MapaGis.jsx';

const roles = {
  ADMIN_TI: 'Administración TI',
  COORDINADOR: 'Coordinación',
  INSPECTOR: 'Inspección',
  PRESTADOR: 'Prestador',
};

const fecha = valor =>
  valor
    ? new Intl.DateTimeFormat('es-PE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Lima',
      }).format(new Date(valor))
    : 'Sin fecha';

const sello = (texto, clase = '') => <span className={`etiqueta ${clase}`}>{texto}</span>;

const prefijosComunes = new Set([
  'hotel', 'hostal', 'hospedaje', 'apart', 'resort', 'albergue', 'casa',
  'villa', 'residencial', 'restaurante', 'agencia', 'cafeteria', 'cafe',
  'bar', 'posada', 'lodge', 'estancia', 'el', 'la', 'los', 'las', 'de', 'del',
]);

export function nombreActaPdf(nombre, fechaValor, operacion) {
  const tokens = String(nombre ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const prefijo = (tokens.find(t => !prefijosComunes.has(t.toLowerCase())) ?? tokens[0] ?? 'ACTA').slice(0, 4);
  const d = fechaValor ? new Date(fechaValor) : new Date();
  const dia = Number.isNaN(d.getTime())
    ? '00000000'
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d).replaceAll('-', '');
  const corto = String(operacion ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase();
  return `${corto ? `${prefijo}-${dia}-${corto}` : `${prefijo}-${dia}`}.pdf`;
}

const criteriosVisita = [
  ['placa_qr_visible', 'Placa QR visible en el establecimiento'],
  ['conformidad_sanitaria', 'Conformidad de condiciones sanitarias'],
  ['libro_reclamaciones', 'Libro de reclamaciones disponible'],
  ['tarifario_visible', 'Tarifario exhibido al público'],
];

function useDatos(peticion) {
  const ultima = useRef(peticion);
  ultima.current = peticion;
  const [estado, setEstado] = useState({ datos: null, error: '', cargando: true });
  function cargar() {
    setEstado(anterior => ({ ...anterior, error: '', cargando: true }));
    return ultima.current().then(
      datos => setEstado({ datos, error: '', cargando: false }),
      error => setEstado(anterior => ({ ...anterior, error: error.message, cargando: false })),
    );
  }
  useEffect(() => {
    cargar();
  }, []);
  return { ...estado, cargar };
}

function Consulta({ estado, children, vacio = 'Sin registros.' }) {
  return (
    <div aria-busy={estado.cargando}>
      {estado.error && (
        <p role="alert" className="error">
          {estado.error}{' '}
          <button type="button" className="secundario" onClick={estado.cargar}>
            Reintentar
          </button>
        </p>
      )}
      {estado.cargando && !estado.datos && <p role="status">Cargando…</p>}
      {estado.datos && (estado.datos.length === 0 ? <p>{vacio}</p> : children(estado.datos))}
    </div>
  );
}

function useAccion() {
  const [estado, setEstado] = useState({ cargando: false, error: '', mensaje: '' });
  async function ejecutar(accion, mensaje) {
    setEstado({ cargando: true, error: '', mensaje: '' });
    try {
      await accion();
      setEstado({ cargando: false, error: '', mensaje });
    } catch (error) {
      setEstado({ cargando: false, error: error.message, mensaje: '' });
    }
  }
  return { ...estado, ejecutar };
}

function Feedback({ accion }) {
  return (
    <>
      {accion.error && (
        <p className="error" role="alert">
          {accion.error}
        </p>
      )}
      {accion.mensaje && (
        <p className="bien" role="status">
          {accion.mensaje}
        </p>
      )}
    </>
  );
}

function Tabla({ columnas, filas }) {
  return (
    <div className="tabla" tabIndex="0" role="region" aria-label="Datos de la tabla">
      <table>
        <thead>
          <tr>
            {columnas.map(([titulo]) => (
              <th scope="col" key={titulo}>
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map(fila => (
            <tr key={fila.id}>
              {columnas.map(([titulo, campo]) => (
                <td key={titulo}>{typeof campo === 'function' ? campo(fila) : fila[campo] ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const adjuntos = {
  foto: { tipo: 'FOTO', formatos: 'image/png,image/jpeg', ayuda: 'La fotografía debe ser PNG o JPEG.' },
  firma: { tipo: 'FIRMA', formatos: 'image/png', ayuda: 'La firma debe ser PNG.' },
  descargo: { tipo: 'DESCARGO', formatos: 'image/png,image/jpeg,application/pdf', ayuda: 'El descargo admite PNG, JPEG o PDF.' },
};

function validarAdjunto(archivo, campo) {
  const regla = adjuntos[campo];
  if (!archivo || !archivo.size) throw Error(`El archivo de ${campo} está vacío.`);
  if (archivo.size > 5 * 1024 * 1024) throw Error(`${archivo.name} supera el máximo de 5 MiB.`);
  if (!regla.formatos.split(',').includes(archivo.type)) throw Error(regla.ayuda);
}

function DatosFormulario(e) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}

function Plano({ puntos, modo = 'ruta', etiquetas = [], marcadores = [], ancho = 340, alto = 170, gis = { url: '', apiKey: '', atribucion: '' } }) {
  if (!puntos.length) return null;
  const xs = puntos.map(p => Number(p[0]));
  const ys = puntos.map(p => Number(p[1]));
  const rango = valores => ({ min: Math.min(...valores), ancho: Math.max(...valores) - Math.min(...valores) });
  const x = rango(xs);
  const y = rango(ys);
  const margen = 22;
  const proyectados = puntos.map(([lon, lat]) => [
    x.ancho ? margen + ((lon - x.min) / x.ancho) * (ancho - margen * 2) : ancho / 2,
    y.ancho ? alto - margen - ((lat - y.min) / y.ancho) * (alto - margen * 2) : alto / 2,
  ]);
  const fallback = (
    <div className="plano">
      <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label="Esquema geográfico de las coordenadas asignadas">
        {modo !== 'ruta' && <polyline points={proyectados.map(p => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="3" />}
        {proyectados.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="6" fill="currentColor" />
        ))}
      </svg>
    </div>
  );
  return (
    <MapaGis
      gis={gis}
      puntos={puntos}
      modo={modo}
      etiquetas={etiquetas}
      marcadores={marcadores}
      ancho={ancho}
      alto={alto}
      ariaLabel="Esquema geográfico de las coordenadas asignadas"
      fallback={fallback}
    />
  );
}

export function Coordinacion({ json, gis = { url: '', apiKey: '', atribucion: '' } }) {
  const cat = useDatos(() => Promise.all([json('/operativos'), json('/usuarios/inspectores'), json('/prestadores')]));
  const accion = useAccion();
  const [operativo, setOperativo] = useState('');
  const [rutas, setRutas] = useState([]);
  const [cargandoRutas, setCargandoRutas] = useState(false);
  const [errorRutas, setErrorRutas] = useState('');
  const [inspector, setInspector] = useState('');
  const [visitas, setVisitas] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [formulario, setFormulario] = useState(false);
  const [coordsExtra, setCoordsExtra] = useState({});
  const coordsSolicitadas = useRef(new Set());
  const actual = rutas.find(r => r.inspector_id === inspector);

  useEffect(() => {
    const listaPrestadores = cat.datos?.[2] ?? [];
    if (!visitas.length || !listaPrestadores.length) return;
    const faltantes = visitas.filter(id => {
      if (coordsSolicitadas.current.has(id)) return false;
      const p = listaPrestadores.find(item => item.id === id);
      return p && (!Number.isFinite(Number(p.latitud)) || !Number.isFinite(Number(p.longitud)));
    });
    if (!faltantes.length) return;
    let activo = true;
    for (const id of faltantes) {
      coordsSolicitadas.current.add(id);
      Promise.resolve(json('/prestadores/' + id))
        .then(detalle => {
          if (!activo || !detalle) return;
          const lat = Number(detalle.latitud);
          const lon = Number(detalle.longitud);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            setCoordsExtra(prev => ({ ...prev, [id]: { latitud: lat, longitud: lon, direccion: detalle.direccion } }));
          }
        })
        .catch(() => {});
    }
    return () => { activo = false; };
  }, [visitas, cat.datos]);

  function moverVisita(indice, delta) {
    setVisitas(prev => {
      const destino = indice + delta;
      if (destino < 0 || destino >= prev.length) return prev;
      const copia = [...prev];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia;
    });
  }

  function cargarRutaEnEditor(rutaObj) {
    setInspector(rutaObj.inspector_id);
    setVisitas([...(rutaObj.prestadores ?? [])]);
  }

  async function seleccionar(id) {
    setOperativo(id);
    setInspector('');
    setVisitas([]);
    setRutas([]);
    setErrorRutas('');
    if (!id) return;
    setCargandoRutas(true);
    try {
      const lista = await json('/operativos/' + id + '/rutas');
      setRutas(lista);
      if (lista?.length) {
        cargarRutaEnEditor(lista[0]);
      }
    } catch (error) {
      setErrorRutas(error.message);
    } finally {
      setCargandoRutas(false);
    }
  }

  function programar(e) {
    const d = DatosFormulario(e);
    accion.ejecutar(async () => {
      const vertices = String(d.get('sector'))
        .trim()
        .split(/\r?\n/)
        .map(linea => linea.trim().split(/[,\s]+/).map(Number));
      if (vertices.length < 3 || vertices.some(p => p.length !== 2 || p.some(n => !Number.isFinite(n)))) {
        throw Error('Ingresa al menos tres pares de longitud y latitud, uno por línea.');
      }
      const anillo = [...vertices];
      if (anillo[0].some((n, i) => n !== anillo.at(-1)[i])) anillo.push(anillo[0]);
      const nuevo = await json('/operativos', 'POST', {
        nombre: d.get('nombre'),
        inicio: new Date(d.get('inicio')).toISOString(),
        fin: new Date(d.get('fin')).toISOString(),
        poligono: { type: 'Polygon', coordinates: [anillo] },
      });
      setFormulario(false);
      await cat.cargar();
      await seleccionar(nuevo.id);
    }, 'Operativo programado.');
  }

  function asignar(e) {
    e.preventDefault();
    accion.ejecutar(async () => {
      const nueva = await json('/operativos/' + operativo + '/rutas', 'POST', {
        inspector,
        prestadores: visitas,
        version: actual?.version ?? 0,
      });
      setRutas(prev => [...prev.filter(r => r.inspector_id !== inspector), nueva]);
    }, 'Ruta guardada y disponible para el inspector.');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">DIRCETUR Ayacucho · Subdirección de Fiscalización</p>
          <h1>Coordinación Operativa de Fiscalización</h1>
        </div>
        <div className="acciones">
          <button type="button" onClick={() => setFormulario(!formulario)}>
            <span className="icono-ms" aria-hidden="true">{formulario ? 'close' : 'add_circle'}</span>
            {formulario ? 'Cerrar formulario' : 'Nuevo operativo'}
          </button>
        </div>
      </div>

      <Feedback accion={accion} />

      {formulario && (
        <section className="panel">
          <h2>Programar operativo y delimitar sector</h2>
          <form onSubmit={programar}>
            <label>
              Nombre
              <input name="nombre" required placeholder="Ej. Control Semana Santa" />
            </label>
            <div className="dividir">
              <label>
                Inicio
                <input name="inicio" type="datetime-local" required />
              </label>
              <label>
                Fin
                <input name="fin" type="datetime-local" required />
              </label>
            </div>
            <label>
              Vértices del sector (longitud, latitud)
              <textarea name="sector" required placeholder={'-74.23, -13.15\n-74.22, -13.15\n-74.22, -13.17'} />
            </label>
            <button disabled={accion.cargando}>Programar operativo</button>
          </form>
        </section>
      )}

      <Consulta estado={cat}>
        {([operativos, inspectores, prestadores]) => {
          const asignadosTotal = new Set(rutas.flatMap(r => r.prestadores)).size;
          const mapaPrestadores = new Map(prestadores.map(p => [p.id, p]));
          const visitasDetalle = visitas
            .map(id => {
              const base = mapaPrestadores.get(id);
              const extra = coordsExtra[id];
              if (!base) return null;
              return { ...base, ...extra };
            })
            .filter(Boolean);
          const puntosRuta = visitasDetalle
            .filter(p => Number.isFinite(Number(p.longitud)) && Number.isFinite(Number(p.latitud)))
            .map(p => [Number(p.longitud), Number(p.latitud)]);
          const etiquetasRuta = visitasDetalle
            .filter(p => Number.isFinite(Number(p.longitud)) && Number.isFinite(Number(p.latitud)))
            .map((p, i) => `#${i + 1} ${p.nombre}`);
          const marcadoresRuta = puntosRuta.map((punto, i) => ({ punto, etiqueta: etiquetasRuta[i] }));
          return (
            <>
              <section className="panel filtro-panel">
                <label>
                  Operativo
                  <select value={operativo} disabled={cargandoRutas} onChange={e => seleccionar(e.target.value)}>
                    <option value="">Selecciona un operativo</option>
                    {operativos.map(o => (
                      <option value={o.id} key={o.id}>
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="secundario"
                  onClick={() => {
                    cat.cargar();
                    if (operativo) seleccionar(operativo);
                  }}
                >
                  <span className="icono-ms" aria-hidden="true">sync</span>
                  Actualizar rutas
                </button>
              </section>

              <ol className="secuencia" aria-label="Secuencia técnica de fiscalización">
                {['Programar operativo', 'Delimitar sector', 'Asignar inspector', 'Publicar ruta'].map((etapa, i) => (
                  <li key={etapa} className={operativo && (i < 2 || rutas.length > 0) ? 'hecho' : ''}>
                    <span>{i + 1}</span>
                    {etapa}
                  </li>
                ))}
              </ol>

              <div className="metricas">
                <article>
                  <strong>{operativos.length}</strong>
                  Operativos registrados
                </article>
                <article>
                  <strong>{rutas.length}</strong>
                  Rutas del operativo
                </article>
                <article>
                  <strong>{asignadosTotal}</strong>
                  Prestadores asignados
                </article>
                <article>
                  <strong>{prestadores.length}</strong>
                  Padrón total disponible
                </article>
              </div>

              {errorRutas && (
                <p className="error" role="alert">
                  {errorRutas}
                </p>
              )}

              {operativo && !errorRutas && (
                <div className="panel-12">
                  <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <h2>Padrón de visitas de campo</h2>
                    {rutas.length ? (
                      <Tabla
                        filas={rutas}
                        columnas={[
                          ['Inspector', r => inspectores.find(i => i.id === r.inspector_id)?.nombre ?? 'Inspector no activo'],
                          ['Visitas', r => r.prestadores.length],
                          ['Versión', r => `v${r.version}`],
                          [
                            'Acción',
                            r => (
                              <button
                                type="button"
                                className="secundario"
                                onClick={() => cargarRutaEnEditor(r)}
                              >
                                Editar ruta
                              </button>
                            ),
                          ],
                        ]}
                      />
                    ) : (
                      <p>{cargandoRutas ? 'Cargando rutas…' : 'Todavía no hay rutas asignadas a este operativo.'}</p>
                    )}
                    {visitasDetalle.length > 0 && (
                      <div>
                        <span className="ceja">
                          Recorrido vial del inspector (calles y avenidas OSM) · {visitasDetalle.length} paradas
                          {actual ? ` (v${actual.version} → v${actual.version + 1})` : ' (nueva ruta v1)'}
                        </span>
                        <Plano
                          puntos={puntosRuta}
                          modo="ruta"
                          etiquetas={etiquetasRuta}
                          ancho={560}
                          alto={270}
                          gis={gis}
                        />
                      </div>
                    )}
                    <div>
                      <span className="ceja">Perímetro vial del sector del operativo (OpenStreetMap)</span>
                      <Plano
                        puntos={operativos.find(o => o.id === operativo)?.poligono?.coordinates?.[0] ?? []}
                        modo="poligono"
                        marcadores={marcadoresRuta}
                        ancho={560}
                        alto={270}
                        gis={gis}
                      />
                    </div>
                  </section>

                  <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <h2>Asignar o actualizar ruta</h2>
                    <form onSubmit={asignar}>
                      <label>
                        Inspector
                        <select
                          aria-label="Inspector"
                          value={inspector}
                          required
                          onChange={e => {
                            const id = e.target.value;
                            setInspector(id);
                            setVisitas(rutas.find(r => r.inspector_id === id)?.prestadores ?? []);
                          }}
                        >
                          <option value="">Selecciona un inspector</option>
                          {inspectores.map(i => (
                            <option key={i.id} value={i.id}>
                              {i.nombre}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Buscar visitas
                        <input value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="Nombre o RUC" />
                      </label>
                      <fieldset className="selector-visitas">
                        <legend>Prestadores · {visitas.length} seleccionados</legend>
                        {prestadores
                          .filter(p => [p.nombre, p.ruc].some(v => v?.toLowerCase().includes(filtro.toLowerCase())))
                          .map(p => (
                            <label key={p.id}>
                              <input
                                type="checkbox"
                                checked={visitas.includes(p.id)}
                                onChange={e =>
                                  setVisitas(e.target.checked ? [...visitas, p.id] : visitas.filter(id => id !== p.id))
                                }
                              />
                              {p.nombre}
                            </label>
                          ))}
                      </fieldset>
                      {visitasDetalle.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <span className="ceja">
                            Orden del recorrido · {actual ? `Actualizando ruta v${actual.version}` : 'Nueva ruta v1'}
                          </span>
                          <ol className="lista-visitas" aria-label="Orden del recorrido">
                            {visitasDetalle.map((p, idx) => (
                              <li key={p.id}>
                                <div style={{ flex: 1 }}>
                                  <span className="sello sello-neutro">#{idx + 1}</span>{' '}
                                  <strong>{p.nombre}</strong>
                                </div>
                                <div className="acciones">
                                  <button
                                    type="button"
                                    className="secundario"
                                    aria-label={`Subir ${p.nombre}`}
                                    disabled={idx === 0 || accion.cargando}
                                    onClick={() => moverVisita(idx, -1)}
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    className="secundario"
                                    aria-label={`Bajar ${p.nombre}`}
                                    disabled={idx === visitasDetalle.length - 1 || accion.cargando}
                                    onClick={() => moverVisita(idx, 1)}
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    className="secundario"
                                    aria-label={`Quitar ${p.nombre}`}
                                    disabled={accion.cargando}
                                    onClick={() => setVisitas(prev => prev.filter(id => id !== p.id))}
                                  >
                                    Quitar
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      <button disabled={!visitas.length || accion.cargando || cargandoRutas}>
                        {actual ? `Actualizar ruta a v${actual.version + 1}` : 'Guardar ruta'}
                      </button>
                    </form>
                  </section>
                </div>
              )}
            </>
          );
        }}
      </Consulta>
    </div>
  );
}

export function MisRutas({ json, empezar, gis = { url: '', apiKey: '', atribucion: '' } }) {
  const consulta = useDatos(() => json('/rutas/mias'));
  const [modo, setModo] = useState('lista');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">Inspección de campo · Huamanga</p>
          <h1>Mis rutas del inspector</h1>
        </div>
        <button className="secundario" type="button" onClick={consulta.cargar}>
          <span className="icono-ms" aria-hidden="true">sync</span>
          Actualizar rutas
        </button>
      </div>

      <div className="segmento" style={{ maxWidth: '340px' }}>
        <button
          type="button"
          className={modo === 'lista' ? 'activo' : ''}
          aria-pressed={modo === 'lista'}
          onClick={() => setModo('lista')}
        >
          Lista Visitas
        </button>
        <button
          type="button"
          className={modo === 'mapa' ? 'activo' : ''}
          aria-pressed={modo === 'mapa'}
          onClick={() => setModo('mapa')}
        >
          Mapa GPS
        </button>
      </div>

      <Consulta estado={consulta} vacio="Aún no tienes rutas asignadas.">
        {rutas =>
          rutas.map(ruta => {
            const vigente = Date.now() >= Date.parse(ruta.inicio) && Date.now() <= Date.parse(ruta.fin);
            return (
              <section key={ruta.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="cabecera-vista">
                  <div>
                    <span className="ceja">Ruta v{ruta.version}</span>
                    <h2>{ruta.nombre}</h2>
                    <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                      {fecha(ruta.inicio)} — {fecha(ruta.fin)}
                    </p>
                  </div>
                  {sello(vigente ? 'En curso' : 'Fuera de la ventana operativa', vigente ? '' : 'sello-bronce')}
                </div>

                {modo === 'lista' && (
                  <ol className="lista-visitas">
                    {ruta.visitas.map((visita, idx) => (
                      <li key={visita.id}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span className="sello sello-neutro">#{idx + 1}</span>
                            <strong>{visita.nombre}</strong>
                          </div>
                          <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)', marginTop: '0.25rem' }}>
                            {visita.direccion} · {visita.distrito}
                          </p>
                        </div>
                        <button disabled={!vigente} type="button" onClick={() => empezar(ruta, visita)}>
                          <span className="icono-ms" aria-hidden="true">fact_check</span>
                          Iniciar inspección
                        </button>
                      </li>
                    ))}
                  </ol>
                )}

                <div>
                  <h3>{modo === 'mapa' ? 'Recorrido georreferenciado' : 'Mapa de la ruta'}</h3>
                  <Plano
                    puntos={ruta.visitas.map(p => [p.longitud, p.latitud])}
                    modo="ruta"
                    etiquetas={ruta.visitas.map(p => p.nombre)}
                    ancho={modo === 'mapa' ? 720 : 560}
                    alto={modo === 'mapa' ? 440 : 260}
                    gis={gis}
                  />
                  <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)', marginTop: '0.5rem' }}>
                    {ruta.visitas.length} visitas asignadas · Versión {ruta.version}
                  </p>
                </div>
              </section>
            );
          })
        }
      </Consulta>
    </div>
  );
}

export function InspeccionGuiada({ contexto, json, cargar, volver }) {
  const [paso, setPaso] = useState(0);
  const [operacion] = useState(() => crypto.randomUUID());
  const [motivo, setMotivo] = useState('');
  const [observacion, setObservacion] = useState('');
  const [criterios, setCriterios] = useState({
    placa_qr_visible: false,
    conformidad_sanitaria: false,
    libro_reclamaciones: false,
    tarifario_visible: false,
  });
  const [archivos, setArchivos] = useState({});
  const [borrador, setBorrador] = useState(null);
  const [recibo, setRecibo] = useState(null);
  const accion = useAccion();
  const { ruta, visita } = contexto;
  const pasos = ['Datos de la visita', 'Observaciones', 'Evidencias', 'Revisión'];

  function adjuntar(e) {
    e.preventDefault();
    const pendientes = ['foto', 'firma'].filter(nombre => !archivos[nombre])
      .map(nombre => [nombre, e.currentTarget.elements[nombre].files[0]]);
    accion.ejecutar(async () => {
      const guardados = { ...archivos };
      for (const [nombre, archivo] of pendientes) validarAdjunto(archivo, nombre);
      for (const [nombre, archivo] of pendientes) {
        const { id } = await cargar({ archivo, prestador_id: visita.id }, adjuntos[nombre].tipo);
        guardados[nombre] = { id, nombre: archivo.name };
        setArchivos({ ...guardados });
      }
      setPaso(3);
    }, 'Evidencias cargadas con integridad SHA-256.');
  }

  function confirmar() {
    accion.ejecutar(async () => {
      const datos = borrador ?? {
        operacion,
        prestador_id: visita.id,
        ruta_id: ruta.id,
        version: ruta.version,
        formulario: { ...(motivo.trim() && { motivo: motivo.trim() }), observacion, ...criterios },
        foto: archivos.foto.id,
        firma: archivos.firma.id,
      };
      if (!borrador) {
        await json('/inspecciones', 'POST', datos);
        setBorrador(datos);
      }
      setRecibo(await json('/inspecciones/' + operacion + '/confirmar', 'POST', datos));
    }, 'Inspección confirmada.');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">SIFITUR · Operativo en Terreno</p>
          <h1>Formulario de acta</h1>
        </div>
        <button type="button" className="secundario" onClick={volver}>
          <span className="icono-ms" aria-hidden="true">arrow_back</span>
          Volver a mis rutas
        </button>
      </div>

      <ol className="secuencia">
        {pasos.map((titulo, i) => (
          <li key={titulo} aria-current={i === paso ? 'step' : undefined} className={i < paso ? 'hecho' : ''}>
            <span>{i + 1}</span>
            {titulo}
          </li>
        ))}
      </ol>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="cabecera-vista">
          <div>
            <span className="ceja">Establecimiento fiscalizado</span>
            <h2>{visita.nombre}</h2>
          </div>
          {sello(`Paso ${paso + 1} de 4`, 'sello-bronce')}
        </div>

        <Feedback accion={accion} />

        {recibo ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div className="destacado">
              <span className="ceja" style={{ color: 'var(--primary-fixed)' }}>Acta Preliminar Emitida</span>
              <p role="status" style={{ fontWeight: 700, fontSize: '1rem' }}>
                Estado recibido: {recibo.estado}
              </p>
              <code style={{ color: '#FFDEAE' }}>{operacion}</code>
            </div>
            <button type="button" className="secundario" onClick={volver}>
              Volver a mis rutas
            </button>
          </div>
        ) : (
          <>
            {paso === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <p>
                  <strong>Ubicación:</strong> {visita.direccion} · {visita.distrito}
                </p>
                <p>
                  <strong>Operativo / Ruta:</strong> {ruta.nombre} · versión {ruta.version}
                </p>
                <div>
                  <button type="button" onClick={() => setPaso(1)}>
                    Continuar
                  </button>
                </div>
              </div>
            )}

            {paso === 1 && (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  setPaso(2);
                }}
              >
                <label>
                  Motivo / descripción de la inspección
                  <textarea
                    value={motivo}
                    onChange={e => setMotivo(e.target.value)}
                    placeholder="Ej. Inspección inopinada nocturna / verificación de formalidad, tarifario y placa QR"
                    required
                  />
                </label>
                <label>
                  Observación de la visita
                  <textarea
                    value={observacion}
                    onChange={e => setObservacion(e.target.value)}
                    placeholder="Detalle constatado en campo durante la inspección..."
                    required
                  />
                </label>
                <fieldset className="selector-visitas">
                  <legend>Verificaciones constatadas en campo (Inspector)</legend>
                  {criteriosVisita.map(([clave, etiqueta]) => (
                    <label key={clave}>
                      <input
                        type="checkbox"
                        checked={criterios[clave]}
                        onChange={e => setCriterios(prev => ({ ...prev, [clave]: e.target.checked }))}
                      />
                      {etiqueta}
                    </label>
                  ))}
                </fieldset>
                <button>Continuar</button>
              </form>
            )}

            {paso === 2 && (
              <form onSubmit={adjuntar}>
                <p id="formatos-visita">Fotografía en PNG o JPEG y firma en PNG. Máximo 5 MiB por archivo.</p>
                {[
                  ['foto', 'Fotografía'],
                  ['firma', 'Firma manuscrita digitalizada'],
                ].map(([id, texto]) =>
                  archivos[id] ? (
                    <p key={id} className="bien">
                      {texto}: {archivos[id].nombre} (SHA-256 verificado)
                    </p>
                  ) : (
                    <label key={id}>
                      {texto}
                      <input name={id} type="file" accept={adjuntos[id].formatos} aria-describedby="formatos-visita" disabled={accion.cargando} required />
                    </label>
                  ),
                )}
                <button disabled={accion.cargando}>Cargar evidencias y continuar</button>
              </form>
            )}

            {paso === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ padding: '0.9rem', borderRadius: '10px', background: 'var(--surface-container-low)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <p><strong>Establecimiento:</strong> {visita.nombre}</p>
                  <p><strong>Ubicación:</strong> {visita.direccion} · {visita.distrito}</p>
                  <p><strong>Operativo / Ruta:</strong> {ruta.nombre} · versión {ruta.version}</p>
                  <p><strong>Motivo de la inspección:</strong> {motivo}</p>
                  <p><strong>Observación registrada:</strong> {observacion}</p>
                  {criteriosVisita.map(([clave, etiqueta]) => (
                    <p key={clave}><strong>{etiqueta}:</strong> {criterios[clave] ? 'Sí' : 'No'}</p>
                  ))}
                </div>
                <dl>
                  <dt>Fotografía</dt>
                  <dd>{archivos.foto.nombre}</dd>
                  <dt>Firma</dt>
                  <dd>{archivos.firma.nombre}</dd>
                </dl>
                <div>
                  <button type="button" onClick={confirmar} disabled={accion.cargando}>
                    Confirmar inspección
                  </button>
                </div>
              </div>
            )}

            {paso > 0 && !borrador && (
              <div>
                <button type="button" className="secundario" onClick={() => setPaso(paso - 1)} disabled={accion.cargando}>
                  Anterior
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function Expediente({ usuario, json, cargar, descargar }) {
  const consulta = useDatos(() =>
    Promise.all([json('/prestadores/' + usuario.prestador_id), json('/inspecciones'), json('/subsanaciones')]),
  );
  const accion = useAccion();
  const [operacion, setOperacion] = useState('');
  const [pruebasGuardadas, setPruebasGuardadas] = useState([]);

  function enviar(e) {
    const formulario = e.currentTarget;
    const d = DatosFormulario(e);
    const archivos = Array.from(formulario.elements.archivos.files);
    accion.ejecutar(async () => {
      const guardadas = [...pruebasGuardadas];
      if (!archivos.length && !guardadas.length) throw Error('Adjunta al menos un archivo.');
      if (archivos.length + guardadas.length > 12) throw Error('Adjunta hasta doce archivos.');
      for (const archivo of archivos) validarAdjunto(archivo, 'descargo');
      formulario.elements.archivos.value = '';
      for (const archivo of archivos) {
        const { id } = await cargar({ archivo, prestador_id: usuario.prestador_id }, adjuntos.descargo.tipo);
        guardadas.push({ id, nombre: archivo.name });
        setPruebasGuardadas([...guardadas]);
      }
      const pruebas = guardadas.map(p => p.id);
      const descargo = await json('/subsanaciones', 'POST', { operacion, texto: d.get('texto'), pruebas });
      setOperacion('');
      setPruebasGuardadas([]);
      await consulta.cargar();
      return descargo;
    }, 'Descargo recibido. Consulta el estado en el expediente.');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">Portal del Administrado · Ley N° 27444</p>
          <h1>Mi expediente de fiscalización</h1>
        </div>
        <button type="button" className="secundario" onClick={consulta.cargar}>
          <span className="icono-ms" aria-hidden="true">sync</span>
          Actualizar expediente
        </button>
      </div>

      <Feedback accion={accion} />

      <Consulta estado={consulta}>
        {([local, actas, descargos]) => {
          const conPlazo = actas.find(a => a.estado === 'EMITIDA' && a.plazo);
          return (
            <>
              <section className="destacado">
                <div className="cabecera-vista">
                  <div>
                    <span className="ceja" style={{ color: 'var(--secondary-fixed-dim)' }}>
                      RUC {local.ruc} · {local.categoria}
                    </span>
                    <h2 style={{ color: '#fff', fontSize: '1.45rem' }}>{local.nombre}</h2>
                    <p>
                      {local.direccion} · {local.distrito}
                    </p>
                  </div>
                  {sello(local.formal ? 'Formalidad registrada' : 'Formalidad no registrada', local.formal ? '' : 'sello-bronce')}
                </div>
              </section>

              <div className="panel-12">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <section className="panel">
                    <h2>Actas de fiscalización y pliego de observaciones</h2>
                    {actas.length ? (
                      <ul className="lista-visitas" style={{ marginTop: '0.85rem' }}>
                        {actas.map(acta => (
                          <li key={acta.id}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                {sello(acta.estado, acta.estado === 'ANULADA' ? 'sello-alerta' : acta.estado === 'EMITIDA' ? '' : 'sello-bronce')}
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fecha(acta.fecha)}</span>
                              </div>
                              {acta.formulario?.observacion && <p style={{ marginTop: '0.45rem' }}>{acta.formulario.observacion}</p>}
                              {acta.plazo && (
                                <p style={{ fontSize: '0.84rem', color: 'var(--secondary)', fontWeight: 700 }}>
                                  Plazo perentorio: {fecha(acta.plazo)}
                                </p>
                              )}
                            </div>
                            <div className="acciones">
                              {acta.estado === 'EMITIDA' && (
                                <button
                                  type="button"
                                  className="secundario"
                                  disabled={accion.cargando}
                                  onClick={() =>
                                    accion.ejecutar(
                                      () => descargar('/inspecciones/' + acta.operacion + '/acta', nombreActaPdf(local.nombre, acta.fecha, acta.operacion)),
                                      'Acta descargada.',
                                    )
                                  }
                                >
                                  Descargar acta
                                </button>
                              )}
                              {acta.estado === 'EMITIDA' && acta.plazo && !descargos.some(x => x.inspeccion_id === acta.id) && (
                                <button
                                  type="button"
                                  disabled={accion.cargando}
                                  onClick={() => {
                                    if (operacion !== acta.operacion) setPruebasGuardadas([]);
                                    setOperacion(acta.operacion);
                                  }}
                                >
                                  Presentar descargo
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No hay actas para este prestador.</p>
                    )}
                  </section>

                  {operacion && (
                    <section className="panel">
                      <h2>Nuevo descargo</h2>
                      <form key={operacion} onSubmit={enviar}>
                        <label>
                          Descargo
                          <textarea name="texto" maxLength={4000} required placeholder="Describe la corrección implementada y sustento..." />
                        </label>
                        <p id="formatos-descargo">De 1 a 12 archivos PNG, JPEG o PDF. Máximo 5 MiB por archivo.</p>
                        <label>
                          Archivos de prueba
                          <input
                            name="archivos"
                            type="file"
                            accept={adjuntos.descargo.formatos}
                            aria-describedby="formatos-descargo"
                            disabled={accion.cargando}
                            multiple
                            required={!pruebasGuardadas.length}
                          />
                        </label>
                        {pruebasGuardadas.length > 0 && (
                          <p className="bien">
                            Archivos conservados ({pruebasGuardadas.length}) · {pruebasGuardadas.map(p => p.nombre).join(', ')}.
                            {' '}Si reintentas el envío, adjunta solo los archivos pendientes.
                          </p>
                        )}
                        <button disabled={accion.cargando}>Enviar descargo</button>
                      </form>
                    </section>
                  )}

                  <section className="panel">
                    <h2>Subsanaciones presentadas</h2>
                    {descargos.length ? (
                      <ul className="lista-visitas" style={{ marginTop: '0.85rem' }}>
                        {descargos.map(d => (
                          <li key={d.id}>
                            <div>
                              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {sello(d.decision ?? 'En revisión', d.decision === 'RECHAZADO' ? 'sello-alerta' : d.decision ? '' : 'sello-bronce')}
                                {d.tardio && sello('Recibido fuera de plazo', 'sello-alerta')}
                              </div>
                              <p style={{ marginTop: '0.45rem' }}>{d.texto}</p>
                              {d.motivo && <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>{d.motivo}</p>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>Sin descargos enviados.</p>
                    )}
                  </section>
                </div>

                <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {conPlazo && (
                    <div className="alerta-urgente">
                      <span className="ceja">Término Perentorio</span>
                      <h3>Plazo de subsanación abierto</h3>
                      <p style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
                        Fecha límite exacta: <strong>{fecha(conPlazo.plazo)}</strong>
                      </p>
                    </div>
                  )}

                  <section className="panel">
                    <h3>Cronología del Proceso</h3>
                    <ul className="cronologia" style={{ marginTop: '0.85rem' }}>
                      <li>
                        <strong>Expediente del establecimiento</strong>
                        <div>{local.nombre}</div>
                      </li>
                      <li>
                        <strong>Actas registradas ({actas.length})</strong>
                        <div>{actas[0] ? fecha(actas[0].fecha) : 'Sin inspecciones'}</div>
                      </li>
                      <li>
                        <strong>Descargos remitidos ({descargos.length})</strong>
                        <div>{descargos[0] ? descargos[0].decision ?? 'En evaluación' : 'Pendiente'}</div>
                      </li>
                    </ul>
                  </section>
                </aside>
              </div>
            </>
          );
        }}
      </Consulta>
    </div>
  );
}

export function Administracion({ json, vista, ir }) {
  const auditoria = vista === 'auditoria';
  const consulta = useDatos(() => json(auditoria ? '/auditoria' : '/usuarios'));
  const padron = useDatos(() => (auditoria ? Promise.resolve([]) : json('/prestadores')));
  const accion = useAccion();
  const [filtro, setFiltro] = useState('');
  const [seleccion, setSeleccion] = useState(null);
  const [alta, setAlta] = useState(false);
  const [rolAlta, setRolAlta] = useState('INSPECTOR');
  const [mostrarAudit, setMostrarAudit] = useState(false);
  const listaRoles = Object.entries(roles);

  function crear(e) {
    const datos = Object.fromEntries(DatosFormulario(e));
    if (!datos.prestador_id) delete datos.prestador_id;
    accion.ejecutar(async () => {
      await json('/usuarios', 'POST', datos);
      setAlta(false);
      await consulta.cargar();
    }, 'Cuenta creada.');
  }

  function actualizar(e) {
    const d = DatosFormulario(e);
    accion.ejecutar(async () => {
      await json('/usuarios/' + seleccion.id, 'PATCH', {
        rol: d.get('rol'),
        activo: d.get('activo') === 'true',
      });
      setSeleccion(null);
      await consulta.cargar();
    }, 'Cuenta actualizada.');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">Seguridad Institucional · D.S. N° 029-2021-PCM</p>
          <h1>{auditoria ? 'Bitácora de Auditoría Inmutable' : 'Gestión de Identidades, Roles y Auditoría'}</h1>
          <p style={{ color: 'var(--on-surface-variant)' }}>
            Control de accesos basados en roles (RBAC) y registro inmutable de eventos.
          </p>
        </div>
        <div className="acciones">
          {auditoria ? (
            <button
              type="button"
              onClick={() => {
                setMostrarAudit(true);
                consulta.cargar();
              }}
            >
              Consultar bitácora
            </button>
          ) : (
            <>
              <button type="button" className="secundario" onClick={consulta.cargar}>
                Listar usuarios
              </button>
              <button
                type="button"
                onClick={() => {
                  setAlta(!alta);
                  setSeleccion(null);
                }}
              >
                + Crear usuario
              </button>
            </>
          )}
        </div>
      </div>

      <Feedback accion={accion} />

      {!auditoria && (
        <div className="metricas">
          <article>
            <strong>{consulta.datos?.length ?? '—'}</strong>
            Cuentas registradas
          </article>
          <article>
            <strong>{consulta.datos?.filter(u => u.activo).length ?? '—'}</strong>
            Cuentas activas
          </article>
          <article>
            <strong>{listaRoles.length}</strong>
            Roles institucionales (RBAC)
          </article>
          <article>
            <strong>SHA-256</strong>
            Auditoría inmutable activa
          </article>
        </div>
      )}

      {(alta || seleccion) && !auditoria && (
        <section className="panel">
          <h2>{alta ? 'Registrar funcionario o cuenta' : 'Modificar cuenta'}</h2>
          {alta ? (
            <form onSubmit={crear}>
              <div className="dividir">
                <label>
                  Nombre
                  <input name="nombre" required />
                </label>
                <label>
                  Correo
                  <input name="email" type="email" required />
                </label>
              </div>
              <label>
                Contraseña
                <input name="clave" type="password" minLength={12} required />
              </label>
              <label>
                Rol
                <select name="rol" value={rolAlta} onChange={e => setRolAlta(e.target.value)}>
                  {listaRoles.map(([id, nombre]) => (
                    <option value={id} key={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
              {rolAlta === 'PRESTADOR' && (
                <>
                  <label>
                    Establecimiento
                    <select name="prestador_id" required>
                      <option value="">Selecciona un establecimiento</option>
                      {padron.datos?.map(p => (
                        <option value={p.id} key={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  {padron.error && <p role="alert">{padron.error}</p>}
                </>
              )}
              <button disabled={accion.cargando}>Guardar usuario</button>
            </form>
          ) : (
            <form key={seleccion.id} onSubmit={actualizar}>
              <p>
                <strong>{seleccion.nombre}</strong> · {seleccion.email}
              </p>
              <label>
                Rol
                <select name="rol" defaultValue={seleccion.rol}>
                  {listaRoles
                    .filter(([id]) => id !== 'PRESTADOR' || seleccion.prestador_id)
                    .map(([id, nombre]) => (
                      <option value={id} key={id}>
                        {nombre}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Estado
                <select name="activo" defaultValue={String(seleccion.activo)}>
                  <option value="true">Activo</option>
                  <option value="false">Inactivo</option>
                </select>
              </label>
              <button disabled={accion.cargando}>Guardar cambios</button>
            </form>
          )}
        </section>
      )}

      <section className="panel" aria-label={auditoria ? 'Resultado' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="cabecera-vista">
          <h2>{auditoria ? 'Bitácora de eventos (Solo lectura)' : 'Cuentas institucionales'}</h2>
          <button type="button" className="secundario" onClick={() => ir(auditoria ? 'usuarios' : 'auditoria')}>
            {auditoria ? 'Ver usuarios' : 'Ver bitácora'}
          </button>
        </div>
        <label>
          {auditoria ? 'Filtrar eventos' : 'Buscar usuario'}
          <input
            type="search"
            value={filtro}
            onChange={e => setFiltro(e.target.value)}
            placeholder={auditoria ? 'Acción, recurso o actor' : 'Nombre, correo o rol'}
          />
        </label>
        {(!auditoria || mostrarAudit || consulta.datos) && (
          <Consulta estado={consulta}>
            {registros => {
              const filas = registros.filter(r =>
                (auditoria ? [r.accion, r.recurso, r.actor] : [r.nombre, r.email, r.rol]).some(s =>
                  String(s ?? '').toLowerCase().includes(filtro.trim().toLowerCase()),
                ),
              );
              return filas.length ? (
                <Tabla
                  filas={filas}
                  columnas={
                    auditoria
                      ? [
                          ['Acción', 'accion'],
                          ['Recurso', 'recurso'],
                          ['Actor', 'actor'],
                          ['Fecha', r => fecha(r.fecha)],
                        ]
                      : [
                          ['Nombre', 'nombre'],
                          ['Correo', 'email'],
                          ['Rol', r => roles[r.rol] ?? r.rol],
                          ['Estado', r => sello(r.activo ? 'Activo' : 'Inactivo', r.activo ? '' : 'sello-alerta')],
                          [
                            'Acción',
                            r => (
                              <button
                                type="button"
                                className="secundario"
                                aria-label={'Editar a ' + r.nombre}
                                onClick={() => {
                                  setSeleccion(r);
                                  setAlta(false);
                                }}
                              >
                                Editar
                              </button>
                            ),
                          ],
                        ]
                  }
                />
              ) : (
                <p>Sin coincidencias.</p>
              );
            }}
          </Consulta>
        )}
      </section>

      {!auditoria && (
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <span className="ceja">Segregación de funciones</span>
            <h2>Matriz Institucional de Control de Acceso (RBAC)</h2>
          </div>
          <div className="roles-grid">
            {[
              ['Inspector en Terreno', 'Rutas geolocalizadas, actas de 4 pasos y carga SHA-256 sin facultad de anulación.'],
              ['Coordinador de Fiscalización', 'Programación de operativos, rutas, evaluación de subsanaciones y emisión QR.'],
              ['Administrador TI y Seguridad', 'Alta y gestión de cuentas RBAC y lectura de bitácora inmutable.'],
              ['Prestador Turístico', 'Consulta de expediente propio, actas emitidas y envío de descargos con evidencias.'],
            ].map(([titulo, desc]) => (
              <article key={titulo} className="tarjeta">
                <h3>{titulo}</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)', marginTop: '0.35rem' }}>{desc}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
