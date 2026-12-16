import React, { useEffect, useRef, useState } from 'react';
import './estilos.css';
import { MapaGis } from './MapaGis.jsx';
import { Administracion, Coordinacion, Expediente, InspeccionGuiada, MisRutas } from './vistas.jsx';
import { CredencialesQR, ExpedientesSanciones, HistorialActas, SoportePoltur } from './vistas_extra.jsx';

const basePorDefecto = 'http://localhost:3400/api/v1';
const portalPorDefecto = 'http://localhost:3200';
const campo = (id, etiqueta, tipo = 'text', extra = {}) => ({ id, etiqueta, tipo, ...extra });
const selector = (id, etiqueta, opciones) => campo(id, etiqueta, 'select', { opciones });
const localCampos = [
  campo('ruc', 'RUC'),
  campo('razon', 'Razón social'),
  campo('nombre', 'Nombre comercial'),
  campo('correo', 'Correo', 'email'),
  campo('categoria', 'Categoría'),
  campo('direccion', 'Dirección'),
  campo('distrito', 'Distrito'),
  campo('latitud', 'Latitud', 'number', { opcional: true }),
  campo('longitud', 'Longitud', 'number', { opcional: true }),
];

export async function peticion(ruta, op = {}, token, apiBase = basePorDefecto) {
  const h = new Headers(op.headers);
  if (token) h.set('Authorization', 'Bearer ' + token);
  if (op.body && !(op.body instanceof FormData)) h.set('Content-Type', 'application/json');
  const r = await fetch(apiBase + ruta, { ...op, headers: h });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const e = new Error(Array.isArray(j.message) ? j.message.join(', ') : j.message ?? 'Error ' + r.status);
    e.status = r.status;
    throw e;
  }
  return r;
}

function formulario(e, campos) {
  const datos = Object.fromEntries(new FormData(e.currentTarget));
  for (const f of campos) {
    if (datos[f.id] === '') {
      delete datos[f.id];
      continue;
    }
    if (f.tipo === 'number') datos[f.id] = Number(datos[f.id]);
    if (f.tipo === 'datetime-local') datos[f.id] = new Date(datos[f.id]).toISOString();
  }
  return datos;
}

function Editor({ titulo, campos = [], enviar, texto = 'Guardar', mostrar }) {
  return (
    <section className="panel">
      <h3>{titulo}</h3>
      <form
        onSubmit={e => {
          e.preventDefault();
          mostrar(() => enviar(formulario(e, campos)));
        }}
      >
        {campos.map(f => (
          <label key={f.id}>
            {f.etiqueta}
            {f.tipo === 'select' ? (
              <select name={f.id} required>
                {f.opciones.map(o => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : f.tipo === 'textarea' ? (
              <textarea name={f.id} required />
            ) : (
              <input
                name={f.id}
                type={f.tipo}
                required={!f.opcional}
                step={f.tipo === 'number' ? 'any' : undefined}
                defaultValue={f.valor}
                accept={f.tipo === 'file' ? 'image/png,image/jpeg,application/pdf' : undefined}
              />
            )}
          </label>
        ))}
        <button>{texto}</button>
      </form>
    </section>
  );
}

function Listado({ filas }) {
  if (!Array.isArray(filas)) return null;
  if (!filas.length) return <p>Sin registros.</p>;
  const columnas = [...new Set(filas.flatMap(f => Object.keys(f)))].filter(c => !filas.some(f => f[c] && typeof f[c] === 'object'));
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr>
            {columnas.map(c => (
              <th key={c}>{c.replaceAll('_', ' ')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={f.id ?? i}>
              {columnas.map(c => (
                <td key={c}>{f[c] === null ? '—' : typeof f[c] === 'boolean' ? (f[c] ? 'Sí' : 'No') : String(f[c] ?? '—')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Mapa({ geojson, gis = { url: '', apiKey: '', atribucion: '' } }) {
  const puntos = (geojson?.features ?? []).filter(f => !f.properties.formal);
  if (!puntos.length) return <p>Sin puntos de informalidad en el filtro.</p>;
  const xs = puntos.map(f => f.geometry.coordinates[0]);
  const ys = puntos.map(f => f.geometry.coordinates[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const rx = Math.max(...xs) - minX || 1;
  const ry = Math.max(...ys) - minY || 1;
  const fallback = (
    <svg viewBox="0 0 520 270" role="img" aria-label="Mapa de calor de establecimientos informales">
      <defs>
        <radialGradient id="calor">
          <stop stopColor="#BA1A1A" stopOpacity=".75" />
          <stop offset="1" stopColor="#B0853E" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="520" height="270" fill="#F5F3F0" />
      {puntos.map((f, i) => (
        <circle
          key={i}
          cx={40 + ((f.geometry.coordinates[0] - minX) / rx) * 440}
          cy={230 - ((f.geometry.coordinates[1] - minY) / ry) * 190}
          r="28"
          fill="url(#calor)"
        >
          <title>{f.properties.distrito}</title>
        </circle>
      ))}
    </svg>
  );
  return (
    <MapaGis
      gis={gis}
      puntos={puntos.map(f => f.geometry.coordinates)}
      etiquetas={puntos.map(f => f.properties.distrito)}
      modo="calor"
      ancho={520}
      alto={270}
      ariaLabel="Mapa de calor de establecimientos informales"
      fallback={fallback}
    />
  );
}

export function App({ base = basePorDefecto, portal = portalPorDefecto, gis = { url: '', apiKey: '', atribucion: '' } } = {}) {
  const [sesion, setSesion] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('sifitur') ?? 'null');
    } catch {
      return null;
    }
  });
  const [vista, setVista] = useState('');
  const [visita, setVisita] = useState(null);
  const [perfilAcceso, setPerfilAcceso] = useState('DIRCETUR');
  const [recuperarAbierto, setRecuperarAbierto] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [requiereIngreso, setRequiereIngreso] = useState(false);
  const [errorIngreso, setErrorIngreso] = useState('');
  const sesionActual = useRef(sesion);
  const renovacionPendiente = useRef(null);

  const token = new URLSearchParams(location.search).get('recuperacion');
  const rol = sesion?.usuario?.rol;

  const guardar = s => {
    sesionActual.current = s;
    setSesion(s);
    if (s) sessionStorage.setItem('sifitur', JSON.stringify(s));
    else sessionStorage.removeItem('sifitur');
  };

  const tabs =
    {
      ADMIN_TI: [
        ['usuarios', 'Usuarios y Accesos', 'manage_accounts'],
        ['auditoria', 'Bitácora de Auditoría', 'history_edu'],
        ['padron', 'Padrón Institucional', 'verified'],
        ['indicadores', 'Indicadores', 'analytics'],
      ],
      COORDINADOR: [
        ['rutas', 'Operativos y rutas', 'dashboard'],
        ['actas', 'Expedientes y Sanciones', 'gavel'],
        ['descargos', 'Subsanaciones', 'fact_check'],
        ['padron', 'Credenciales y QR', 'qr_code_2'],
        ['indicadores', 'Indicadores', 'analytics'],
      ],
      INSPECTOR: [
        ['rutas', 'Mis Rutas', 'alt_route'],
        ['inspeccion', 'Inspección', 'fact_check'],
        ['actas', 'Actas', 'folder_managed'],
        ['poltur', 'POLTUR', 'local_police'],
      ],
      PRESTADOR: [['padron', 'Mi expediente', 'folder_shared']],
    }[rol] ?? [];

  async function renovar(origen) {
    const actual = sesionActual.current;
    if (actual?.usuario?.id !== origen.usuario.id) throw Error('Vuelve a iniciar sesión.');
    if (actual !== origen) return actual;
    if (renovacionPendiente.current?.origen === origen) return renovacionPendiente.current.promesa;

    const promesa = (async () => {
      try {
        const respuesta = await peticion('/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ renovacion: origen.renovacion }),
        }, undefined, base);
        const nueva = await respuesta.json();
        if (sesionActual.current !== origen) throw Error('La sesión cambió. Intenta nuevamente.');
        guardar(nueva);
        return nueva;
      } catch (error) {
        if (error.status !== 401 || sesionActual.current !== origen) throw error;
        setRequiereIngreso(true);
        throw Error('Tu sesión necesita un nuevo inicio. Ingresa con la misma cuenta y vuelve a intentar.');
      }
    })();
    renovacionPendiente.current = { origen, promesa };
    try {
      return await promesa;
    } finally {
      if (renovacionPendiente.current?.promesa === promesa) renovacionPendiente.current = null;
    }
  }

  async function api(ruta, metodo = 'GET', datos) {
    const op = { method: metodo, body: datos instanceof FormData ? datos : datos === undefined ? undefined : JSON.stringify(datos) };
    const origen = sesionActual.current;
    try {
      return await peticion(ruta, op, origen?.acceso, base);
    } catch (e) {
      if (e.status !== 401 || !origen?.renovacion) throw e;
      const nueva = await renovar(origen);
      if (sesionActual.current !== nueva) throw Error('La sesión cambió. Intenta nuevamente.');
      return peticion(ruta, op, nueva.acceso, base);
    }
  }

  const json = async (r, m, b) => (await api(r, m, b)).json();

  const mostrar = async accion => {
    setOcupado(true);
    setMensaje(null);
    try {
      setResultado(await accion());
      setMensaje({ texto: 'Operación completada.', error: false });
    } catch (e) {
      setMensaje({ texto: e.message, error: true });
    } finally {
      setOcupado(false);
    }
  };

  const cambiar = k => {
    setVista(k);
    setResultado(null);
    setMensaje(null);
  };

  useEffect(() => {
    if (rol && tabs.length) cambiar(tabs[0][0]);
  }, [rol]);

  async function cargar(d, tipo) {
    const f = d.archivo;
    const buf = await f.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), b => b.toString(16).padStart(2, '0')).join('');
    const form = new FormData();
    form.append('archivo', f);
    form.append('prestador_id', d.prestador_id);
    form.append('tipo', tipo ?? d.tipo);
    form.append('sha256', hash);
    try {
      const recibo = await json('/evidencias', 'POST', form);
      if (!recibo?.id || recibo.sha256 !== hash || recibo.bytes !== f.size) {
        throw Error('El recibo de carga no coincide con el archivo.');
      }
      return recibo;
    } catch (e) {
      const motivo = e.status === 413 ? 'El servidor rechazó el tamaño del archivo.' : e.message;
      throw Error(`No se pudo cargar ${f.name}. ${motivo}`);
    }
  }

  async function descargar(ruta, archivo) {
    const respuesta = await api(ruta);
    const disposicion = respuesta.headers?.get?.('Content-Disposition') ?? '';
    const nombreCabecera = disposicion.match(/filename="?([^";]+)"?/i)?.[1];
    const nombreFinal = nombreCabecera || archivo;
    const obj = URL.createObjectURL(await respuesta.blob());
    const a = document.createElement('a');
    a.href = obj;
    a.download = nombreFinal;
    a.click();
    setTimeout(() => URL.revokeObjectURL(obj), 1000);
    return { archivo: nombreFinal };
  }

  const salir = () => {
    guardar(null);
    setRequiereIngreso(false);
    setErrorIngreso('');
    cambiar('');
    setVisita(null);
  };

  async function reingresar(e) {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.currentTarget));
    const anterior = sesionActual.current;
    setOcupado(true);
    setErrorIngreso('');
    try {
      const respuesta = await peticion('/auth/login', { method: 'POST', body: JSON.stringify(datos) }, undefined, base);
      const nueva = await respuesta.json();
      if (sesionActual.current !== anterior) return;
      if (nueva.usuario.id !== anterior.usuario.id || nueva.usuario.rol !== anterior.usuario.rol) {
        throw Error('Usa la misma cuenta para continuar con este formulario.');
      }
      guardar(nueva);
      setRequiereIngreso(false);
    } catch (error) {
      if (sesionActual.current === anterior) setErrorIngreso(error.message);
    } finally {
      setOcupado(false);
    }
  }

  const recuperarSesion = requiereIngreso && (
    <section className="panel" aria-label="Volver a iniciar sesión">
      <h2>Vuelve a iniciar sesión</h2>
      <p>Usa la misma cuenta para conservar tu avance. Después vuelve a pulsar el botón de la operación pendiente.</p>
      <form onSubmit={reingresar}>
        <label>Correo de la cuenta<input name="email" type="email" autoComplete="username" required /></label>
        <label>Contraseña de la cuenta<input name="clave" type="password" autoComplete="current-password" required /></label>
        {errorIngreso && <p role="alert" className="error">{errorIngreso}</p>}
        <button disabled={ocupado} type="submit">Restablecer sesión</button>
      </form>
    </section>
  );

  // Vista 1: Login Split-Screen (Acceso Institucional y Portal de Ingreso)
  if (!sesion) {
    return (
      <>
        <a className="salto" href="#contenido">Ir al contenido</a>
        <header className="cabecera">
          <a className="marca" href="/">
            <img className="marca-logo" src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
            <span>
              <strong>SIFITUR Huamanga</strong>
              <small>DIRCETUR Ayacucho</small>
            </span>
          </a>
          <nav className="cabecera-nav" aria-label="Navegación pública">
            <a href={portal}>Consulta Pública</a>
            <a href={`${portal}/directorio`}>Directorio</a>
            <a href={`${portal}/#verificar`}>Verificación QR</a>
            <span className="pildora-tls">
              <span className="icono-ms" aria-hidden="true" style={{ fontSize: '0.95rem' }}>lock</span>
              TLS 1.3 · PIDE
            </span>
          </nav>
        </header>

        <main id="contenido" className="acceso-shell">
          <div className="acceso-info">
            <span className="ceja">Plataforma Oficial Regional</span>
            <h1>{token ? 'Cambiar contraseña' : 'Seguridad jurídica y trazabilidad turística en Ayacucho'}</h1>
            <p style={{ color: 'var(--on-surface-variant)' }}>
              Portal único de autenticación para inspectores acreditados, coordinadores de operativo, administración TI y prestadores turísticos formalizados en Huamanga.
            </p>
            <div className="acceso-tarjetas">
              <div className="acceso-mini-card">
                <span className="ceja">Personal DIRCETUR</span>
                <strong>Consola e Inspección</strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Operativos, actas y auditoría</span>
              </div>
              <div className="acceso-mini-card">
                <span className="ceja">Prestadores</span>
                <strong>Expediente y Descargos</strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>Subsanaciones y certificados QR</span>
              </div>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Gobierno Regional de Ayacucho · Ley N° 29408 y D.S. N° 029-2021-PCM
            </p>
          </div>

          <div className="acceso-card">
            {token ? (
              <Editor
                titulo="Restablecer acceso"
                campos={[campo('clave', 'Nueva contraseña', 'password')]}
                enviar={async d => {
                  const r = await json('/auth/restablecer', 'POST', { ...d, token });
                  history.replaceState(null, '', '/');
                  return r;
                }}
                texto="Restablecer"
                mostrar={mostrar}
              />
            ) : (
              <>
                <div>
                  <span className="ceja">Acceso al Sistema</span>
                  <h2 style={{ fontSize: '1.35rem' }}>Iniciar sesión en SIFITUR</h2>
                </div>
                <div className="segmento" role="group" aria-label="Tipo de perfil">
                  <button
                    type="button"
                    className={perfilAcceso === 'DIRCETUR' ? 'activo' : ''}
                    aria-pressed={perfilAcceso === 'DIRCETUR'}
                    onClick={() => setPerfilAcceso('DIRCETUR')}
                  >
                    Personal DIRCETUR
                  </button>
                  <button
                    type="button"
                    className={perfilAcceso === 'PRESTADOR' ? 'activo' : ''}
                    aria-pressed={perfilAcceso === 'PRESTADOR'}
                    onClick={() => setPerfilAcceso('PRESTADOR')}
                  >
                    Prestador Turístico
                  </button>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--on-surface-variant)' }}>
                  {perfilAcceso === 'DIRCETUR'
                    ? 'Ingresa con tu cuenta institucional para acceder a Coordinación, Inspección o Administración TI.'
                    : 'Ingresa con las credenciales de tu establecimiento para consultar tu expediente y presentar subsanaciones.'}
                </p>

                <section>
                  <h3>Ingresar</h3>
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      mostrar(async () => {
                        const datos = formulario(e, [campo('email', 'Correo', 'email'), campo('clave', 'Contraseña', 'password')]);
                        guardar(await json('/auth/login', 'POST', datos));
                        return null;
                      });
                    }}
                  >
                    <label>
                      Correo
                      <input name="email" type="email" required placeholder="usuario@dirceturayacucho.gob.pe" />
                    </label>
                    <label>
                      Contraseña
                      <input name="clave" type="password" required />
                    </label>
                    <div className="acciones" style={{ width: '100%', justifyContent: 'space-between' }}>
                      <button disabled={ocupado}>Iniciar sesión</button>
                      <button
                        type="button"
                        className="secundario"
                        onClick={() => setRecuperarAbierto(!recuperarAbierto)}
                      >
                        {recuperarAbierto ? 'Ocultar recuperación' : '¿Olvidaste tu acceso?'}
                      </button>
                    </div>
                  </form>
                </section>

                {recuperarAbierto && (
                  <Editor
                    titulo="Recuperar acceso"
                    campos={[campo('email', 'Correo', 'email')]}
                    enviar={d => json('/auth/recuperar', 'POST', d)}
                    texto="Enviar enlace"
                    mostrar={mostrar}
                  />
                )}
              </>
            )}

            {mensaje && (
              <p role={mensaje.error ? 'alert' : 'status'} className={mensaje.error ? 'error' : 'bien'}>
                {mensaje.texto}
              </p>
            )}
            {resultado && (
              <section className="panel" aria-label="Resultado">
                <Listado filas={[resultado]} />
              </section>
            )}
          </div>
        </main>
      </>
    );
  }

  // Vista 2: Shell Móvil del Inspector
  if (rol === 'INSPECTOR') {
    return (
      <div className="inspector-shell">
        <a className="salto" href="#contenido">Ir al contenido</a>
        <header className="cabecera">
          <a className="marca" href="/">
            <img className="marca-logo" src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
            <span>
              <strong>SIFITUR</strong>
              <small>Huamanga · Campo</small>
            </span>
          </a>
          <div className="acciones">
            <a className="pildora-tls" href={portal} style={{ textDecoration: 'none' }}>
              Portal público
            </a>
            <button type="button" className="boton-dorado" onClick={salir}>
              Salir
            </button>
          </div>
        </header>

        <main id="contenido" className="inspector-contenido">
          {recuperarSesion}
          {vista === 'rutas' && (
            <MisRutas
              json={json}
              gis={gis}
              empezar={(ruta, v) => {
                setVisita({ ruta, visita: v });
                cambiar('inspeccion');
              }}
            />
          )}
          {vista === 'inspeccion' &&
            (visita ? (
              <InspeccionGuiada
                key={visita.ruta.id + visita.visita.id}
                contexto={visita}
                json={json}
                cargar={cargar}
                volver={() => {
                  setVisita(null);
                  cambiar('rutas');
                }}
              />
            ) : (
              <section className="panel">
                <h2>Registro de Inspección</h2>
                <p style={{ color: 'var(--on-surface-variant)' }}>
                  Selecciona un establecimiento desde <strong>Mis Rutas</strong> para iniciar el formulario de acta en 4 pasos.
                </p>
                <div style={{ marginTop: '0.85rem' }}>
                  <button type="button" onClick={() => cambiar('rutas')}>
                    Ir a Mis Rutas
                  </button>
                </div>
              </section>
            ))}
          {vista === 'actas' && <HistorialActas json={json} descargar={descargar} />}
          {vista === 'poltur' && <SoportePoltur />}
        </main>

        <nav className="nav-movil-inferior" aria-label="Navegación móvil del inspector">
          {tabs.map(([id, titulo, icono]) => (
            <button
              key={id}
              type="button"
              aria-current={vista === id ? 'page' : undefined}
              onClick={() => cambiar(id)}
            >
              <span className="icono-ms" aria-hidden="true">{icono}</span>
              <span>{titulo}</span>
            </button>
          ))}
        </nav>
      </div>
    );
  }

  // Vista 3: Shell del Prestador (Header superior oscuro + contenido)
  if (rol === 'PRESTADOR') {
    return (
      <>
        <a className="salto" href="#contenido">Ir al contenido</a>
        <header className="cabecera">
          <a className="marca" href="/">
            <img className="marca-logo" src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
            <span>
              <strong>SIFITUR</strong>
              <small>Portal del Prestador</small>
            </span>
          </a>
          <div className="cabecera-nav">
            <a href={portal}>Consulta Pública</a>
            <span className="pildora-tls">{sesion.usuario.nombre}</span>
            <button type="button" className="boton-dorado" onClick={salir}>
              Salir
            </button>
          </div>
        </header>
        <main id="contenido" className="contenido-principal">
          {recuperarSesion}
          <Expediente usuario={sesion.usuario} json={json} cargar={cargar} descargar={descargar} />
        </main>
      </>
    );
  }

  // Vista 4: Shell con Barra Lateral (Coordinador y Admin TI)
  return (
    <>
      <a className="salto" href="#contenido">Ir al contenido</a>
      <div className="distribucion">
        <aside className="lateral">
          <div className="lateral-marca">
            <img className="marca-logo" src="/dircetur-ayacucho-dark.png" alt="Logo DIRCETUR Ayacucho" />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <strong style={{ fontSize: '1.05rem', lineHeight: 1.1 }}>SIFITUR</strong>
              <small style={{ color: 'var(--secondary-container)', fontSize: '0.68rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Panel de Control
              </small>
            </div>
          </div>
          <div className="lateral-cuerpo">
            <span className="ceja">Gestión Institucional</span>
            <nav aria-label="Secciones">
              {tabs.map(([id, titulo, icono]) => (
                <button
                  type="button"
                  key={id}
                  aria-current={vista === id ? 'page' : undefined}
                  onClick={() => cambiar(id)}
                >
                  <span className="icono-ms" aria-hidden="true">{icono}</span>
                  <span>{titulo}</span>
                </button>
              ))}
            </nav>
          </div>
          <div className="perfil">
            <strong>{sesion.usuario.nombre}</strong>
            <small>{rol.replace('_', ' ')}</small>
            <button type="button" className="secundario" onClick={salir} style={{ marginTop: '0.35rem' }}>
              Salir
            </button>
          </div>
        </aside>

        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <header className="barra-superior">
            <div className="barra-institucion">
              <img className="barra-logo" src="/dircetur-ayacucho.png" alt="Logo DIRCETUR Ayacucho" />
              <span style={{ fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                DIRCETUR Ayacucho · Dirección de Fiscalización Turística
              </span>
            </div>
            <div className="acciones">
              <a className="boton secundario" href={portal}>
                Portal ciudadano
              </a>
            </div>
          </header>

          <main id="contenido" className="contenido-principal">
            {recuperarSesion}
            {(vista === 'usuarios' || vista === 'auditoria') && (
              <Administracion key={vista} json={json} vista={vista} ir={cambiar} />
            )}
            {vista === 'rutas' && <Coordinacion json={json} gis={gis} />}
            {(vista === 'actas' || vista === 'descargos') && (
              <ExpedientesSanciones
                json={json}
                descargar={descargar}
                tabInicial={vista === 'descargos' ? 'subsanaciones' : 'expedientes'}
              />
            )}
            {vista === 'padron' && (
              <CredencialesQR json={json} portal={portal} localCampos={localCampos} rol={rol} gis={gis} />
            )}
            {vista === 'indicadores' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="cabecera-vista">
                  <div>
                    <p className="ceja">DIRCETUR Ayacucho · Analítica Territorial</p>
                    <h1>Indicadores y Cobertura de Fiscalización</h1>
                  </div>
                </div>
                <div className="rejilla" aria-busy={ocupado}>
                  <Editor
                    titulo="Filtrar indicadores"
                    campos={['distrito', 'desde', 'hasta'].map((id, i) =>
                      campo(id, ['Distrito', 'Desde', 'Hasta'][i], i ? 'date' : 'text', { opcional: true }),
                    )}
                    enviar={d => json('/indicadores?' + new URLSearchParams(d))}
                    texto="Consultar"
                    mostrar={mostrar}
                  />
                  <Editor
                    titulo="Exportar indicadores"
                    campos={[
                      selector('formato', 'Formato', ['xlsx', 'pdf', 'geojson']),
                      ...['distrito', 'desde', 'hasta'].map((id, i) =>
                        campo(id, ['Distrito', 'Desde', 'Hasta'][i], i ? 'date' : 'text', { opcional: true }),
                      ),
                    ]}
                    enviar={({ formato, ...d }) =>
                      descargar('/indicadores/exportar/' + formato + '?' + new URLSearchParams(d), 'indicadores.' + formato)
                    }
                    texto="Descargar"
                    mostrar={mostrar}
                  />
                </div>
                {mensaje && (
                  <p role={mensaje.error ? 'alert' : 'status'} className={mensaje.error ? 'error' : 'bien'}>
                    {mensaje.texto}
                  </p>
                )}
                {resultado && (
                  <section className="panel" aria-label="Resultado">
                    <h2>Resultado</h2>
                    {resultado.geojson ? (
                      <>
                        <div className="metricas" style={{ margin: '0.85rem 0' }}>
                          <article><strong>{resultado.total}</strong>Establecimientos</article>
                          <article><strong>{resultado.cobertura.toFixed(2)} %</strong>Cobertura</article>
                          <article><strong>{resultado.informales}</strong>Informales</article>
                          <article><strong>{resultado.corte}</strong>Fecha de corte</article>
                        </div>
                        <Mapa geojson={resultado.geojson} gis={gis} />
                      </>
                    ) : (
                      <Listado filas={[resultado]} />
                    )}
                  </section>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
