const base=process.env.API_URL??'http://127.0.0.1:3400';

export const categorias=[
  ['Hospedaje','Hospedajes','Hoteles, hostales, albergues y casas de hospedaje en Huamanga con categorización vigente.','apartment'],
  ['Restaurante','Restaurantes','Establecimientos gastronómicos calificados de uno a cinco tenedores y gastronomía típica.','restaurant'],
  ['Agencia de viajes','Agencias de viaje','Operadores receptivos, minoristas y mayoristas autorizados en Huamanga.','travel_explore'],
  ['Guía oficial','Guías oficiales','Profesionales con carné DIRCETUR acreditados para circuitos turísticos.','assignment_ind'],
];

export async function consultar(ruta){
  try{
    const respuesta=await fetch(base+'/api/v1/publico'+ruta,{cache:'no-store',signal:AbortSignal.timeout(4000)});
    return {estado:respuesta.status,datos:respuesta.ok?await respuesta.json():null};
  }catch{return {estado:503,datos:null};}
}

export function Busqueda({q='',categoria='',distrito=''}){
  const opciones=categorias.map(([valor,titulo])=>[valor,titulo]);
  if(categoria&&!opciones.some(([valor])=>valor===categoria))opciones.push([categoria,categoria]);
  return <form className="tarjeta busqueda" action="/directorio">
    <div className="entrada-busqueda">
      <label className="campo">
        <span className="campo-titulo"><span className="icono-ms" aria-hidden="true">search</span>Buscar prestador</span>
        <input name="q" defaultValue={q} placeholder="Nombre comercial, razón social o RUC" maxLength={100}/>
      </label>
      <button><span className="icono-ms" aria-hidden="true">search</span>Consultar</button>
    </div>
    <div className="filtros">
      <label className="campo">
        <span className="campo-titulo"><span className="icono-ms" aria-hidden="true">category</span>Tipo de servicio</span>
        <select name="categoria" defaultValue={categoria}>
          <option value="">Todos los servicios</option>
          {opciones.map(([valor,titulo])=><option key={valor} value={valor}>{titulo}</option>)}
        </select>
      </label>
      <label className="campo">
        <span className="campo-titulo"><span className="icono-ms" aria-hidden="true">location_on</span>Distrito</span>
        <input name="distrito" defaultValue={distrito} placeholder="Todos los distritos (ej. Ayacucho, San Juan Bautista)" maxLength={100}/>
      </label>
    </div>
    <div className="busqueda-pie">
      <span>Búsqueda instantánea certificada por DIRCETUR</span>
      <span className="chips-estado">
        <span className="chip-suave">Padrón activo</span>
        <span className="chip-suave">Consulta sin registro</span>
      </span>
    </div>
  </form>;
}

export function TarjetaPrestador({ficha}){
  const actualizado=ficha.fecha_actualizacion?new Date(ficha.fecha_actualizacion).toLocaleDateString('es-PE',{timeZone:'America/Lima'}):'Vigente';
  return <article className="tarjeta prestador-card">
    <div>
      <div className="prestador-top">
        <span className="sobrelinea-bronce">{ficha.categoria}</span>
        <span className="sello-vigente"><span className="icono-ms" aria-hidden="true">verified</span>Autorizado Vigente</span>
      </div>
      <h2 style={{marginTop:'0.6rem'}}>{ficha.nombre}</h2>
    </div>
    <div className="prestador-meta">
      <div className="prestador-meta-row">
        <span className="icono-ms" aria-hidden="true">location_on</span>
        <span>{ficha.direccion} · {ficha.distrito}</span>
      </div>
      <div className="prestador-meta-row">
        <span className="icono-ms" aria-hidden="true">event_available</span>
        <span>Actualización oficial: {actualizado}</span>
      </div>
    </div>
    <div>
      <a className="boton boton-secundario" style={{width:'100%'}} href={'/qr/'+ficha.id}>
        <span className="icono-ms" aria-hidden="true">qr_code_2</span>
        Ver ficha pública →
      </a>
    </div>
  </article>;
}

export const consola=process.env.WEB_URL??'http://localhost:5173';
