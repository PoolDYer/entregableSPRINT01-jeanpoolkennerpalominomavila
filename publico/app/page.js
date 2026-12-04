import {Busqueda,categorias,consola,consultar,TarjetaPrestador} from './directorio.js';
import {redirect} from 'next/navigation';

export default async function Inicio({searchParams}){
  const parametros=await searchParams;
  const consulta=new URLSearchParams();
  for(const clave of ['q','categoria','distrito'])if(typeof parametros[clave]==='string'&&parametros[clave])consulta.set(clave,parametros[clave]);
  if(consulta.size){
    redirect('/directorio?'+consulta);
  }
  const {datos}=await consultar('/directorio');

  return <>
    <section className="portada">
      <div><p className="sobrelinea">SIFITUR HUAMANGA · PADRÓN OFICIAL</p><h1>Consulta prestadores turísticos en Huamanga</h1><p className="introduccion">Verifica la autorización oficial y la vigencia de los servicios turísticos de la provincia.</p>
        <Busqueda/>
        <div className="accesos"><a className="tarjeta" href="#verificar">Verificar código QR</a><a className="tarjeta" href={consola}>Portal del prestador</a><a className="tarjeta" href={consola}>Acceso institucional</a></div>
      </div>
      <figure className="foto"><img src="/huamanga.jpg" alt="Arquería colonial de Huamanga"/><figcaption><small>ZONA MONUMENTAL</small><strong>Centro histórico · Huamanga</strong></figcaption></figure>
    </section>
    <section className="bloque"><div className="linea"><h2>Prestadores por categoría</h2><a href="/directorio">Ver directorio completo →</a></div><div className="categorias">{categorias.map(([valor,titulo,detalle],i)=><a className="tarjeta categoria" href={'/directorio?categoria='+encodeURIComponent(valor)} key={valor}><span className="icono" aria-hidden="true">{['hotel','restaurant','travel_explore','badge'][i]}</span><h3>{titulo}</h3><p>{detalle}</p><span aria-hidden="true">↗</span></a>)}</div></section>
    {datos?.length>0&&<section className="bloque"><h2>Prestadores con formalidad vigente</h2><div className="resultados">{datos.slice(0,3).map(ficha=><TarjetaPrestador ficha={ficha} key={ficha.id}/>)}</div></section>}
    <section id="verificar" className="verificar tarjeta"><div><p className="sobrelinea">CONSULTA CIUDADANA</p><h2>Verificar código QR</h2><p>Ingresa el código del establecimiento para consultar su vigencia.</p></div><form action="/verificar"><label>Código del establecimiento<input name="codigo" required maxLength={80} placeholder="Código de la ficha pública"/></label><button>Verificar</button></form></section>
    <div className="accesos-portales"><section className="tarjeta"><h2>Acceso institucional y fiscalización</h2><a className="boton" href={consola}>Ingresar a la consola</a></section><section className="tarjeta"><h2>Portal del prestador turístico</h2><a className="boton" href={consola}>Gestionar mi expediente</a></section></div>
  </>;
}
