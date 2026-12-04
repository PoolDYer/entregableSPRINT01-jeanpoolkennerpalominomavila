import {Busqueda,consultar,TarjetaPrestador} from '../directorio.js';

export const dynamic='force-dynamic';

export default async function Directorio({searchParams}){
  const entrada=await searchParams;
  const filtros=Object.fromEntries(['q','categoria','distrito'].map(clave=>[clave,typeof entrada[clave]==='string'?entrada[clave].trim().slice(0,100):'']));
  const {datos}=await consultar('/directorio?'+new URLSearchParams(filtros));
  const hayFiltros=Object.values(filtros).some(Boolean);

  return <>
    <section className="barra-migas">
      <div className="marco migas-inner">
        <nav className="migas-nav" aria-label="Miga de pan institucional">
          <a href="/"><span className="icono-ms" aria-hidden="true" style={{fontSize:'1rem'}}>home</span>Inicio</a>
          <span aria-hidden="true">/</span>
          <span>Consulta Pública</span>
          <span aria-hidden="true">/</span>
          <strong>Directorio de Prestadores Turísticos Autorizados</strong>
        </nav>
        <span style={{color:'var(--on-surface-variant)'}}>Padrón activo · Fiscalización MPH-DIRCETUR</span>
      </div>
    </section>

    <div className="marco">
      <section className="directorio-cabecera">
        <span className="sobrelinea-bronce">DIRCETUR Región Ayacucho — Subdirección de Turismo</span>
        <h1>Directorio Oficial de Prestadores Turísticos de Huamanga</h1>
        <p style={{color:'var(--on-surface-variant)',maxWidth:'70ch'}}>Consulta establecimientos y guías con formalidad vigente bajo la Ley General de Turismo N° 29408. Filtra por nombre comercial, razón social, RUC de 11 dígitos, categoría o distrito.</p>
      </section>

      <Busqueda {...filtros}/>

      {hayFiltros&&<div className="filtros-activos">
        <span style={{fontSize:'0.82rem',fontWeight:600,color:'var(--on-surface-variant)'}}>Filtros activos:</span>
        {filtros.q&&<span className="chip-filtro">Búsqueda: {filtros.q}</span>}
        {filtros.categoria&&<span className="chip-filtro">Servicio: {filtros.categoria}</span>}
        {filtros.distrito&&<span className="chip-filtro">Distrito: {filtros.distrito}</span>}
        <a href="/directorio" style={{fontSize:'0.82rem',marginLeft:'0.5rem'}}>Limpiar filtros</a>
      </div>}

      <section className="bloque">
        <div className="bloque-cabecera">
          <div>
            <h2>Resultados</h2>
            {datos&&<p style={{color:'var(--on-surface-variant)'}}>Se encontraron <strong>{datos.length}</strong> prestadores coincidentes con autorización vigente.</p>}
          </div>
        </div>

        {!datos?<p className="tarjeta" role="alert">El directorio está temporalmente indisponible. Vuelve a intentarlo.</p>:
        datos.length===0?<div className="tarjeta estado-vacio">
          <div style={{display:'flex',flexDirection:'column',gap:'0.75rem'}}>
            <span className="sello-alerta" style={{alignSelf:'flex-start'}}><span className="icono-ms" aria-hidden="true">search_off</span>Sin coincidencias</span>
            <h3>No se encontraron coincidencias</h3>
            <p style={{color:'var(--on-surface-variant)'}}>El término o filtro ingresado no arrojó registros activos en el padrón provincial. Prueba otro nombre comercial, verifica el RUC de 11 dígitos o limpia los filtros.</p>
            <div><a className="boton" href="/directorio">Limpiar filtros y ver todos los autorizados</a></div>
          </div>
          <aside className="poltur-caja">
            <div style={{display:'flex',alignItems:'center',gap:'0.5rem',color:'var(--primary)'}}>
              <span className="icono-ms" aria-hidden="true">local_police</span>
              <strong>Policía de Turismo (POLTUR) Huamanga</strong>
            </div>
            <p style={{fontSize:'0.875rem',color:'var(--on-surface-variant)'}}>Si identificas un establecimiento operando sin autorización ni placa QR oficial, comunícate con la central operativa.</p>
            <p style={{fontWeight:700}}>Central Operativa: (066) 31-2480</p>
            <span style={{fontSize:'0.78rem',color:'var(--secondary)'}}>Atención ciudadana y emergencias 24 hrs</span>
          </aside>
        </div>:
        <div className="resultados-grid">
          {datos.map(ficha=><TarjetaPrestador ficha={ficha} key={ficha.id}/>)}
        </div>}
      </section>
    </div>
  </>;
}
