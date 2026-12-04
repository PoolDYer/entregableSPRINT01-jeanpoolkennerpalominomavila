import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import QRCode from 'qrcode';
import './estilos.css';

const base=(import.meta.env.VITE_API_URL??'http://localhost:3400')+'/api/v1';
const portal=import.meta.env.VITE_PUBLIC_URL??'http://localhost:3200';
const fechaLocal=(dias=0)=>new Date(Date.now()+dias*86400000).toISOString().slice(0,10);
const campo=(id,etiqueta,tipo='text',extra={})=>({id,etiqueta,tipo,...extra});
const idCampo=(id,etiqueta)=>campo(id,etiqueta);
const selector=(id,etiqueta,opciones)=>campo(id,etiqueta,'select',{opciones});
const roles=['ADMIN_TI','COORDINADOR','INSPECTOR','PRESTADOR'];
const tipos=['LICENCIA','ITSE','REGISTRO'];
const local=[campo('ruc','RUC'),campo('razon','Razón social'),campo('nombre','Nombre comercial'),campo('correo','Correo','email'),campo('categoria','Categoría'),campo('direccion','Dirección'),campo('distrito','Distrito'),campo('latitud','Latitud','number'),campo('longitud','Longitud','number')];
const evidencia=[idCampo('prestador_id','ID del prestador'),selector('tipo','Tipo de evidencia',['FOTO','FIRMA','DESCARGO']),campo('archivo','Archivo original','file')];
const ficha=[idCampo('operacion','ID de operación'),idCampo('prestador_id','ID de prestador'),idCampo('ruta_id','ID de ruta'),campo('version','Versión de ruta','number'),campo('observacion','Observación','textarea'),idCampo('foto','ID de fotografía'),idCampo('firma','ID de firma')];

async function peticion(ruta,op={},token){
  const h=new Headers(op.headers);
  if(token)h.set('Authorization','Bearer '+token);
  if(op.body && !(op.body instanceof FormData))h.set('Content-Type','application/json');
  const r=await fetch(base+ruta,{...op,headers:h});
  if(!r.ok){const j=await r.json().catch(()=>({}));const e=new Error(Array.isArray(j.message)?j.message.join(', '):j.message??'Error '+r.status);e.status=r.status;throw e;}
  return r;
}
function formulario(e,campos){
  const datos=Object.fromEntries(new FormData(e.currentTarget));
  for(const f of campos){
    if(datos[f.id]===''){delete datos[f.id];continue;}
    if(f.tipo==='number')datos[f.id]=Number(datos[f.id]);
    if(f.tipo==='datetime-local')datos[f.id]=new Date(datos[f.id]).toISOString();
  }
  return datos;
}
function Editor({titulo,campos=[],enviar,texto='Guardar',mostrar}){
  return <section><h3>{titulo}</h3><form onSubmit={e=>{e.preventDefault();mostrar(()=>enviar(formulario(e,campos)));}}>{campos.map(f=><label key={f.id}>{f.etiqueta}{f.tipo==='select'?<select name={f.id} required>{f.opciones.map(o=><option key={o}>{o}</option>)}</select>:f.tipo==='textarea'?<textarea name={f.id} required/>:<input name={f.id} type={f.tipo} required={!f.opcional} step={f.tipo==='number'?'any':undefined} defaultValue={f.valor} accept={f.tipo==='file'?'image/png,image/jpeg,application/pdf':undefined}/>}</label>)}<button>{texto}</button></form></section>;
}
function Listado({filas}){
  if(!Array.isArray(filas))return;
  if(!filas.length)return <p>Sin registros.</p>;
  const columnas=[...new Set(filas.flatMap(f=>Object.keys(f)))].filter(c=>!filas.some(f=>f[c]&&typeof f[c]==='object'));
  return <div className="tabla"><table><thead><tr>{columnas.map(c=><th key={c}>{c.replaceAll('_',' ')}</th>)}</tr></thead><tbody>{filas.map((f,i)=><tr key={f.id??i}>{columnas.map(c=><td key={c}>{f[c]===null?'—':typeof f[c]==='boolean'?(f[c]?'Sí':'No'):String(f[c]??'—')}</td>)}</tr>)}</tbody></table></div>;
}
function Mapa({geojson}){
  const puntos=(geojson?.features??[]).filter(f=>!f.properties.formal);
  if(!puntos.length)return <p>Sin puntos de informalidad en el filtro.</p>;
  const xs=puntos.map(f=>f.geometry.coordinates[0]),ys=puntos.map(f=>f.geometry.coordinates[1]);
  const minX=Math.min(...xs),minY=Math.min(...ys),rx=Math.max(...xs)-minX||1,ry=Math.max(...ys)-minY||1;
  return <svg viewBox="0 0 520 270" role="img" aria-label="Mapa de calor de establecimientos informales"><defs><radialGradient id="calor"><stop stopColor="#c53128" stopOpacity=".75"/><stop offset="1" stopColor="#f4a129" stopOpacity="0"/></radialGradient></defs><rect width="520" height="270" fill="#eceee8"/>{puntos.map((f,i)=><circle key={i} cx={40+(f.geometry.coordinates[0]-minX)/rx*440} cy={230-(f.geometry.coordinates[1]-minY)/ry*190} r="28" fill="url(#calor)"><title>{f.properties.distrito}</title></circle>)}</svg>;
}
function App(){
  const [sesion,setSesion]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('sifitur')??'null');}catch{return null;}});
  const [vista,setVista]=useState('');
  const [resultado,setResultado]=useState(null);
  const [mensaje,setMensaje]=useState(null);
  const [ocupado,setOcupado]=useState(false);
  const [operacion,setOperacion]=useState(crypto.randomUUID());
  const token=new URLSearchParams(location.search).get('recuperacion');
  const rol=sesion?.usuario?.rol;
  const guardar=s=>{setSesion(s);if(s)sessionStorage.setItem('sifitur',JSON.stringify(s));else sessionStorage.removeItem('sifitur');};
  const tabs={
    ADMIN_TI:[['usuarios','Usuarios'],['padron','Padrón'],['auditoria','Auditoría'],['indicadores','Indicadores']],
    COORDINADOR:[['padron','Padrón y vigencias'],['rutas','Operativos y rutas'],['actas','Actas'],['descargos','Subsanaciones'],['indicadores','Indicadores']],
    INSPECTOR:[['rutas','Mis rutas'],['inspeccion','Fiscalización']],
    PRESTADOR:[['padron','Mi expediente'],['actas','Mis actas'],['descargos','Mis descargos']],
  }[rol]??[];
  async function api(ruta,metodo='GET',datos){
    const op={method:metodo,body:datos instanceof FormData?datos:datos===undefined?undefined:JSON.stringify(datos)};
    try{return await peticion(ruta,op,sesion?.acceso);}
    catch(e){if(e.status!==401||!sesion?.renovacion)throw e;const nueva=await (await peticion('/auth/refresh',{method:'POST',body:JSON.stringify({renovacion:sesion.renovacion})})).json().catch(()=>null);if(!nueva)throw e;guardar(nueva);return peticion(ruta,op,nueva.acceso);}
  }
  const json=async(r,m,b)=>(await api(r,m,b)).json();
  const mostrar=async accion=>{
    setOcupado(true);setMensaje(null);
    try{setResultado(await accion());setMensaje({texto:'Operación completada.',error:false});}
    catch(e){setMensaje({texto:e.message,error:true});}
    finally{setOcupado(false);}
  };
  const cambiar=k=>{setVista(k);setResultado(null);setMensaje(null);};
  useEffect(()=>{if(rol)cambiar(tabs[0][0]);},[rol]);
  const boton=(nombre,accion)=><button type="button" onClick={()=>mostrar(accion)}>{nombre}</button>;
  const ed=(titulo,campos,accion,texto)=><Editor titulo={titulo} campos={campos} enviar={accion} texto={texto} mostrar={mostrar}/>;
  const body=(d,campos)=>Object.fromEntries(campos.map(c=>[c,d[c]]));
  async function cargar(d,tipo){
    const f=d.archivo,buf=await f.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
    const form=new FormData();form.append('archivo',f);form.append('prestador_id',d.prestador_id);form.append('tipo',tipo??d.tipo);form.append('sha256',hash);
    return json('/evidencias','POST',form);
  }
  async function descargar(ruta,archivo){
    const obj=URL.createObjectURL(await (await api(ruta)).blob());
    const a=document.createElement('a');a.href=obj;a.download=archivo;a.click();setTimeout(()=>URL.revokeObjectURL(obj),1000);
    return {archivo};
  }

  return <><header><div><strong>SIFITUR</strong> Huamanga</div><a href={portal}>Portal ciudadano</a>{sesion&&<button type="button" onClick={()=>{guardar(null);cambiar('');}}>Salir</button>}</header><main>
    {!sesion?<><h1>{token?'Cambiar contraseña':'Consola de fiscalización'}</h1><div className="rejilla">{token?ed('Restablecer acceso',[campo('clave','Nueva contraseña','password')],async d=>{const r=await json('/auth/restablecer','POST',{...d,token});history.replaceState(null,'','/');return r;},'Restablecer'):<>
      {ed('Ingresar',[campo('email','Correo','email'),campo('clave','Contraseña','password')],async d=>{guardar(await json('/auth/login','POST',d));return null;},'Iniciar sesión')}
      {ed('Recuperar acceso',[campo('email','Correo','email')],d=>json('/auth/recuperar','POST',d),'Enviar enlace')}
    </>}</div></>:<>
    <h1>{tabs.find(([id])=>id===vista)?.[1]??'Consola institucional'}</h1><p>{sesion.usuario.nombre}</p>
    <nav aria-label="Secciones">{tabs.map(([id,t])=><button type="button" key={id} aria-current={vista===id?'page':undefined} onClick={()=>cambiar(id)}>{t}</button>)}</nav>
    <div className="rejilla" aria-busy={ocupado}>
    {vista==='usuarios'&&<><section>{boton('Listar usuarios',()=>json('/usuarios'))}</section>{ed('Crear usuario',[campo('nombre','Nombre'),campo('email','Correo','email'),campo('clave','Contraseña','password'),selector('rol','Rol',roles),campo('prestador_id','ID prestador (si corresponde)','text',{opcional:true})],d=>json('/usuarios','POST',d))}{ed('Modificar cuenta',[idCampo('id','ID de usuario'),selector('rol','Rol',roles),selector('activo','Estado',['Activo','Inactivo'])],d=>json('/usuarios/'+d.id,'PATCH',{rol:d.rol,activo:d.activo==='Activo'}))}</>}
    {vista==='padron'&&(rol==='PRESTADOR'?<section>{boton('Consultar expediente',()=>json('/prestadores/'+sesion.usuario.prestador_id))}</section>:<>
      <section>{boton('Consultar padrón',()=>json('/prestadores'))}{rol==='COORDINADOR'&&boton('Mis avisos de vencimiento',()=>json('/prestadores/avisos'))}</section>
      {ed('Consultar un local',[idCampo('id','ID del establecimiento')],d=>json('/prestadores/'+d.id),'Consultar')}
      {rol==='COORDINADOR'&&<>{ed('Registrar local',local,d=>json('/prestadores','POST',d))}{ed('Actualizar local',[idCampo('id','ID del establecimiento'),...local],d=>json('/prestadores/'+d.id,'PATCH',body(d,local.map(f=>f.id))))}
      {ed('Registrar documento',[idCampo('id','ID del establecimiento'),selector('tipo','Tipo',tipos),campo('numero','Número'),campo('vence','Fecha de vencimiento','date',{valor:fechaLocal(60)})],({id,...d})=>json('/prestadores/'+id+'/documentos','POST',d))}
      {ed('Publicar o revocar formalidad',[idCampo('id','ID del establecimiento'),selector('estado','Acción',['Publicar','Revocar'])],async d=>{const r=await json('/prestadores/'+d.id+'/formalidad','POST',{formal:d.estado==='Publicar'});return r.formal?{...r,qr:await QRCode.toDataURL(portal+'/qr/'+d.id),enlace:portal+'/qr/'+d.id}:r;})}
      {ed('Evaluar riesgo',[idCampo('id','ID del establecimiento')],d=>json('/prestadores/'+d.id+'/riesgo'),'Evaluar')}
      {ed('Actualizar antecedentes',[idCampo('id','ID del establecimiento'),...['clausuras','infracciones','denuncias','aforo'].map(f=>campo(f,f,'number'))],({id,...d})=>json('/prestadores/'+id+'/antecedentes','PATCH',d))}</>}
    </>)}
    {vista==='rutas'&&<><section>{rol==='INSPECTOR'?boton('Consultar mis rutas',()=>json('/rutas/mias')):<>{boton('Consultar operativos',()=>json('/operativos'))}{boton('Consultar inspectores',()=>json('/usuarios/inspectores'))}</>}</section>{rol==='COORDINADOR'&&<>
      {ed('Programar operativo',[campo('nombre','Nombre'),campo('inicio','Inicio','datetime-local'),campo('fin','Fin','datetime-local'),campo('coordenadas','Anillo de coordenadas GeoJSON','textarea')],({coordenadas,...d})=>json('/operativos','POST',{...d,poligono:{type:'Polygon',coordinates:[JSON.parse(coordenadas)]}}))}
      {ed('Asignar o actualizar ruta',[idCampo('id','ID del operativo'),idCampo('inspector','ID del inspector'),campo('prestadores','IDs de prestadores separados por coma'),campo('version','Versión actual (0 para alta)','number',{valor:0})],({id,...d})=>json('/operativos/'+id+'/rutas','POST',{...d,prestadores:d.prestadores.split(',').map(s=>s.trim())}))}</>}</>}
    {vista==='inspeccion'&&<><section>{boton('Mis inspecciones',()=>json('/inspecciones'))}{boton('Generar ID de operación',()=>{const id=crypto.randomUUID();setOperacion(id);return {operacion:id};})}</section>{ed('Cargar fotografía o firma',evidencia.filter(f=>f.id!=='tipo').toSpliced(1,0,selector('tipo','Tipo',['FOTO','FIRMA'])),d=>cargar(d))}
      <Editor key={operacion} titulo="Guardar borrador" campos={ficha.map(f=>f.id==='operacion'?{...f,valor:operacion}:f)} mostrar={mostrar} enviar={({observacion,...d})=>json('/inspecciones','POST',{...d,formulario:{observacion}})}/>
      {ed('Confirmar borrador',[idCampo('id','ID de operación')],async d=>{const r=await json('/inspecciones/'+d.id);return json('/inspecciones/'+d.id+'/confirmar','POST',body(r,['operacion','prestador_id','ruta_id','version','formulario','foto','firma']));},'Confirmar')}</>}
    {vista==='actas'&&<><section>{boton('Consultar inspecciones',()=>json('/inspecciones'))}</section>{ed('Descargar acta',[idCampo('id','ID de operación')],d=>descargar('/inspecciones/'+d.id+'/acta','acta.pdf'),'Descargar')}{rol==='COORDINADOR'&&<>{ed('Fijar plazo',[idCampo('id','ID de operación'),campo('plazo','Plazo','datetime-local')],({id,...d})=>json('/inspecciones/'+id+'/plazo','POST',d))}{ed('Anular acta',[idCampo('id','ID de operación'),campo('motivo','Motivo')],({id,...d})=>json('/inspecciones/'+id+'/anular','POST',d),'Anular')}</>}</>}
    {vista==='descargos'&&<><section>{boton('Consultar descargos',()=>json('/subsanaciones'))}</section>{rol==='PRESTADOR'?<>
      {ed('Adjuntar prueba',[{...idCampo('prestador_id','Mi ID de prestador'),valor:sesion.usuario.prestador_id},campo('archivo','Archivo de prueba','file')],d=>cargar(d,'DESCARGO'))}
      {ed('Presentar descargo',[idCampo('operacion','ID de operación'),campo('texto','Descargo','textarea'),campo('pruebas','IDs de pruebas separados por coma')],d=>json('/subsanaciones','POST',{...d,pruebas:d.pruebas.split(',').map(s=>s.trim())}),'Presentar')}
    </>:ed('Evaluar descargo',[idCampo('id','ID de descargo'),selector('decision','Decisión',['SUBSANADO','RECHAZADO']),campo('motivo','Motivo')],({id,...d})=>json('/subsanaciones/'+id+'/evaluar','POST',d),'Evaluar')}</>}
    {vista==='auditoria'&&<section>{boton('Consultar bitácora',()=>json('/auditoria'))}</section>}
    {vista==='indicadores'&&<>{ed('Filtrar indicadores',['distrito','desde','hasta'].map((id,i)=>campo(id,['Distrito','Desde','Hasta'][i],i?'date':'text',{opcional:true})),d=>json('/indicadores?'+new URLSearchParams(d)),'Consultar')}{ed('Exportar indicadores',[selector('formato','Formato',['xlsx','pdf','geojson']),...['distrito','desde','hasta'].map((id,i)=>campo(id,['Distrito','Desde','Hasta'][i],i?'date':'text',{opcional:true}))],({formato,...d})=>descargar('/indicadores/exportar/'+formato+'?'+new URLSearchParams(d),'indicadores.'+formato),'Descargar')}</>}
    </div></>}
    {mensaje&&<p role={mensaje.error?'alert':'status'} className={mensaje.error?'error':'bien'}>{mensaje.texto}</p>}
    {resultado&&<section aria-label="Resultado"><h2>Resultado</h2>{Array.isArray(resultado)?<Listado filas={resultado}/>:resultado.geojson?<><dl><dt>Establecimientos</dt><dd>{resultado.total}</dd><dt>Cobertura</dt><dd>{resultado.cobertura.toFixed(2)} %</dd><dt>Informales</dt><dd>{resultado.informales}</dd><dt>Fecha de corte</dt><dd>{resultado.corte}</dd></dl><Mapa geojson={resultado.geojson}/></>:resultado.qr?<><img width="160" height="160" src={resultado.qr} alt="Código QR de formalidad"/><p><a href={resultado.enlace}>Abrir ficha ciudadana</a></p></>:<><Listado filas={[resultado]}/>{resultado.documentos&&<Listado filas={resultado.documentos}/>}{resultado.datos&&<Listado filas={Object.entries(resultado.datos).map(([indicador,valor])=>({indicador,valor,puntaje:resultado.desglose?.[indicador]??null}))}/>}</>}</section>}
  </main></>;
}
createRoot(document.getElementById('raiz')).render(<App/>);
