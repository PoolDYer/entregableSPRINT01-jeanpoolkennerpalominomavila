const base=process.env.API_URL??'http://127.0.0.1:3400';

export const categorias=[
  ['Hospedaje','Hospedajes','Hoteles, albergues y alojamientos registrados.'],
  ['Restaurante','Restaurantes','Establecimientos de atención gastronómica.'],
  ['Agencia de viajes','Agencias de viaje','Operadores y agencias de servicios turísticos.'],
  ['Guía oficial','Guías oficiales','Profesionales que brindan servicios de guiado.'],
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
  return <form className="busqueda tarjeta" action="/directorio">
    <div className="entrada-busqueda"><label>Buscar prestador<input name="q" defaultValue={q} placeholder="Nombre comercial, razón social o RUC" maxLength={100}/></label><button>Consultar</button></div>
    <div className="filtros"><label>Tipo de servicio<select name="categoria" defaultValue={categoria}><option value="">Todos los servicios</option>{opciones.map(([valor,titulo])=><option key={valor} value={valor}>{titulo}</option>)}</select></label><label>Distrito<input name="distrito" defaultValue={distrito} placeholder="Todos los distritos" maxLength={100}/></label></div>
  </form>;
}

export function TarjetaPrestador({ficha}){
  return <article className="tarjeta prestador"><div className="linea"><span className="etiqueta">{ficha.categoria}</span><span className="sello">✓ Vigente</span></div><h2>{ficha.nombre}</h2><p>{ficha.direccion} · {ficha.distrito}</p><a href={'/qr/'+ficha.id}>Ver ficha pública →</a></article>;
}
export const consola=process.env.WEB_URL??'http://localhost:5173';
