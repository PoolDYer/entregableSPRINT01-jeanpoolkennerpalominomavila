import {consultar} from '../../directorio.js';

export const dynamic='force-dynamic';

export default async function Verificar({params}){
  const {id}=await params;
  const {datos:ficha,estado}=await consultar('/qr/'+encodeURIComponent(id));
  const fallo=!ficha&&![400,404].includes(estado);
  const latitud=Number(ficha?.latitud);
  const longitud=Number(ficha?.longitud);
  const coordenadasDeclaradas=ficha?.latitud!==null&&ficha?.latitud!==undefined&&String(ficha.latitud).trim()!==''&&ficha?.longitud!==null&&ficha?.longitud!==undefined&&String(ficha.longitud).trim()!=='';
  const coordenadasValidas=coordenadasDeclaradas&&Number.isFinite(latitud)&&latitud>=-90&&latitud<=90&&Number.isFinite(longitud)&&longitud>=-180&&longitud<=180;
  const margenLat=0.0035;
  const margenLon=0.0045;
  const mapaSrc=coordenadasValidas
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(`${longitud-margenLon},${latitud-margenLat},${longitud+margenLon},${latitud+margenLat}`)}&layer=mapnik&marker=${encodeURIComponent(`${latitud},${longitud}`)}`
    : '';
  const mapaExterno=coordenadasValidas
    ? `https://www.openstreetmap.org/?mlat=${encodeURIComponent(latitud)}&mlon=${encodeURIComponent(longitud)}#map=17/${encodeURIComponent(latitud)}/${encodeURIComponent(longitud)}`
    : '';

  return <>
    <section className="barra-migas">
      <div className="marco migas-inner">
        <div className="migas-nav">
          <span className="icono-ms" aria-hidden="true" style={{fontSize:'1rem',color:'var(--primary)'}}>verified_user</span>
          <span>Validación Criptográfica QR DIRCETUR</span>
          <span aria-hidden="true">/</span>
          <strong>{ficha?`Ficha ${ficha.id}`:'Verificación de código'}</strong>
        </div>
        <a href="/directorio">← Volver al directorio</a>
      </div>
    </section>

    <div className="marco bloque">
      {ficha?<div className="ficha-grid">
        <div style={{display:'flex',flexDirection:'column',gap:'1.25rem'}}>
          <article className="ficha-hero">
            <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:'0.5rem'}}>
              <span className="sello-vigente">Formalidad vigente</span>
              <span style={{fontSize:'0.8rem',color:'var(--primary-fixed)'}}>Ley N° 29408 · Padrón Oficial</span>
            </div>
            <h1>{ficha.nombre}</h1>
            <p style={{marginTop:'0.4rem'}}>{ficha.categoria} · {ficha.distrito}</p>
          </article>

          <section className="tarjeta">
            <div style={{display:'flex',alignItems:'center',gap:'0.5rem',marginBottom:'1rem'}}>
              <span className="icono-ms" aria-hidden="true" style={{color:'var(--primary)'}}>verified</span>
              <h2>Vigencia y datos del establecimiento</h2>
            </div>
            <dl className="datos-lista">
              <div><dt>Categoría oficial</dt><dd>{ficha.categoria}</dd></div>
              <div><dt>Dirección declarada</dt><dd>{ficha.direccion}</dd></div>
              <div><dt>Distrito</dt><dd>{ficha.distrito}</dd></div>
              <div><dt>Actualización del registro</dt><dd>{new Date(ficha.fecha_actualizacion).toLocaleDateString('es-PE',{timeZone:'America/Lima'})}</dd></div>
            </dl>
          </section>

          <aside className="aviso-privacidad">
            <strong>Transparencia y Protección de la Información (Ley N° 29733):</strong> Esta ficha pública contiene exclusivamente datos registrales de libre acceso autorizados por DIRCETUR Ayacucho. Las actas de inspección, evidencias reservadas y procedimientos sancionadores son de acceso restringido.
          </aside>

          {coordenadasValidas&&<section className="tarjeta mapa-publico">
            <div className="mapa-publico-cabecera">
              <div>
                <span className="ceja-mapa">Referencia georreferenciada</span>
                <h2>Ubicación en Huamanga</h2>
              </div>
              <span className="icono-ms" aria-hidden="true">location_on</span>
            </div>
            <iframe
              className="mapa-publico-frame"
              src={mapaSrc}
              title={`Mapa de calles de ${ficha.nombre}, ${ficha.direccion}`}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
            <div className="mapa-publico-pie">
              <span>Coordenadas DIRCETUR: {latitud.toFixed(4)}, {longitud.toFixed(4)}</span>
              <a href={mapaExterno} target="_blank" rel="noreferrer">Abrir mapa completo ↗</a>
            </div>
            <p className="mapa-atribucion">© OpenStreetMap contributors</p>
          </section>}
        </div>

        <aside style={{display:'flex',flexDirection:'column',gap:'1.25rem'}}>
          <section className="tarjeta" style={{display:'flex',flexDirection:'column',gap:'0.9rem'}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <h3>Código QR Auténtico</h3>
              <span className="sello-vigente"><span className="icono-ms" aria-hidden="true">lock</span>Validado</span>
            </div>
            <p style={{fontSize:'0.875rem',color:'var(--on-surface-variant)'}}>Esta acreditación corresponde al registro oficial emitido por DIRCETUR Ayacucho y debe coincidir con la placa exhibida en el establecimiento.</p>
            <div style={{padding:'0.85rem',borderRadius:'10px',background:'var(--surface-container-low)',border:'1px solid var(--border)',fontSize:'0.82rem'}}>
              <div><strong>Identificador:</strong> <code>{ficha.id}</code></div>
              <div><strong>Estado:</strong> Autorizado Vigente</div>
            </div>
            <a className="boton" href="/directorio"><span className="icono-ms" aria-hidden="true">search</span>Buscar otro prestador</a>
            <details className="reporte-ciudadano">
              <summary><span className="icono-ms" aria-hidden="true">flag</span>Reportar información desactualizada</summary>
              <p style={{fontSize:'0.84rem',color:'var(--on-surface-variant)',marginTop:'0.6rem'}}>Si la dirección física cambió, el local está cerrado o no exhibe su certificado, escribe a <a href="mailto:anticorrupcion@dirceturayacucho.gob.pe">anticorrupcion@dirceturayacucho.gob.pe</a> indicando el identificador <code>{ficha.id}</code>.</p>
            </details>
          </section>

          <section className="poltur-caja">
            <div style={{display:'flex',alignItems:'center',gap:'0.5rem',color:'var(--primary)'}}>
              <span className="icono-ms" aria-hidden="true">local_police</span>
              <strong>POLTUR - Policía de Turismo</strong>
            </div>
            <p style={{fontSize:'0.85rem',color:'var(--on-surface-variant)'}}>Ante cobros indebidos, negligencia o sospecha de informalidad, comuníquese con el destacamento local de POLTUR Ayacucho.</p>
            <p style={{fontWeight:700}}>Central de Emergencias: (066) 31-2480</p>
          </section>
        </aside>
      </div>:
      <div className="ficha-grid">
        <article className="aviso-error">
          <span className="sello-alerta" style={{marginBottom:'0.75rem'}}><span className="icono-ms" aria-hidden="true">error</span>Verificación no acreditada</span>
          <h1>Verificación de formalidad</h1>
          {fallo?<p role="alert" style={{marginTop:'0.5rem'}}>No se pudo verificar en este momento debido a una indisponibilidad temporal del servicio.</p>:
          <div style={{marginTop:'0.5rem',display:'flex',flexDirection:'column',gap:'0.65rem'}}>
            <p><strong>Este código no acredita formalidad vigente.</strong></p>
            <p style={{fontSize:'0.9rem'}}>El identificador consultado no corresponde a un prestador activo en el padrón oficial de DIRCETUR Ayacucho o su autorización fue revocada.</p>
          </div>}
          <div style={{marginTop:'1.25rem',display:'flex',flexWrap:'wrap',gap:'0.65rem'}}>
            <a className="boton" href="/directorio">Buscar manualmente en el directorio</a>
            <a className="boton boton-secundario" href="/">Volver al inicio</a>
          </div>
        </article>
        <aside className="poltur-caja">
          <div style={{display:'flex',alignItems:'center',gap:'0.5rem',color:'var(--primary)'}}>
            <span className="icono-ms" aria-hidden="true">local_police</span>
            <strong>POLTUR - Policía de Turismo</strong>
          </div>
          <p style={{fontSize:'0.85rem',color:'var(--on-surface-variant)'}}>Central de Emergencias: <strong>(066) 31-2480</strong> · Canal anticorrupción: <a href="mailto:anticorrupcion@dirceturayacucho.gob.pe">anticorrupcion@dirceturayacucho.gob.pe</a></p>
        </aside>
      </div>}
    </div>
  </>;
}
