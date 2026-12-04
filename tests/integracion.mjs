import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import pg from 'pg';

const origen=process.env.API_URL??'http://127.0.0.1:3400';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origen))throw new Error('La verificación exige una API local de laboratorio');
const clave=process.env.ADMIN_PASSWORD;
if(!clave)throw new Error('Configura ADMIN_PASSWORD');
const caso=randomUUID().slice(0,8);
const informe=[];
const falloEntrega=process.env.PRUEBA_RECUPERACION==='1';
let trabajador;
const db=new pg.Client({connectionString:process.env.DATABASE_URL??'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur'});
const sha=b=>createHash('sha256').update(b).digest('hex');
const gif=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWioAAAAASUVORK5CYII=','base64');
const mail=process.env.MAILPIT_URL??'http://127.0.0.1:58025';
async function api(ruta,{token,metodo='GET',datos,esperado=200,binario=false}={}){
  const cabeceras=new Headers();
  if(token)cabeceras.set('Authorization','Bearer '+token);
  if(datos && !(datos instanceof FormData))cabeceras.set('Content-Type','application/json');
  const r=await fetch(origen+'/api/v1'+ruta,{method:metodo,headers:cabeceras,body:datos instanceof FormData?datos:datos?JSON.stringify(datos):undefined,signal:AbortSignal.timeout(6000)});
  if(r.status!==esperado)throw new Error(metodo+' '+ruta+' esperaba '+esperado+', recibió '+r.status+' '+(await r.text()).slice(0,320));
  return {dato:binario?Buffer.from(await r.arrayBuffer()):await r.json(),r};
}
const post=async(ruta,datos,token,esperado=201)=>(await api(ruta,{metodo:'POST',datos,token,esperado})).dato;
const login=(email,password=clave)=>post('/auth/login',{email,clave:password});
const escenario=(id,resultado)=>informe.push({id,resultado});
async function cuenta(rol,admin,prestador_id){
  const email=rol.toLowerCase()+'-'+caso+'-'+randomUUID().slice(0,6)+'@sifitur.test';
  const u=await post('/usuarios',{email,nombre:rol+' '+caso,clave,rol,prestador_id},admin);
  return {...await login(email),id:u.id,email};
}
async function subir(token,prestador_id,tipo,incorrecto=false){
  const f=new FormData();f.append('prestador_id',prestador_id);f.append('tipo',tipo);f.append('sha256',incorrecto?'0'.repeat(64):sha(gif));f.append('archivo',new Blob([gif],{type:'image/png'}),'original.png');
  return post('/evidencias',f,token,incorrecto?422:201);
}
async function esperar(accion,limite=35){
  for(let i=0;i<limite;i++){const r=await accion();if(r)return r;await new Promise(resolve=>setTimeout(resolve,350));}
  throw new Error('Tiempo de espera agotado');
}
async function mensajes(email,asunto){
  const res=await fetch(mail+'/api/v1/messages?limit=100');
  const j=await res.json();
  return j.messages.find(m=>m.Subject===asunto&&m.To.some(r=>r.Address===email));
}

await db.connect();
try{
  const admin=(await login('admin@sifitur.test')).acceso;
  const coord=await cuenta('COORDINADOR',admin),insp=await cuenta('INSPECTOR',admin);
  const renovada=await post('/auth/refresh',{renovacion:coord.renovacion});
  await post('/auth/refresh',{renovacion:coord.renovacion},undefined,401);
  const c=renovada.acceso;
  await api('/usuarios',{esperado:401});
  await api('/usuarios',{token:insp.acceso,esperado:403});
  await post('/auth/login',{email:coord.email,clave:'incorrecta'},undefined,401);
  const mailTitular='titular-'+caso+'@sifitur.test';
  const datos={ruc:String(20_000_000_000+parseInt(caso,16)%999_999_999),razon:'Razón de laboratorio',nombre:'Local '+caso,correo:mailTitular,categoria:'Hospedaje',direccion:'Centro histórico',distrito:'Ayacucho',latitud:-13.16,longitud:-74.22};
  const p=await post('/prestadores',datos,c);
  assert.equal(p.verificacion,'PENDIENTE');
  const segundo=await post('/prestadores',{...datos,nombre:'Otro '+caso},c);
  const mod=await api('/prestadores/'+segundo.id,{metodo:'PATCH',datos:{...datos,nombre:'Actualizado '+caso},token:c});
  assert.equal(mod.dato.nombre,'Actualizado '+caso);
  assert.equal((await db.query('SELECT count(*)::int n FROM prestador_historial WHERE prestador_id=$1',[segundo.id])).rows[0].n,1);
  const riesgo = (await api('/prestadores/'+p.id+'/riesgo',{token:c})).dato;
  assert.equal(riesgo.nivel,'PENDIENTE');
  assert.equal(new Date(riesgo.fecha_evaluacion).toISOString(), riesgo.fecha_evaluacion);
  const titular=await cuenta('PRESTADOR',admin,p.id),otro=await cuenta('PRESTADOR',admin,segundo.id);
  await api('/prestadores/'+p.id,{token:otro.acceso,esperado:403});
  const rec=await post('/auth/recuperar',{email:titular.email});
  assert.deepEqual(await post('/auth/recuperar',{email:'nunca-existe@sifitur.test'}),rec);
  const mensaje=await esperar(()=>mensajes(titular.email,'Restablecimiento de SIFITUR'));
  const msg=await (await fetch(mail+'/api/v1/message/'+mensaje.ID)).json();
  const codigo=msg.Text.match(/recuperacion=([a-f0-9]{64})/)?.[1];
  assert.ok(codigo);
  await post('/auth/restablecer',{token:codigo,clave});
  await post('/auth/restablecer',{token:codigo,clave},undefined,400);
  await api('/auth/perfil',{token:titular.acceso,esperado:401});
  const t=(await login(titular.email)).acceso;
  escenario('EQ-05','RBAC, titularidad, rotación y recuperación de un uso');
  escenario('EQ-11','Sin verificador institucional el padrón queda pendiente');
  for(const tipo of ['LICENCIA','ITSE','REGISTRO'])await post('/prestadores/'+p.id+'/documentos',{tipo,numero:caso,vence:'2030-06-20'},c);
  await post('/prestadores/'+p.id+'/formalidad',{formal:true},c);
  const qr='/publico/qr/'+p.id;
  assert.equal((await api(qr)).dato.nombre,datos.nombre);
  const caliente=await esperar(async()=>{const lectura=await api(qr);return lectura.r.headers.get('x-sifitur-cache')==='ACIERTO'&&lectura;});
  assert.ok(!('correo' in caliente.dato));
  await post('/prestadores/'+p.id+'/formalidad',{formal:false},c);
  await api(qr,{esperado:404});
  escenario('EQ-10','Acierto de Redis, proyección mínima y revocación inmediata');
  const minutos=Date.now();
  const o=await post('/operativos',{nombre:'Inspecciones '+caso,inicio:new Date(minutos-60_000).toISOString(),fin:new Date(minutos+3600_000).toISOString(),poligono:{type:'Polygon',coordinates:[[[-74,-13],[-74.5,-13],[-74,-13.5],[-74,-13]]]}},c);
  const ruta=await post('/operativos/'+o.id+'/rutas',{inspector:insp.id,prestadores:[p.id],version:0},c);
  await post('/operativos/'+o.id+'/rutas',{inspector:insp.id,prestadores:[p.id],version:0},c,409);
  assert.ok((await api('/rutas/mias',{token:insp.acceso})).dato.some(r=>r.id===ruta.id));
  await subir(insp.acceso,p.id,'FOTO',true);
  const foto=await subir(insp.acceso,p.id,'FOTO'),firma=await subir(insp.acceso,p.id,'FIRMA');
  const ficha={operacion:randomUUID(),prestador_id:p.id,ruta_id:ruta.id,version:1,formulario:{observacion:'Prueba integral '+caso},foto:foto.id,firma:firma.id};
  const borrador=await post('/inspecciones',ficha,insp.acceso);
  const consulta='/inspecciones/'+ficha.operacion;
  assert.equal((await api(consulta,{token:insp.acceso})).dato.estado,'BORRADOR');
  await api(consulta,{token:t,esperado:403});
  const pares=await Promise.all([post(consulta+'/confirmar',ficha,insp.acceso),post(consulta+'/confirmar',ficha,insp.acceso)]);
  assert.deepEqual(pares.map(i=>i.id),[borrador.id,borrador.id]);
  await post(consulta+'/confirmar',{...ficha,formulario:{observacion:'distinta'}},insp.acceso,409);
  if(falloEntrega){
    const pendiente=await db.query("SELECT publicada,procesada FROM outbox WHERE recurso=$1 AND tipo='EMITIR'",[borrador.id]);
    assert.deepEqual(pendiente.rows,[{publicada:null,procesada:null}]);
    trabajador=spawn(process.execPath,['dist/worker.js'],{env:{...process.env,SMTP_PORT:'1'},stdio:'ignore',windowsHide:true});
  }
  const emitida=await esperar(async()=>{const {dato}=await api(consulta,{token:t});return dato.estado==='EMITIDA'&&dato;},80);
  const pdf=(await api(consulta+'/acta',{token:t,binario:true})).dato;
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.equal(sha(pdf),emitida.acta_hash);
  if(falloEntrega){
    const agotado=await esperar(async()=> (await db.query("SELECT intentos FROM outbox WHERE recurso=$1 AND tipo='AVISAR' AND agota IS NOT NULL",[borrador.id])).rows[0],100);
    assert.equal(agotado.intentos,3);
    assert.equal((await api(consulta,{token:t})).dato.estado,'EMITIDA');
    escenario('EQ-04/EQ-11','T1 duradero sin trabajador; recuperación, tres intentos SMTP y acta conservada');
  }else{
    await esperar(()=>mensajes(mailTitular,'Acta de fiscalización SIFITUR'),80);
    escenario('EQ-04','Confirmación concurrente, emisión asíncrona, hash y entrega comprobados');
  }
  await post(consulta+'/plazo',{plazo:new Date(minutos-60_000).toISOString()},c);
  const prueba=await subir(t,p.id,'DESCARGO');
  await post('/subsanaciones',{operacion:ficha.operacion,texto:'Motivo del descargo',pruebas:[prueba.id]},otro.acceso,403);
  const d=await post('/subsanaciones',{operacion:ficha.operacion,texto:'Motivo del descargo',pruebas:[prueba.id]},t);
  assert.equal(d.tardio,true);
  await post('/subsanaciones/'+d.id+'/evaluar',{decision:'SUBSANADO',motivo:'Evaluado para laboratorio'},c);
  await post('/subsanaciones/'+d.id+'/evaluar',{decision:'RECHAZADO',motivo:'Repetición'},c,409);
  const indicadores=(await api('/indicadores?distrito=Ayacucho',{token:c})).dato;
  assert.ok(indicadores.visitados>=1&&indicadores.geojson.features.length>=1);
  for(const formato of ['geojson','xlsx','pdf']) assert.ok((await api('/indicadores/exportar/'+formato,{token:c,binario:true})).dato.length>50);
  assert.equal((await db.query("SELECT count(*)::int n FROM auditoria WHERE recurso=$1 AND accion='INSPECCION_CONFIRMADA'",[emitida.id])).rows[0].n,1);
  await assert.rejects(db.query('UPDATE auditoria SET accion=accion WHERE id<0'),/solo admite anexos/);
  await assert.rejects(db.query('DELETE FROM auditoria WHERE id<0'),/solo admite anexos/);
  escenario('EQ-07','Una auditoría de confirmación y trigger rechaza UPDATE/DELETE');
  await post(consulta+'/anular',{motivo:'Comprobación de anulación'},c);
  await api(consulta+'/acta',{token:t,esperado:404});
  const openapi=await (await fetch(origen+'/docs-json')).json();
  assert.ok(openapi.paths['/api/v1/inspecciones/{operacion}/confirmar']);
  assert.ok(openapi.paths['/api/v1/publico/qr/{id}']);
  for(const [ruta,operaciones] of Object.entries(openapi.paths)){
    for(const [metodo,detalle] of Object.entries(operaciones)){
      if(['post','patch','put'].includes(metodo))assert.ok(detalle.requestBody?.content, 'Contrato de entrada ausente: '+metodo+' '+ruta);
    }
  }
  const rutas=Object.keys(openapi.paths).length;
  if(process.env.GUARDAR_EVIDENCIA==='1'){
    await writeFile(falloEntrega?'evidencias/sprint02/recuperacion-trabajador.json':'evidencias/sprint02/integracion.json',JSON.stringify({fecha:new Date().toISOString(),caso,escenarios:informe,rutas,estado:'aprobado'},null,2)+'\n');
    await writeFile('evidencias/sprint02/openapi.json',JSON.stringify(openapi,null,2)+'\n');
  }
  console.log(JSON.stringify({estado:'aprobado',rutas,escenarios:informe},null,2));
}finally{
  if(trabajador&&trabajador.exitCode===null){const salida=new Promise(resolve=>trabajador.once('exit',resolve));trabajador.kill();await salida;}
  await db.end();
}
