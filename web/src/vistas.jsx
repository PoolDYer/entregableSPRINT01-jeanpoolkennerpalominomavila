import React,{useEffect,useRef,useState} from 'react';

const roles={ADMIN_TI:'Administración TI',COORDINADOR:'Coordinación',INSPECTOR:'Inspección',PRESTADOR:'Prestador'};
const fecha=valor=>valor?new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'}).format(new Date(valor)):'Sin fecha';
const sello=texto=><span className="etiqueta">{texto}</span>;

function useDatos(peticion){
  const ultima=useRef(peticion);
  ultima.current=peticion;
  const [estado,setEstado]=useState({datos:null,error:'',cargando:true});
  function cargar(){
    setEstado(anterior=>({...anterior,error:'',cargando:true}));
    return ultima.current().then(
      datos=>setEstado({datos,error:'',cargando:false}),
      error=>setEstado(anterior=>({...anterior,error:error.message,cargando:false})),
    );
  }
  useEffect(()=>{cargar();},[]);
  return {...estado,cargar};
}

function Consulta({estado,children,vacio='Sin registros.'}){
  return <div aria-busy={estado.cargando}>
    {estado.error&&<p role="alert" className="error">{estado.error} <button type="button" className="secundario" onClick={estado.cargar}>Reintentar</button></p>}
    {estado.cargando&&!estado.datos&&<p role="status">Cargando…</p>}
    {estado.datos&&(estado.datos.length===0?<p>{vacio}</p>:children(estado.datos))}
  </div>;
}

function useAccion(){
  const [estado,setEstado]=useState({cargando:false,error:'',mensaje:''});
  async function ejecutar(accion,mensaje){
    setEstado({cargando:true,error:'',mensaje:''});
    try{
      await accion();
      setEstado({cargando:false,error:'',mensaje});
    }catch(error){setEstado({cargando:false,error:error.message,mensaje:''});}
  }
  return {...estado,ejecutar};
}

function Feedback({accion}){
  return <>{accion.error&&<p className="error" role="alert">{accion.error}</p>}{accion.mensaje&&<p className="bien" role="status">{accion.mensaje}</p>}</>;
}

function Tabla({columnas,filas}){
  return <div className="tabla" tabIndex="0" role="region" aria-label="Datos de la tabla"><table>
    <thead><tr>{columnas.map(([titulo])=><th scope="col" key={titulo}>{titulo}</th>)}</tr></thead>
    <tbody>{filas.map(fila=><tr key={fila.id}>{columnas.map(([titulo,campo])=><td key={titulo}>{typeof campo==='function'?campo(fila):fila[campo]??'—'}</td>)}</tr>)}</tbody>
  </table></div>;
}

function DatosFormulario(e){
  e.preventDefault();
  return new FormData(e.currentTarget);
}

export function Coordinacion({json}){
  const cat=useDatos(()=>Promise.all([json('/operativos'),json('/usuarios/inspectores'),json('/prestadores')]));
  const accion=useAccion();
  const [operativo,setOperativo]=useState('');
  const [rutas,setRutas]=useState([]);
  const [cargandoRutas,setCargandoRutas]=useState(false);
  const [errorRutas,setErrorRutas]=useState('');
  const [inspector,setInspector]=useState('');
  const [visitas,setVisitas]=useState([]);
  const [filtro,setFiltro]=useState('');
  const [formulario,setFormulario]=useState(false);
  const actual=rutas.find(r=>r.inspector_id===inspector);

  async function seleccionar(id){
    setOperativo(id);
    setInspector('');
    setVisitas([]);
    setRutas([]);
    setErrorRutas('');
    if(!id)return;
    setCargandoRutas(true);
    try{setRutas(await json('/operativos/'+id+'/rutas'));}
    catch(error){setErrorRutas(error.message);}
    finally{setCargandoRutas(false);}
  }

  function programar(e){
    const d=DatosFormulario(e);
    accion.ejecutar(async()=>{
      const vertices=String(d.get('sector')).trim().split(/\r?\n/).map(linea=>linea.trim().split(/[,\s]+/).map(Number));
      if(vertices.length<3||vertices.some(p=>p.length!==2||p.some(n=>!Number.isFinite(n))))throw Error('Ingresa al menos tres pares de longitud y latitud, uno por línea.');
      const anillo=[...vertices];
      if(anillo[0].some((n,i)=>n!==anillo.at(-1)[i]))anillo.push(anillo[0]);
      const nuevo=await json('/operativos','POST',{nombre:d.get('nombre'),inicio:new Date(d.get('inicio')).toISOString(),fin:new Date(d.get('fin')).toISOString(),poligono:{type:'Polygon',coordinates:[anillo]}});
      setFormulario(false);
      await cat.cargar();
      await seleccionar(nuevo.id);
    },'Operativo programado.');
  }

  function asignar(e){
    e.preventDefault();
    accion.ejecutar(async()=>{
      const nueva=await json('/operativos/'+operativo+'/rutas','POST',{inspector,prestadores:visitas,version:actual?.version??0});
      setRutas(prev=>[...prev.filter(r=>r.inspector_id!==inspector),nueva]);
    },'Ruta guardada y disponible para el inspector.');
  }

  return <>
    <div className="cabecera-vista"><div><p className="ceja">DIRCETUR AYACUCHO · FISCALIZACIÓN</p><h1>Coordinación Operativa de Fiscalización</h1></div><button type="button" onClick={()=>setFormulario(!formulario)}>{formulario?'Cerrar formulario':'+ Nuevo operativo'}</button></div>
    <Feedback accion={accion}/>
    {formulario&&<section><h2>Programar operativo y delimitar sector</h2><form onSubmit={programar}>
      <label>Nombre<input name="nombre" required/></label><div className="dividir"><label>Inicio<input name="inicio" type="datetime-local" required/></label><label>Fin<input name="fin" type="datetime-local" required/></label></div>
      <label>Vértices del sector (longitud, latitud)<textarea name="sector" required placeholder={'-74.23, -13.15\n-74.22, -13.15\n-74.22, -13.17'}/></label><button disabled={accion.cargando}>Programar operativo</button>
    </form></section>}
    <Consulta estado={cat}>{([operativos,inspectores,prestadores])=><>
      <section className="filtro-panel"><label>Operativo<select value={operativo} disabled={cargandoRutas} onChange={e=>seleccionar(e.target.value)}><option value="">Selecciona un operativo</option>{operativos.map(o=><option value={o.id} key={o.id}>{o.nombre}</option>)}</select></label><button type="button" className="secundario" onClick={()=>{cat.cargar();if(operativo)seleccionar(operativo);}}>Actualizar rutas</button></section>
      <ol className="secuencia">{['Programar operativo','Delimitar sector','Asignar inspector','Publicar ruta'].map((etapa,i)=><li key={etapa}><span>{i+1}</span>{etapa}</li>)}</ol>
      <div className="metricas"><article><strong>{operativos.length}</strong>Operativos registrados</article><article><strong>{rutas.length}</strong>Rutas del operativo</article><article><strong>{new Set(rutas.flatMap(r=>r.prestadores)).size}</strong>Prestadores asignados</article></div>
      {errorRutas&&<p className="error" role="alert">{errorRutas}</p>}
      {operativo&&!errorRutas&&<div className="panel-doble"><section><h2>Padrón de visitas de campo</h2>
        {rutas.length?<Tabla filas={rutas} columnas={[[ 'Inspector',r=>inspectores.find(i=>i.id===r.inspector_id)?.nombre??'Inspector no activo'],['Visitas',r=>r.prestadores.length],['Versión','version']]}/>:<p>{cargandoRutas?'Cargando rutas…':'Todavía no hay rutas asignadas a este operativo.'}</p>}
        <Plano puntos={operativos.find(o=>o.id===operativo)?.poligono?.coordinates?.[0]??[]}/>
      </section><section><h2>Asignar o actualizar ruta</h2><form onSubmit={asignar}>
        <label>Inspector<select aria-label="Inspector" value={inspector} required onChange={e=>{const id=e.target.value;setInspector(id);setVisitas(rutas.find(r=>r.inspector_id===id)?.prestadores??[]);}}><option value="">Selecciona un inspector</option>{inspectores.map(i=><option key={i.id} value={i.id}>{i.nombre}</option>)}</select></label>
        <label>Buscar visitas<input value={filtro} onChange={e=>setFiltro(e.target.value)} placeholder="Nombre o RUC"/></label>
        <fieldset className="selector-visitas"><legend>Prestadores · {visitas.length} seleccionados</legend>{prestadores.filter(p=>[p.nombre,p.ruc].some(v=>v?.toLowerCase().includes(filtro.toLowerCase()))).map(p=><label key={p.id}><input type="checkbox" checked={visitas.includes(p.id)} onChange={e=>setVisitas(e.target.checked?[...visitas,p.id]:visitas.filter(id=>id!==p.id))}/>{p.nombre}</label>)}</fieldset>
        <button disabled={!visitas.length||accion.cargando||cargandoRutas}>Guardar ruta</button>
      </form></section></div>}
    </>}</Consulta>
  </>;
}

function Plano({puntos}){
  if(!puntos.length)return null;
  const xs=puntos.map(p=>Number(p[0])),ys=puntos.map(p=>Number(p[1]));
  const rango=valores=>({min:Math.min(...valores),ancho:Math.max(...valores)-Math.min(...valores)});
  const x=rango(xs),y=rango(ys);
  const proyectados=puntos.map(([lon,lat])=>[x.ancho?22+(lon-x.min)/x.ancho*296:170,y.ancho?148-(lat-y.min)/y.ancho*126:85]);
  return <div className="plano"><svg viewBox="0 0 340 170" role="img" aria-label="Esquema geográfico de las coordenadas asignadas"><polyline points={proyectados.map(p=>p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="3"/>{proyectados.map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="6" fill="currentColor"/>)}</svg></div>;
}

export function MisRutas({json,empezar}){
  const consulta=useDatos(()=>json('/rutas/mias'));
  return <><div className="cabecera-vista"><div><p className="ceja">INSPECCIÓN DE CAMPO</p><h1>Mis rutas del inspector</h1></div><button className="secundario" type="button" onClick={consulta.cargar}>Actualizar rutas</button></div>
    <Consulta estado={consulta} vacio="Aún no tienes rutas asignadas.">{rutas=>rutas.map(ruta=>{
      const vigente=Date.now()>=Date.parse(ruta.inicio)&&Date.now()<=Date.parse(ruta.fin);
      return <section key={ruta.id}><div className="cabecera-vista"><div><h2>{ruta.nombre}</h2><p>{fecha(ruta.inicio)} — {fecha(ruta.fin)}</p></div>{sello(vigente?'En curso':'Fuera de la ventana operativa')}</div>
        <div className="panel-doble"><ol className="lista-visitas">{ruta.visitas.map(visita=><li key={visita.id}><div><strong>{visita.nombre}</strong><p>{visita.direccion} · {visita.distrito}</p></div><button disabled={!vigente} type="button" onClick={()=>empezar(ruta,visita)}>Iniciar inspección</button></li>)}</ol>
          <aside><h3>Recorrido georreferenciado</h3><Plano puntos={ruta.visitas.map(p=>[p.longitud,p.latitud])}/><p>{ruta.visitas.length} visitas asignadas · Versión {ruta.version}</p></aside></div>
      </section>;
    })}</Consulta></>;
}

export function InspeccionGuiada({contexto,json,cargar,volver}){
  const [paso,setPaso]=useState(0);
  const [operacion]=useState(()=>crypto.randomUUID());
  const [observacion,setObservacion]=useState('');
  const [archivos,setArchivos]=useState({});
  const [borrador,setBorrador]=useState(null);
  const [recibo,setRecibo]=useState(null);
  const accion=useAccion();
  const {ruta,visita}=contexto;
  const pasos=['Datos de la visita','Observaciones','Evidencias','Revisión'];

  function adjuntar(e){
    const datos=DatosFormulario(e);
    accion.ejecutar(async()=>{
      const guardados={...archivos};
      for(const [tipo,nombre] of [['FOTO','foto'],['FIRMA','firma']]){
        if(guardados[nombre])continue;
        const archivo=datos.get(nombre);
        guardados[nombre]={id:(await cargar({archivo,prestador_id:visita.id},tipo)).id,nombre:archivo.name};
        setArchivos({...guardados});
      }
      setPaso(3);
    },'Evidencias cargadas.');
  }

  function confirmar(){
    accion.ejecutar(async()=>{
      const datos=borrador??{operacion,prestador_id:visita.id,ruta_id:ruta.id,version:ruta.version,formulario:{observacion},foto:archivos.foto.id,firma:archivos.firma.id};
      if(!borrador){await json('/inspecciones','POST',datos);setBorrador(datos);}
      setRecibo(await json('/inspecciones/'+operacion+'/confirmar','POST',datos));
    },'Inspección confirmada.');
  }

  return <><div className="cabecera-vista"><div><p className="ceja">INSPECCIÓN DE CAMPO</p><h1>Formulario de acta</h1></div><button type="button" className="secundario" onClick={volver}>Volver a mis rutas</button></div>
    <ol className="secuencia">{pasos.map((titulo,i)=><li key={titulo} aria-current={i===paso?'step':undefined}><span>{i+1}</span>{titulo}</li>)}</ol>
    <section className="asistente"><h2>{visita.nombre}</h2><Feedback accion={accion}/>
      {recibo?<><p role="status">{'Estado recibido: '+recibo.estado}</p><code>{operacion}</code></>:<>
        {paso===0&&<><p>{visita.direccion} · {visita.distrito}</p><p>{ruta.nombre} · versión {ruta.version}</p><button type="button" onClick={()=>setPaso(1)}>Continuar</button></>}
        {paso===1&&<form onSubmit={e=>{e.preventDefault();setPaso(2);}}><label>Observación de la visita<textarea value={observacion} onChange={e=>setObservacion(e.target.value)} required/></label><button>Continuar</button></form>}
        {paso===2&&<form onSubmit={adjuntar}>{[['foto','Fotografía'],['firma','Firma manuscrita digitalizada']].map(([id,texto])=>archivos[id]?<p key={id}>{texto}: {archivos[id].nombre}</p>:<label key={id}>{texto}<input name={id} type="file" accept="image/png,image/jpeg,application/pdf" required/></label>)}<button disabled={accion.cargando}>Cargar evidencias y continuar</button></form>}
        {paso===3&&<><p>{observacion}</p><dl><dt>Fotografía</dt><dd>{archivos.foto.nombre}</dd><dt>Firma</dt><dd>{archivos.firma.nombre}</dd></dl><button type="button" onClick={confirmar} disabled={accion.cargando}>Confirmar inspección</button></>}
        {paso>0&&!borrador&&<button type="button" className="secundario" onClick={()=>setPaso(paso-1)} disabled={accion.cargando}>Anterior</button>}
      </>}
    </section></>;
}

export function Expediente({usuario,json,cargar,descargar}){
  const consulta=useDatos(()=>Promise.all([json('/prestadores/'+usuario.prestador_id),json('/inspecciones'),json('/subsanaciones')]));
  const accion=useAccion();
  const [operacion,setOperacion]=useState('');
  const [pruebasGuardadas,setPruebasGuardadas]=useState([]);

  function enviar(e){
    const formulario=e.currentTarget;
    const d=DatosFormulario(e);
    const archivos=d.getAll('archivos').filter(f=>f.size>0);
    accion.ejecutar(async()=>{
      const pruebas=[...pruebasGuardadas];
      if(archivos.length+pruebas.length>12)throw Error('Adjunta hasta doce archivos.');
      formulario.elements.archivos.value='';
      for(const archivo of archivos){
        const resultado=await cargar({archivo,prestador_id:usuario.prestador_id},'DESCARGO');
        pruebas.push(resultado.id);
        setPruebasGuardadas([...pruebas]);
      }
      const descargo=await json('/subsanaciones','POST',{operacion,texto:d.get('texto'),pruebas});
      setOperacion('');
      setPruebasGuardadas([]);
      await consulta.cargar();
      return descargo;
    },'Descargo recibido. Consulta el estado en el expediente.');
  }

  return <><div className="cabecera-vista"><div><p className="ceja">PORTAL DEL PRESTADOR</p><h1>Mi expediente de fiscalización</h1></div><button type="button" className="secundario" onClick={consulta.cargar}>Actualizar expediente</button></div><Feedback accion={accion}/>
    <Consulta estado={consulta}>{([local,actas,descargos])=><><section className="destacado"><div className="cabecera-vista"><div><h2>{local.nombre}</h2><p>{local.direccion} · {local.distrito}</p></div>{sello(local.formal?'Formalidad registrada':'Formalidad no registrada')}</div></section>
      <div className="panel-doble"><section><h2>Actas de fiscalización</h2>{actas.length?<ul className="lista-visitas">{actas.map(acta=><li key={acta.id}><div>{sello(acta.estado)}<p>{fecha(acta.fecha)}</p>{acta.formulario?.observacion&&<p>{acta.formulario.observacion}</p>}{acta.plazo&&<p>Plazo: {fecha(acta.plazo)}</p>}</div><div className="acciones">
        {acta.estado==='EMITIDA'&&<button type="button" className="secundario" disabled={accion.cargando} onClick={()=>accion.ejecutar(()=>descargar('/inspecciones/'+acta.operacion+'/acta','acta.pdf'),'Acta descargada.')}>Descargar acta</button>}
        {acta.estado==='EMITIDA'&&acta.plazo&&!descargos.some(x=>x.inspeccion_id===acta.id)&&<button type="button" disabled={accion.cargando} onClick={()=>{if(operacion!==acta.operacion)setPruebasGuardadas([]);setOperacion(acta.operacion);}}>Presentar descargo</button>}
      </div></li>)}</ul>:<p>No hay actas para este prestador.</p>}</section>
      <section><h2>Subsanaciones</h2>{descargos.length?<ul className="lista-visitas">{descargos.map(d=><li key={d.id}><div>{sello(d.decision??'En revisión')}{d.tardio&&<p>Recibido fuera de plazo</p>}<p>{d.texto}</p>{d.motivo&&<p>{d.motivo}</p>}</div></li>)}</ul>:<p>Sin descargos enviados.</p>}</section></div>
      {operacion&&<section className="asistente"><h2>Nuevo descargo</h2><form onSubmit={enviar}><label>Descargo<textarea name="texto" maxLength={4000} required/></label><label>Archivos de prueba<input name="archivos" type="file" accept="image/png,image/jpeg,application/pdf" multiple required={!pruebasGuardadas.length}/></label>{pruebasGuardadas.length>0&&<p>{pruebasGuardadas.length} archivos conservados. Si reintentas el envío, adjunta solo los archivos pendientes.</p>}<button disabled={accion.cargando}>Enviar descargo</button></form></section>}
    </>}</Consulta></>;
}

export function Administracion({json,vista,ir}){
  const auditoria=vista==='auditoria';
  const consulta=useDatos(()=>json(auditoria?'/auditoria':'/usuarios'));
  const padron=useDatos(()=>auditoria?Promise.resolve([]):json('/prestadores'));
  const accion=useAccion();
  const [filtro,setFiltro]=useState('');
  const [seleccion,setSeleccion]=useState(null);
  const [alta,setAlta]=useState(false);
  const [rolAlta,setRolAlta]=useState('INSPECTOR');
  const [mostrarAudit,setMostrarAudit]=useState(false);
  const listaRoles=Object.entries(roles);

  function crear(e){
    const datos=Object.fromEntries(DatosFormulario(e));
    if(!datos.prestador_id)delete datos.prestador_id;
    accion.ejecutar(async()=>{await json('/usuarios','POST',datos);setAlta(false);await consulta.cargar();},'Cuenta creada.');
  }

  function actualizar(e){
    const d=DatosFormulario(e);
    accion.ejecutar(async()=>{await json('/usuarios/'+seleccion.id,'PATCH',{rol:d.get('rol'),activo:d.get('activo')==='true'});setSeleccion(null);await consulta.cargar();},'Cuenta actualizada.');
  }

  return <>
    <div className="cabecera-vista"><div><p className="ceja">SEGURIDAD INSTITUCIONAL</p><h1>{auditoria?'Auditoría':'Usuarios'}</h1><p>Gestión de identidades, roles y bitácora del sistema.</p></div><div className="acciones">
      {auditoria?<button type="button" onClick={()=>{setMostrarAudit(true);consulta.cargar();}}>Consultar bitácora</button>:<><button type="button" className="secundario" onClick={consulta.cargar}>Listar usuarios</button><button type="button" onClick={()=>{setAlta(!alta);setSeleccion(null);}}>+ Crear usuario</button></>}
    </div></div><Feedback accion={accion}/>
    {!auditoria&&<div className="metricas"><article><strong>{consulta.datos?.length??'—'}</strong>Cuentas registradas</article><article><strong>{consulta.datos?.filter(u=>u.activo).length??'—'}</strong>Cuentas activas</article><article><strong>{listaRoles.length}</strong>Roles del sistema</article></div>}
    {(alta||seleccion)&&!auditoria&&<section className="asistente"><h2>{alta?'Crear usuario':'Modificar cuenta'}</h2>
      {alta?<form onSubmit={crear}><div className="dividir"><label>Nombre<input name="nombre" required/></label><label>Correo<input name="email" type="email" required/></label></div><label>Contraseña<input name="clave" type="password" minLength={12} required/></label><label>Rol<select name="rol" value={rolAlta} onChange={e=>setRolAlta(e.target.value)}>{listaRoles.map(([id,nombre])=><option value={id} key={id}>{nombre}</option>)}</select></label>
      {rolAlta==='PRESTADOR'&&<><label>Establecimiento<select name="prestador_id" required><option value="">Selecciona un establecimiento</option>{padron.datos?.map(p=><option value={p.id} key={p.id}>{p.nombre}</option>)}</select></label>{padron.error&&<p role="alert">{padron.error}</p>}</>}<button disabled={accion.cargando}>Guardar usuario</button></form>:
      <form key={seleccion.id} onSubmit={actualizar}><p>{seleccion.nombre} · {seleccion.email}</p><label>Rol<select name="rol" defaultValue={seleccion.rol}>{listaRoles.filter(([id])=>id!=='PRESTADOR'||seleccion.prestador_id).map(([id,nombre])=><option value={id} key={id}>{nombre}</option>)}</select></label><label>Estado<select name="activo" defaultValue={String(seleccion.activo)}><option value="true">Activo</option><option value="false">Inactivo</option></select></label><button disabled={accion.cargando}>Guardar cambios</button></form>}
    </section>}
    <section aria-label={auditoria?'Resultado':undefined}><div className="cabecera-vista"><h2>{auditoria?'Bitácora de eventos':'Cuentas institucionales'}</h2><button type="button" className="secundario" onClick={()=>ir(auditoria?'usuarios':'auditoria')}>{auditoria?'Ver usuarios':'Ver bitácora'}</button></div>
      <label>{auditoria?'Filtrar eventos':'Buscar usuario'}<input type="search" value={filtro} onChange={e=>setFiltro(e.target.value)} placeholder={auditoria?'Acción, recurso o actor':'Nombre, correo o rol'}/></label>
      {(!auditoria||mostrarAudit||consulta.datos)&&<Consulta estado={consulta}>{registros=>{
        const filas=registros.filter(r=>(auditoria?[r.accion,r.recurso,r.actor]:[r.nombre,r.email,r.rol]).some(s=>String(s??'').toLowerCase().includes(filtro.trim().toLowerCase())));
        return filas.length?<Tabla filas={filas} columnas={auditoria?[['Acción','accion'],['Recurso','recurso'],['Actor','actor'],['Fecha',r=>fecha(r.fecha)]]:[['Nombre','nombre'],['Correo','email'],['Rol',r=>roles[r.rol]??r.rol],['Estado',r=>sello(r.activo?'Activo':'Inactivo')],['Acción',r=><button type="button" className="secundario" aria-label={'Editar a '+r.nombre} onClick={()=>{setSeleccion(r);setAlta(false);}}>Editar</button>]]}/>:<p>Sin coincidencias.</p>;
      }}</Consulta>}
    </section>
    {!auditoria&&<section><h2>Roles institucionales</h2><ul className="roles">{listaRoles.map(([id,nombre])=><li key={id}>{nombre}</li>)}</ul></section>}
  </>;
}
