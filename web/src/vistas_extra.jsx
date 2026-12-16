import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { MapaGis } from './MapaGis.jsx';
import { nombreActaPdf } from './vistas.jsx';

const centroHuamanga = [-74.2257, -13.1605];
const vacioLocal = () => ({
  ruc: '',
  razon: '',
  nombre: '',
  correo: '',
  categoria: '',
  direccion: '',
  distrito: 'Ayacucho',
  latitud: '',
  longitud: '',
});

const fecha = valor =>
  valor
    ? new Intl.DateTimeFormat('es-PE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Lima',
      }).format(new Date(valor))
    : 'Sin fecha';

const selloEstado = (estado, clase = '') => (
  <span className={`sello ${clase}`}>{estado}</span>
);

export function ExpedientesSanciones({
  json,
  descargar,
  tabInicial = 'expedientes',
}) {
  const [tab, setTab] = useState(tabInicial);
  const [actas, setActas] = useState([]);
  const [descargos, setDescargos] = useState([]);
  const [seleccion, setSeleccion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      const [listaActas, listaDescargos] = await Promise.all([
        json('/inspecciones'),
        json('/subsanaciones'),
      ]);
      setActas(listaActas ?? []);
      setDescargos(listaDescargos ?? []);
      if (!seleccion && listaActas?.length) {
        setSeleccion(listaActas[0]);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    setTab(tabInicial);
  }, [tabInicial]);

  async function ejecutar(fn, textoOk) {
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      await fn();
      setMensaje(textoOk);
      await cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  const emitidas = actas.filter(a => a.estado === 'EMITIDA').length;
  const conPlazo = actas.filter(a => a.plazo).length;
  const pendientesEval = descargos.filter(d => !d.decision).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">
            Subdirección de Instrucción y Sanciones · Ley N° 27444
          </p>
          <h1>Expedientes y Sanciones Administrativas</h1>
        </div>
        <div className="acciones">
          <button type="button" className="secundario" onClick={cargar}>
            <span className="icono-ms" aria-hidden="true">sync</span>
            Actualizar expedientes
          </button>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {mensaje && <p className="bien" role="status">{mensaje}</p>}

      <div className="metricas">
        <article>
          <strong>{actas.length}</strong>
          Actas / Expedientes registrados
        </article>
        <article>
          <strong>{emitidas}</strong>
          Actas emitidas
        </article>
        <article>
          <strong>{conPlazo}</strong>
          Con plazo de subsanación
        </article>
        <article>
          <strong>{pendientesEval}</strong>
          Descargos por evaluar
        </article>
      </div>

      <div className="segmento" style={{ maxWidth: '420px' }}>
        <button
          type="button"
          className={tab === 'expedientes' ? 'activo' : ''}
          aria-pressed={tab === 'expedientes'}
          onClick={() => setTab('expedientes')}
        >
          Expedientes e Inspecciones ({actas.length})
        </button>
        <button
          type="button"
          className={tab === 'subsanaciones' ? 'activo' : ''}
          aria-pressed={tab === 'subsanaciones'}
          onClick={() => setTab('subsanaciones')}
        >
          Subsanaciones ({descargos.length})
        </button>
      </div>

      {tab === 'expedientes' ? (
        <div className="panel-12">
          <section className="panel">
            <h2>Registro de Expedientes Instructivos</h2>
            {cargando && !actas.length ? (
              <p role="status">Cargando expedientes…</p>
            ) : !actas.length ? (
              <p>Sin inspecciones ni expedientes registrados.</p>
            ) : (
              <div className="tabla">
                <table>
                  <thead>
                    <tr>
                      <th>Operación</th>
                      <th>Observación</th>
                      <th>Fecha</th>
                      <th>Plazo</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actas.map(a => (
                      <tr
                        key={a.id}
                        className={seleccion?.id === a.id ? 'seleccionado' : ''}
                      >
                        <td><code>{String(a.operacion).slice(0, 8)}…</code></td>
                        <td>{a.formulario?.observacion ?? 'Sin observación'}</td>
                        <td>{fecha(a.fecha)}</td>
                        <td>{a.plazo ? fecha(a.plazo) : 'Sin plazo'}</td>
                        <td>
                          {selloEstado(
                            a.estado,
                            a.estado === 'ANULADA'
                              ? 'sello-alerta'
                              : a.estado === 'EMITIDA'
                                ? ''
                                : 'sello-bronce',
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="secundario"
                            onClick={() => setSeleccion(a)}
                          >
                            Seleccionar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <aside className="tarjeta" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {seleccion ? (
              <>
                <div className="cabecera-vista">
                  <div>
                    <span className="ceja">Expediente Seleccionado</span>
                    <h3>{seleccion.operacion}</h3>
                  </div>
                  {selloEstado(seleccion.estado)}
                </div>

                <ul className="cronologia">
                  <li>
                    <strong>Registro de inspección</strong>
                    <div>{fecha(seleccion.fecha)}</div>
                  </li>
                  <li>
                    <strong>Observación en acta</strong>
                    <div>{seleccion.formulario?.observacion ?? 'Sin detalles'}</div>
                  </li>
                  <li>
                    <strong>Plazo administrativo</strong>
                    <div>{seleccion.plazo ? fecha(seleccion.plazo) : 'No fijado'}</div>
                  </li>
                </ul>

                {seleccion.estado === 'EMITIDA' && (
                  <button
                    type="button"
                    className="secundario"
                    disabled={ocupado}
                    onClick={() =>
                      ejecutar(
                        () => descargar(
                          '/inspecciones/' + seleccion.operacion + '/acta',
                          nombreActaPdf(seleccion.prestador_nombre, seleccion.fecha, seleccion.operacion),
                        ),
                        'Acta descargada.',
                      )
                    }
                  >
                    <span className="icono-ms" aria-hidden="true">download</span>
                    Descargar acta PDF
                  </button>
                )}

                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const plazoIso = new Date(new FormData(e.currentTarget).get('plazo')).toISOString();
                    ejecutar(
                      () => json('/inspecciones/' + seleccion.operacion + '/plazo', 'POST', { plazo: plazoIso }),
                      'Plazo administrativo fijado.',
                    );
                  }}
                >
                  <label>
                    Fijar plazo de subsanación
                    <input name="plazo" type="datetime-local" required />
                  </label>
                  <button disabled={ocupado}>Fijar plazo</button>
                </form>

                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const motivo = new FormData(e.currentTarget).get('motivo');
                    ejecutar(
                      () => json('/inspecciones/' + seleccion.operacion + '/anular', 'POST', { motivo }),
                      'Acta anulada en expediente.',
                    );
                  }}
                >
                  <label>
                    Motivo de anulación
                    <input name="motivo" required placeholder="Sustento técnico o legal" />
                  </label>
                  <button className="boton-peligro" disabled={ocupado}>Anular acta</button>
                </form>
              </>
            ) : (
              <p>Selecciona un expediente de la tabla para ver sus hitos y acciones.</p>
            )}
          </aside>
        </div>
      ) : (
        <div className="panel-12">
          <section className="panel">
            <h2>Descargos y Subsanaciones Presentadas</h2>
            {!descargos.length ? (
              <p>No hay descargos registrados.</p>
            ) : (
              <ul className="lista-visitas">
                {descargos.map(d => (
                  <li key={d.id}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {selloEstado(
                          d.decision ?? 'En revisión',
                          d.decision === 'RECHAZADO' ? 'sello-alerta' : d.decision ? '' : 'sello-bronce',
                        )}
                        {d.tardio && selloEstado('Fuera de plazo', 'sello-alerta')}
                        <code>{d.id}</code>
                      </div>
                      <p style={{ marginTop: '0.45rem' }}>{d.texto}</p>
                      {d.motivo && <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Resolución: {d.motivo}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <h2>Evaluar Descargo</h2>
            <form
              onSubmit={e => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                ejecutar(
                  () =>
                    json('/subsanaciones/' + fd.get('id') + '/evaluar', 'POST', {
                      decision: fd.get('decision'),
                      motivo: fd.get('motivo'),
                    }),
                  'Evaluación registrada.',
                );
              }}
            >
              <label>
                ID de descargo
                <input name="id" required defaultValue={descargos[0]?.id ?? ''} />
              </label>
              <label>
                Decisión administrativa
                <select name="decision" required>
                  <option value="SUBSANADO">SUBSANADO</option>
                  <option value="RECHAZADO">RECHAZADO</option>
                </select>
              </label>
              <label>
                Motivo o sustento
                <textarea name="motivo" required placeholder="Evaluación técnica de las evidencias presentadas" />
              </label>
              <button disabled={ocupado}>Evaluar descargo</button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export function CredencialesQR({ json, portal, localCampos, rol = 'COORDINADOR', gis = { url: '', apiKey: '', atribucion: '' } }) {
  const esCoordinador = rol === 'COORDINADOR';
  const [prestadores, setPrestadores] = useState([]);
  const [seleccion, setSeleccion] = useState(null);
  const [detalleLocal, setDetalleLocal] = useState(null);
  const [revision, setRevision] = useState(0);
  const [riesgo, setRiesgo] = useState(null);
  const solicitudGeo = useRef(0);
  const [qrUrl, setQrUrl] = useState('');
  const [avisos, setAvisos] = useState(null);
  const [filtro, setFiltro] = useState('');
  const [panelCrud, setPanelCrud] = useState('ninguno');
  const [editandoId, setEditandoId] = useState(null);
  const [formLocal, setFormLocal] = useState(vacioLocal);
  const [pinManual, setPinManual] = useState(false);
  const [buscandoGeo, setBuscandoGeo] = useState(false);
  const [ubicacionInfo, setUbicacionInfo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function cargar(preferido) {
    setError('');
    try {
      const lista = await json('/prestadores');
      setPrestadores(lista ?? []);
      setSeleccion(actual => {
        const objetivo = preferido ?? actual;
        return lista?.find(p => p.id === objetivo?.id) ?? objetivo ?? lista?.[0] ?? null;
      });
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    if (!seleccion?.id) {
      setQrUrl('');
      setDetalleLocal(null);
      return;
    }
    let activo = true;
    setDetalleLocal(null);
    setQrUrl('');
    QRCode.toDataURL(`${portal}/qr/${seleccion.id}`, { width: 180, margin: 1 })
      .then(url => { if (activo) setQrUrl(url); })
      .catch(() => { if (activo) setQrUrl(''); });
    json(`/prestadores/${seleccion.id}`)
      .then(d => {
        if (activo && d && typeof d === 'object') setDetalleLocal(d);
      })
      .catch(() => {
        if (activo) setDetalleLocal(null);
      });
    return () => {
      activo = false;
    };
  }, [seleccion?.id, seleccion?.formal, revision, portal]);

  useEffect(() => {
    setRiesgo(null);
  }, [seleccion?.id, revision]);

  function cancelarUbicacion() {
    solicitudGeo.current++;
    setBuscandoGeo(false);
    setUbicacionInfo('');
  }

  async function ubicarDireccion(manual = true, dir = formLocal.direccion, dist = formLocal.distrito) {
    const direccion = String(dir ?? '').trim();
    if (!direccion) return;
    const solicitud = ++solicitudGeo.current;
    if (manual) setUbicacionInfo('');
    setBuscandoGeo(true);
    try {
      const qs = new URLSearchParams({ direccion, distrito: String(dist ?? '').trim() });
      const res = await json('/prestadores/geocodificar?' + qs.toString());
      if (solicitud !== solicitudGeo.current) return;
      if (res?.latitud !== undefined && res?.longitud !== undefined) {
        setFormLocal(prev => ({
          ...prev,
          latitud: String(res.latitud),
          longitud: String(res.longitud),
        }));
        setPinManual(false);
        setUbicacionInfo(`Ubicado en mapa: ${res.etiqueta ?? `${res.latitud}, ${res.longitud}`}`);
      }
    } catch (e) {
      if (solicitud === solicitudGeo.current) setUbicacionInfo(e.message + ' Puedes fijar el punto en el mapa.');
    } finally {
      if (solicitud === solicitudGeo.current) setBuscandoGeo(false);
    }
  }

  async function ejecutar(fn, texto, actualiza = 'consulta') {
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      const res = await fn();
      setMensaje(texto);
      if (actualiza === 'prestador') await cargar(res);
      if (actualiza !== 'consulta') setRevision(v => v + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  const filtrados = prestadores.filter(p =>
    [p.nombre, p.ruc, p.distrito, p.categoria].some(v =>
      String(v ?? '').toLowerCase().includes(filtro.toLowerCase()),
    ),
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">Registro Oficial de Distintivos QR · Acreditación Pública</p>
          <h1>Emisión de Credenciales y Códigos QR</h1>
        </div>
        <div className="acciones">
          {esCoordinador && (
            <>
              <button
                type="button"
                className="secundario"
                onClick={() => ejecutar(async () => setAvisos(await json('/prestadores/avisos')), 'Avisos de vencimiento consultados.')}
              >
                <span className="icono-ms" aria-hidden="true">notifications_active</span>
                Avisos de vencimiento
              </button>
              <button
                type="button"
                onClick={() => {
                  if (panelCrud === 'crear') {
                    cancelarUbicacion();
                    setPanelCrud('ninguno');
                    setEditandoId(null);
                  } else {
                    setEditandoId(null);
                    setFormLocal(vacioLocal());
                    setPinManual(false);
                    setUbicacionInfo('');
                    setPanelCrud('crear');
                  }
                }}
              >
                <span className="icono-ms" aria-hidden="true">add_card</span>
                {panelCrud === 'crear' ? 'Cerrar alta' : 'Registrar establecimiento'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {mensaje && <p className="bien" role="status">{mensaje}</p>}

      {panelCrud === 'crear' && (
        <section className="panel">
          <h2>{editandoId ? 'Actualizar establecimiento y ubicación' : 'Registrar nuevo establecimiento en padrón'}</h2>
          <form
            className="rejilla"
            onSubmit={e => {
              e.preventDefault();
              const payload = {};
              for (const c of localCampos) {
                const raw = String(formLocal[c.id] ?? '').trim();
                if (!raw) continue;
                payload[c.id] = c.tipo === 'number' ? Number(raw) : raw;
              }
              ejecutar(async () => {
                const ruta = editandoId ? `/prestadores/${editandoId}` : '/prestadores';
                const metodo = editandoId ? 'PATCH' : 'POST';
                const r = await json(ruta, metodo, payload);
                setPanelCrud('ninguno');
                setEditandoId(null);
                setDetalleLocal(r);
                return r;
              }, editandoId ? 'Establecimiento y ubicación actualizados.' : 'Prestador registrado.', 'prestador');
            }}
          >
            {localCampos.map(c => (
              <label key={c.id}>
                {c.etiqueta}
                <input
                  name={c.id}
                  type={c.tipo}
                  step={c.tipo === 'number' ? 'any' : undefined}
                  required={!c.opcional}
                  value={formLocal[c.id] ?? ''}
                  onChange={e => {
                    const valor = e.target.value;
                    if (['direccion', 'distrito', 'latitud', 'longitud'].includes(c.id)) cancelarUbicacion();
                    if ((c.id === 'direccion' || c.id === 'distrito') && !pinManual) {
                      setFormLocal(prev => ({ ...prev, latitud: '', longitud: '' }));
                    }
                    if (c.id === 'latitud' || c.id === 'longitud') setPinManual(true);
                    setFormLocal(prev => ({ ...prev, [c.id]: valor }));
                  }}
                  onBlur={() => {
                    if ((c.id === 'direccion' || c.id === 'distrito') && !pinManual && String(formLocal.direccion ?? '').trim().length >= 5) {
                      ubicarDireccion(false);
                    }
                  }}
                />
              </label>
            ))}

            {(() => {
              const latNum = Number(formLocal.latitud);
              const lonNum = Number(formLocal.longitud);
              const tieneCoords = String(formLocal.latitud ?? '').trim() !== '' && String(formLocal.longitud ?? '').trim() !== '' && Number.isFinite(latNum) && Number.isFinite(lonNum);
              return (
                <div className="gis-panel-ubicacion">
                  <div className="cabecera-vista">
                    <strong>Ubicación en el mapa</strong>
                    <button
                      type="button"
                      className="secundario"
                      disabled={buscandoGeo || !String(formLocal.direccion ?? '').trim()}
                      onClick={() => ubicarDireccion(true)}
                    >
                      <span className="icono-ms" aria-hidden="true">location_searching</span>
                      {buscandoGeo ? 'Buscando dirección…' : 'Ubicar dirección en el mapa'}
                    </button>
                  </div>
                  <MapaGis
                    gis={gis}
                    modo="selector"
                    puntos={tieneCoords ? [[lonNum, latNum]] : [centroHuamanga]}
                    etiquetas={[tieneCoords ? (formLocal.nombre || formLocal.direccion || 'Ubicación seleccionada') : 'Centro de Huamanga']}
                    ancho={560}
                    alto={240}
                    ariaLabel="Selector de ubicación del establecimiento"
                    onSeleccionar={({ latitud, longitud }) => {
                      cancelarUbicacion();
                      setPinManual(true);
                      setFormLocal(prev => ({ ...prev, latitud: String(latitud), longitud: String(longitud) }));
                      setUbicacionInfo(`Pin ajustado en el mapa: ${latitud}, ${longitud}`);
                    }}
                  />
                  <p className="gis-ayuda">
                    Haz clic en el mapa para fijar o ajustar el pin, o deja latitud y longitud vacías para ubicar automáticamente la dirección al guardar.
                  </p>
                  {ubicacionInfo && <p className="gis-aviso" role="status">{ubicacionInfo}</p>}
                </div>
              );
            })()}

            <div style={{ gridColumn: '1 / -1' }}>
              <button disabled={ocupado || buscandoGeo}>{editandoId ? 'Guardar cambios' : 'Guardar establecimiento'}</button>
            </div>
          </form>
        </section>
      )}

      {avisos && (
        <section className="panel">
          <h3>Avisos de documentos próximos a vencer ({avisos.length})</h3>
          {avisos.length === 0 ? (
            <p>No hay documentos próximos a vencer.</p>
          ) : (
            <ul className="lista-visitas">
              {avisos.map((a, i) => (
                <li key={i}>
                  <strong>{a.nombre ?? a.prestador_id}</strong>
                  <span>{a.tipo} · Vence: {fecha(a.vence)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="panel-12">
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="cabecera-vista">
            <h2>Padrón de Distintivos Emitidos</h2>
            <span className="sello">{prestadores.filter(p => p.formal).length} vigentes</span>
          </div>
          <input
            type="search"
            value={filtro}
            onChange={e => setFiltro(e.target.value)}
            placeholder="Filtrar por nombre, RUC, distrito o categoría"
            aria-label="Filtrar padrón"
          />
          <div className="tabla">
            <table>
              <thead>
                <tr>
                  <th>Establecimiento</th>
                  <th>Categoría</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(p => (
                  <tr key={p.id} className={seleccion?.id === p.id ? 'seleccionado' : ''}>
                    <td>
                      <strong>{p.nombre}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        RUC {p.ruc} · {p.distrito}
                      </div>
                    </td>
                    <td>{p.categoria}</td>
                    <td>{selloEstado(p.formal ? 'Vigente' : 'Sin formalidad', p.formal ? '' : 'sello-neutro')}</td>
                    <td>
                      <button type="button" className="secundario" disabled={ocupado} onClick={() => {
                        cancelarUbicacion();
                        setPanelCrud('ninguno');
                        setMensaje('');
                        setError('');
                        setSeleccion(p);
                      }}>
                        Ver placa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {seleccion ? (
            <>
              <div className="placa-qr">
                <span className="sello sello-bronce">DIRCETUR Ayacucho · Oficial</span>
                <h3 style={{ color: '#fff', fontSize: '1.15rem' }}>{seleccion.nombre}</h3>
                <p style={{ color: 'var(--on-primary-container)', fontSize: '0.84rem' }}>
                  RUC: {seleccion.ruc} · {seleccion.categoria}
                </p>
                {qrUrl && (
                  <div className="placa-qr-marco">
                    <img src={qrUrl} width="160" height="160" alt={`Código QR de ${seleccion.nombre}`} />
                  </div>
                )}
                <p style={{ color: 'var(--secondary-container)', fontSize: '0.8rem' }}>
                  {seleccion.formal ? 'Escanea para verificar vigencia en tiempo real' : 'Formalidad pendiente o revocada'}
                </p>
                {esCoordinador && (
                  <div className="acciones" style={{ justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="boton-dorado"
                      disabled={ocupado}
                      onClick={() =>
                        ejecutar(
                          () => json(`/prestadores/${seleccion.id}/formalidad`, 'POST', { formal: true }),
                          'Formalidad publicada y placa QR habilitada.',
                          'prestador',
                        )
                      }
                    >
                      <span className="icono-ms" aria-hidden="true">verified</span>
                      Publicar QR
                    </button>
                    <button
                      type="button"
                      className="boton-peligro"
                      disabled={ocupado}
                      onClick={() =>
                        ejecutar(
                          () => json(`/prestadores/${seleccion.id}/formalidad`, 'POST', { formal: false }),
                          'Formalidad revocada.',
                          'prestador',
                        )
                      }
                    >
                      <span className="icono-ms" aria-hidden="true">block</span>
                      Revocar QR
                    </button>
                  </div>
                )}
                {seleccion.formal && (
                  <a href={`${portal}/qr/${seleccion.id}`} style={{ color: '#BCECE4', fontSize: '0.82rem' }}>
                    Abrir ficha pública ciudadana →
                  </a>
                )}
              </div>

                {esCoordinador && (
                  <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div className="cabecera-vista">
                      <h3>Ubicación registrada</h3>
                      <button
                        type="button"
                        className="secundario"
                        onClick={() => {
                          cancelarUbicacion();
                          const base = detalleLocal ?? seleccion;
                          setEditandoId(seleccion.id);
                          setFormLocal({
                            ruc: base.ruc ?? '',
                            razon: base.razon ?? '',
                            nombre: base.nombre ?? '',
                            correo: base.correo ?? '',
                            categoria: base.categoria ?? '',
                            direccion: base.direccion ?? '',
                            distrito: base.distrito ?? 'Ayacucho',
                            latitud: base.latitud !== undefined && base.latitud !== null ? String(base.latitud) : '',
                            longitud: base.longitud !== undefined && base.longitud !== null ? String(base.longitud) : '',
                          });
                          setPinManual(true);
                          setUbicacionInfo('');
                          setPanelCrud('crear');
                        }}
                      >
                        Editar datos y ubicación
                      </button>
                    </div>
                    {detalleLocal?.latitud !== undefined && detalleLocal?.longitud !== undefined && (
                      <>
                        <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                          {detalleLocal.direccion} · {detalleLocal.distrito} ({Number(detalleLocal.latitud).toFixed(5)}, {Number(detalleLocal.longitud).toFixed(5)})
                        </p>
                        <MapaGis
                          gis={gis}
                          modo="selector"
                          puntos={[[Number(detalleLocal.longitud), Number(detalleLocal.latitud)]]}
                          etiquetas={[seleccion.nombre]}
                          ancho={420}
                          alto={210}
                          ariaLabel={`Ubicación registrada de ${seleccion.nombre}`}
                        />
                      </>
                    )}
                  </section>
                )}

              {esCoordinador && (
                <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h3>Documentos, Riesgo y Antecedentes</h3>
                {!!detalleLocal?.documentos?.length && (
                  <ul aria-label="Documentos registrados">
                    {detalleLocal.documentos.map(doc => (
                      <li key={doc.id}>{doc.tipo} · {doc.numero} · Vence el {doc.vence} · {doc.estado}</li>
                    ))}
                  </ul>
                )}
                <div className="acciones">
                  <button type="button" className="secundario" onClick={() => setPanelCrud(panelCrud === 'doc' ? 'ninguno' : 'doc')}>
                    Registrar documento
                  </button>
                  <button type="button" className="secundario" disabled={ocupado || !detalleLocal}
                    onClick={() => setPanelCrud(panelCrud === 'antecedentes' ? 'ninguno' : 'antecedentes')}>
                    Editar antecedentes
                  </button>
                  <button type="button" className="secundario" disabled={ocupado}
                    onClick={() => ejecutar(async () => {
                      setRiesgo(null);
                      setRiesgo(await json(`/prestadores/${seleccion.id}/riesgo`));
                    }, '')}>
                    Evaluar riesgo
                  </button>
                </div>
                {riesgo && (
                  <p role="status">
                    <strong>Riesgo {riesgo.nivel}</strong>.{' '}
                    {riesgo.nivel === 'PENDIENTE'
                      ? riesgo.politica
                        ? 'Faltan datos para aplicar la política ' + riesgo.politica + '. Revisa los antecedentes.'
                        : 'No hay una política de riesgo configurada. Se requiere revisión de coordinación.'
                      : `Puntaje ${riesgo.puntaje} · Política ${riesgo.politica} · ${riesgo.autoridad}`}
                  </p>
                )}
                {panelCrud === 'antecedentes' && detalleLocal && (
                  <form key={seleccion.id} onSubmit={e => {
                    e.preventDefault();
                    const datos = Object.fromEntries(Array.from(new FormData(e.currentTarget), ([k,v]) => [k, Number(v)]));
                    ejecutar(async () => {
                      await json(`/prestadores/${seleccion.id}/antecedentes`, 'PATCH', datos);
                      setPanelCrud('ninguno');
                    }, 'Antecedentes guardados.', 'detalle');
                  }}>
                    {['clausuras', 'infracciones', 'denuncias', 'aforo'].map(campo => (
                      <label key={campo}>
                        {campo[0].toUpperCase() + campo.slice(1)}
                        <input type="number" name={campo} min="0" step="1" required defaultValue={detalleLocal.antecedentes?.[campo] ?? ''} />
                      </label>
                    ))}
                    <button disabled={ocupado}>Guardar antecedentes</button>
                  </form>
                )}
                {panelCrud === 'doc' && (
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      const d = Object.fromEntries(new FormData(e.currentTarget));
                      const formulario = e.currentTarget;
                      ejecutar(async () => {
                        await json(`/prestadores/${seleccion.id}/documentos`, 'POST', d);
                        formulario.reset();
                      }, 'Documento registrado.', 'detalle');
                    }}
                  >
                    <p>Aquí se registran los datos del documento sin adjuntar un archivo.</p>
                    <label>
                      Tipo de documento
                      <select name="tipo" required>
                        <option value="LICENCIA">LICENCIA</option>
                        <option value="ITSE">ITSE</option>
                        <option value="REGISTRO">REGISTRO</option>
                      </select>
                    </label>
                    <label>Número<input name="numero" required /></label>
                    <label>Vencimiento<input name="vence" type="date" required /></label>
                    <button disabled={ocupado}>Guardar documento</button>
                  </form>
                )}
              </section>
              )}
            </>
          ) : (
            <section className="panel"><p>Selecciona un prestador para emitir o consultar su placa QR.</p></section>
          )}
        </aside>
      </div>
    </div>
  );
}

export function HistorialActas({ json, descargar }) {
  const [actas, setActas] = useState([]);
  const [filtro, setFiltro] = useState('TODAS');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    json('/inspecciones')
      .then(datos => setActas(datos ?? []))
      .catch(e => setError(e.message))
      .finally(() => setCargando(false));
  }, []);

  const filtradas = actas.filter(a => {
    if (filtro === 'TODAS') return true;
    return a.estado === filtro;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="cabecera-vista">
        <div>
          <p className="ceja">Jornada de Fiscalización</p>
          <h1>Actas Firmadas Digitalmente</h1>
        </div>
        <span className="sello">{actas.length} registradas</span>
      </div>

      <div className="acciones">
        {[
          ['TODAS', `Todas (${actas.length})`],
          ['EMITIDA', `Emitidas (${actas.filter(a => a.estado === 'EMITIDA').length})`],
          ['BORRADOR', `Borradores (${actas.filter(a => a.estado === 'BORRADOR').length})`],
          ['ANULADA', `Anuladas (${actas.filter(a => a.estado === 'ANULADA').length})`],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={filtro === k ? '' : 'secundario'}
            onClick={() => setFiltro(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {cargando ? (
        <p role="status">Cargando actas…</p>
      ) : !filtradas.length ? (
        <section className="panel"><p>No hay actas en esta categoría.</p></section>
      ) : (
        <ul className="lista-visitas">
          {filtradas.map(a => (
            <li key={a.id}>
              <div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong>{a.prestador_nombre ? `${a.prestador_nombre} · ` : ''}{a.formulario?.motivo ?? a.formulario?.observacion ?? 'Acta de inspección'}</strong>
                  {selloEstado(a.estado, a.estado === 'ANULADA' ? 'sello-alerta' : a.estado === 'EMITIDA' ? '' : 'sello-bronce')}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {a.operativo_nombre ? `Operativo / Ruta: ${a.operativo_nombre} · versión ${a.version ?? 1} · ` : ''}
                  {a.prestador_direccion ? `${a.prestador_direccion}${a.prestador_distrito ? ' · ' + a.prestador_distrito : ''} · ` : ''}
                  Operación: <code>{a.operacion}</code> · {fecha(a.fecha)}
                </div>
              </div>
              {a.estado === 'EMITIDA' && (
                <button
                  type="button"
                  className="secundario"
                  onClick={() => descargar(`/inspecciones/${a.operacion}/acta`, nombreActaPdf(a.prestador_nombre, a.fecha, a.operacion))}
                >
                  <span className="icono-ms" aria-hidden="true">picture_as_pdf</span>
                  Ver Acta PDF
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SoportePoltur() {
  const [solicitado, setSolicitado] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="destacado">
        <span className="ceja" style={{ color: 'var(--primary-fixed)' }}>Coordinación Interinstitucional</span>
        <h1 style={{ color: '#fff' }}>Asistencia Policial en Operativo</h1>
        <p style={{ marginTop: '0.35rem' }}>
          Comparte tu ubicación operativa con la Comisaría de Turismo (POLTUR) ante negativa de acceso o presunto hospedaje clandestino.
        </p>
        <div style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="boton-dorado"
            onClick={() => setSolicitado(true)}
          >
            <span className="icono-ms" aria-hidden="true">emergency_share</span>
            Solicitar Apoyo POLTUR Inmediato
          </button>
        </div>
        {solicitado && (
          <p className="bien" role="status" style={{ marginTop: '0.75rem' }}>
            Protocolo de enlace activado. Comunícate directamente con Central POLTUR Ayacucho: (066) 31-2480.
          </p>
        )}
      </div>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2>Canales Directos Verificados</h2>
        <ul className="lista-visitas">
          <li>
            <div>
              <strong>Comisaría de Turismo Ayacucho (POLTUR)</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Jr. 28 de Julio N° 410 · Guardia 24h</p>
            </div>
            <a className="boton" href="tel:066312480">
              <span className="icono-ms" aria-hidden="true">call</span>
              (066) 31-2480
            </a>
          </li>
          <li>
            <div>
              <strong>Central DIRCETUR Ayacucho</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>Operativos conjuntos y coordinación de campo</p>
            </div>
            <a className="boton secundario" href="tel:066312548">
              <span className="icono-ms" aria-hidden="true">call</span>
              (066) 31-2548
            </a>
          </li>
        </ul>
      </section>

      <section className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <h2>Protocolo ante Obstrucción</h2>
        <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.45rem' }}>
          <li>Mantener registro fotográfico desde la vía pública sin ingresar sin autorización.</li>
          <li>Levantar Acta de Constatación de Impedimento conforme a la Ley N° 29408.</li>
          <li>Notificar a la Subdirección de Fiscalización para inicio de procedimiento administrativo sancionador (PAS).</li>
        </ol>
      </section>
    </div>
  );
}
