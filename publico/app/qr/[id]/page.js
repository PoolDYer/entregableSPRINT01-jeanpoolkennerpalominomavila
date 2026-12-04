export const dynamic='force-dynamic';
const base=process.env.API_URL??'http://127.0.0.1:3400';
export default async function Verificar({params}){
  const {id}=await params;
  let ficha=null,fallo=false;
  try {const r=await fetch(base+'/api/v1/publico/qr/'+encodeURIComponent(id),{cache:'no-store',signal:AbortSignal.timeout(4000)});if(r.ok)ficha=await r.json();else fallo=![400,404].includes(r.status);}catch{fallo=true;}
  return <><p><a href="/">Volver al directorio</a></p><h1>Verificación de formalidad</h1>{fallo?<p role="alert">No se pudo verificar en este momento.</p>:!ficha?<p>Este código no acredita formalidad vigente.</p>:<article><strong>Formalidad vigente</strong><h2>{ficha.nombre}</h2><p>{ficha.categoria} · {ficha.distrito}</p><p>{ficha.direccion}</p><p>Actualización: {new Date(ficha.fecha_actualizacion).toLocaleDateString('es-PE',{timeZone:'America/Lima'})}</p></article>}</>;
}
