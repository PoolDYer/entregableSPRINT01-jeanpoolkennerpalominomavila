import {Busqueda,categorias,consola,consultar,TarjetaPrestador} from './directorio.js';
import {redirect} from 'next/navigation';

export default async function Inicio({searchParams}){
  const parametros=await searchParams;
  const consulta=new URLSearchParams();
  for(const clave of ['q','categoria','distrito'])if(typeof parametros[clave]==='string'&&parametros[clave])consulta.set(clave,parametros[clave]);
  if(consulta.toString()){
    redirect('/directorio?'+consulta);
  }
  const {datos}=await consultar('/directorio');
  const distritos = datos && new Set(datos.map(p => p.distrito?.trim().toLocaleLowerCase('es-PE')).filter(Boolean));

  return <>
    <section className="hero-seccion">
      <div className="marco hero-grid">
        <div className="hero-col">
          <div className="hero-tags">
            <span className="etiqueta-inst"><span className="punto-pulso" aria-hidden="true"/>SIFITUR Huamanga · Padrón Oficial</span>
            <span className="sobrelinea-bronce">Dirección Regional de Comercio Exterior y Turismo</span>
          </div>
          <h1>Consulta prestadores turísticos en Huamanga</h1>
          <p className="hero-lead">Verifica la autorización oficial y vigencia de establecimientos de hospedaje, restaurantes, agencias de viaje y guías oficiales en la provincia de Huamanga.</p>
          <Busqueda/>
          <div className="accesos-hero">
            <a className="acceso-qr-destacado" href="#verificar">
              <span className="acceso-qr-icono" aria-hidden="true"><span className="icono-ms">qr_code_scanner</span></span>
              <span>
                <strong style={{display:'block',color:'var(--primary)'}}>Verificar código QR</strong>
                <span style={{fontSize:'0.78rem',color:'var(--on-surface-variant)'}}>Escaneo o consulta de placa oficial</span>
              </span>
            </a>
            <div className="acceso-mini-grid">
              <a className="acceso-mini" href={consola}>
                <span className="icono-ms" aria-hidden="true">folder_shared</span>
                <span><strong>Portal del prestador</strong><span>Consulta tu expediente</span></span>
              </a>
              <a className="acceso-mini" href={consola}>
                <span className="icono-ms" aria-hidden="true">shield</span>
                <span><strong>Inspectores</strong><span>Acceso DIRCETUR</span></span>
              </a>
            </div>
          </div>
        </div>
        <figure className="hero-foto">
          <img src="/huamanga.jpg" alt="Plaza Mayor y arquería colonial de Huamanga"/>
          <span className="sello-superior-foto"><span className="icono-ms" aria-hidden="true">verified</span>Circuito Turístico Seguro</span>
          <figcaption>
            <div>
              <small>Zona Monumental</small>
              <strong>Portal Independencia · Huamanga</strong>
              <span>Padrón provincial auditado por DIRCETUR</span>
            </div>
            <span className="icono-ms" aria-hidden="true" style={{color:'var(--primary-fixed)'}}>verified</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <section className="banda-metricas" aria-label="Indicadores del padrón">
      <div className="marco metricas-grid">
        <div className="metrica-item">
          <span className="metrica-icono" aria-hidden="true"><span className="icono-ms">hotel</span></span>
          <div><div className="metrica-valor">{datos?datos.length:'—'}</div><div className="metrica-etiqueta">Prestadores vigentes en padrón</div></div>
        </div>
        <div className="metrica-item">
          <span className="metrica-icono" aria-hidden="true"><span className="icono-ms">policy</span></span>
          <div><div className="metrica-valor">{distritos?.size ?? '—'}</div><div className="metrica-etiqueta">Distritos con prestadores vigentes</div></div>
        </div>
        <div className="metrica-item">
          <span className="metrica-icono" aria-hidden="true"><span className="icono-ms">badge</span></span>
          <div><div className="metrica-valor">{categorias.length}</div><div className="metrica-etiqueta">Categorías oficiales reguladas</div></div>
        </div>
        <div className="metrica-item">
          <span className="metrica-icono" aria-hidden="true"><span className="icono-ms">task_alt</span></span>
          <div><div className="metrica-valor">QR</div><div className="metrica-etiqueta">Verificación pública inmediata</div></div>
        </div>
      </div>
    </section>

    <section className="bloque">
      <div className="marco">
        <div className="bloque-cabecera">
          <div>
            <span className="sobrelinea-bronce">Directorio Regional</span>
            <h2>Prestadores por categoría oficial</h2>
            <p style={{color:'var(--on-surface-variant)'}}>Filtra padrones validados con resolución expedida por DIRCETUR Ayacucho.</p>
          </div>
          <a href="/directorio">Ver catálogo provincial completo →</a>
        </div>
        <div className="categorias-grid">
          {categorias.map(([valor,titulo,detalle,icono])=><a className="tarjeta categoria-card" href={'/directorio?categoria='+encodeURIComponent(valor)} key={valor}>
            <div>
              <span className="categoria-icono" aria-hidden="true"><span className="icono-ms">{icono}</span></span>
              <h3 style={{marginTop:'0.9rem'}}>{titulo}</h3>
              <p>{detalle}</p>
            </div>
            <div className="categoria-pie">
              <span className="chip-suave">Padrón vigente</span>
              <span className="flecha-circulo" aria-hidden="true"><span className="icono-ms" style={{fontSize:'1rem'}}>arrow_outward</span></span>
            </div>
          </a>)}
        </div>
      </div>
    </section>

    {datos?.length>0&&<section className="bloque" style={{paddingTop:0}}>
      <div className="marco">
        <div className="bloque-cabecera">
          <div>
            <span className="sobrelinea-bronce">Verificación Rápida</span>
            <h2>Prestadores con formalidad vigente</h2>
          </div>
          <span className="sello-vigente">Habilitación oficial activa</span>
        </div>
        <div className="resultados-grid">
          {datos.slice(0,3).map(ficha=><TarjetaPrestador ficha={ficha} key={ficha.id}/>)}
        </div>
      </div>
    </section>}

    <section id="verificar" className="bloque" style={{paddingTop:0}}>
      <div className="marco verificar-caja">
        <div>
          <span className="sobrelinea-bronce">Consulta Ciudadana</span>
          <h2>Verificar código QR</h2>
          <p style={{color:'var(--on-surface-variant)',marginTop:'0.35rem'}}>Ingresa el código o identificador de la placa del establecimiento para comprobar su vigencia oficial en tiempo real.</p>
        </div>
        <form className="verificar-form" action="/verificar">
          <label className="campo">
            <span>Código del establecimiento</span>
            <span className="verificar-form-fila">
              <input name="codigo" required maxLength={80} placeholder="Código de la ficha pública"/>
              <button><span className="icono-ms" aria-hidden="true">qr_code_2</span>Verificar</button>
            </span>
          </label>
        </form>
      </div>
    </section>

    <section className="bloque" style={{paddingTop:0}}>
      <div className="marco portales-doble">
        <article className="portal-card-oscuro">
          <div>
            <span className="etiqueta-inst" style={{background:'rgba(255,255,255,0.12)',color:'var(--primary-fixed)'}}>Módulo Privado</span>
            <h2 style={{color:'#fff',marginTop:'0.75rem'}}>Acceso institucional y fiscalización</h2>
            <p style={{marginTop:'0.5rem'}}>Plataforma reservada para inspectores acreditados, coordinadores de operativos y administración TI de DIRCETUR Ayacucho.</p>
          </div>
          <div><a className="boton-dorado" href={consola}>Ingresar a la consola</a></div>
        </article>
        <article className="portal-card-claro">
          <div>
            <span className="sobrelinea-bronce">Gestión del Operador</span>
            <h2 style={{marginTop:'0.5rem'}}>Portal del prestador turístico</h2>
            <p style={{marginTop:'0.5rem'}}>Consulta tu expediente de fiscalización, revisa plazos vigentes y presenta descargos o subsanaciones con evidencia documental.</p>
          </div>
          <div><a className="boton" href={consola}>Gestionar mi expediente</a></div>
        </article>
      </div>
    </section>
  </>;
}
