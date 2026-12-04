export const dynamic='force-dynamic';
const base=process.env.API_URL??'http://127.0.0.1:3400';
export default async function Directorio({searchParams}){
  const entrada=await searchParams;
  const q=typeof entrada.q==='string'?entrada.q:'';
  let resultados=[],error=false;
  try{const r=await fetch(base+'/api/v1/publico/directorio?q='+encodeURIComponent(q),{cache:'no-store',signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error();resultados=await r.json();}catch{error=true;}
  return <><h1>Directorio turístico</h1><form><label htmlFor="q">Buscar establecimiento</label><div><input id="q" name="q" defaultValue={q} placeholder="Nombre del establecimiento"/><button>Buscar</button></div></form><form action="/verificar"><label htmlFor="codigo">Verificar código de un QR</label><div><input id="codigo" name="codigo" required placeholder="Código del establecimiento"/><button>Verificar</button></div></form>{error?<p role="alert">El directorio está temporalmente indisponible.</p>:resultados.length===0?<p>No se encontraron establecimientos con formalidad vigente.</p>:<ul>{resultados.map(r=><li key={r.id}><a href={'/qr/'+r.id}>{r.nombre}</a><p>{r.categoria} · {r.distrito}</p><p>{r.direccion}</p></li>)}</ul>}</>;
}
