import {consultar} from '../../directorio.js';

export const dynamic='force-dynamic';
export default async function Verificar({params}){
  const {id}=await params;
  const {datos:ficha,estado}=await consultar('/qr/'+encodeURIComponent(id));
  const fallo=!ficha&&![400,404].includes(estado);
  return <div className="pagina pagina-ficha"><a href="/directorio">← Volver al directorio</a><p className="sobrelinea">VERIFICACIÓN DE PRESTADOR</p>
    {ficha?<><article className="tarjeta ficha"><span className="sello">Formalidad vigente</span><h1>{ficha.nombre}</h1><p className="introduccion">{ficha.categoria} · {ficha.distrito}</p></article>
      <section className="tarjeta"><h2>Vigencia y datos del establecimiento</h2><dl><div><dt>Dirección</dt><dd>{ficha.direccion}</dd></div><div><dt>Distrito</dt><dd>{ficha.distrito}</dd></div><div><dt>Actualización del registro</dt><dd>{new Date(ficha.fecha_actualizacion).toLocaleDateString('es-PE',{timeZone:'America/Lima'})}</dd></div></dl></section></>
      :<article className="tarjeta"><h1>Verificación de formalidad</h1>{fallo?<p role="alert">No se pudo verificar en este momento.</p>:<p>Este código no acredita formalidad vigente.</p>}</article>}
  </div>;
}
