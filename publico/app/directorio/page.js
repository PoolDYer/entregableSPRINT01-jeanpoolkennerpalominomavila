import {Busqueda,consultar,TarjetaPrestador} from '../directorio.js';

export const dynamic='force-dynamic';

export default async function Directorio({searchParams}){
  const entrada=await searchParams;
  const filtros=Object.fromEntries(['q','categoria','distrito'].map(clave=>[clave,typeof entrada[clave]==='string'?entrada[clave].trim().slice(0,100):'']));
  const {datos}=await consultar('/directorio?'+new URLSearchParams(filtros));

  return <div className="pagina"><a href="/">Inicio</a><p className="sobrelinea">PADRÓN PROVINCIAL</p><h1>Directorio de prestadores turísticos</h1><p className="introduccion">Consulta establecimientos con formalidad vigente en Huamanga.</p>
    <Busqueda {...filtros}/>
    <div className="linea encabezado-resultados"><h2>Resultados</h2>{Object.values(filtros).some(Boolean)&&<a href="/directorio">Limpiar filtros</a>}</div>
    {!datos?<p className="tarjeta" role="alert">El directorio está temporalmente indisponible. Vuelve a intentarlo.</p>:datos.length===0?<div className="tarjeta vacio"><h3>No se encontraron coincidencias</h3><p>Prueba otro nombre o elimina un filtro.</p></div>:<div className="resultados">{datos.map(ficha=><TarjetaPrestador ficha={ficha} key={ficha.id}/>)}</div>}
  </div>;
}
