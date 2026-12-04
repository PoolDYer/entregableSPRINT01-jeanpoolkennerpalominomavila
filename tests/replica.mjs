import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import pg from 'pg';

const primaria=new pg.Client({connectionString:'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur'});
const lectura='postgres://sifitur:desarrollo@127.0.0.1:55434/sifitur';
const replica=new pg.Client({connectionString:lectura});
const puerto='3480';
const base='http://127.0.0.1:'+puerto+'/api/v1';
const clave=process.env.ADMIN_PASSWORD;
if(!clave||!process.env.JWT_SECRET)throw Error('Configura credenciales explícitas de laboratorio');
let api,pausa=false;
const informe={fecha:new Date().toISOString(),estado:'aprobado'};
const esperar=async f=>{
  for(let n=0;n<70;n++){
    try{const r=await f();if(r)return r;}catch{}
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  throw Error('Tiempo de espera agotado');
};
async function post(ruta,datos,token){
  const r=await fetch(base+ruta,{method:'POST',headers:{'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token})},body:JSON.stringify(datos)});
  if(r.status!==201)throw Error(ruta+': '+r.status);
  return r.json();
}
try {
  await primaria.connect();await replica.connect();
  assert.equal((await replica.query('SELECT pg_is_in_recovery() AS standby')).rows[0].standby,true);
  await assert.rejects(replica.query('INSERT INTO revision_publica DEFAULT VALUES'),/read-only|recovery/);
  api=spawn(process.execPath,['dist/main.js'],{env:{...process.env,PORT:puerto,DB_LECTURA_URL:lectura,REDIS_URL:'redis://127.0.0.1:56381'},stdio:'ignore',windowsHide:true});
  await esperar(async()=>api.exitCode===null&&(await fetch(base+'/salud')).ok);
  const {acceso}=await post('/auth/login',{email:'carga@sifitur.test',clave});
  const sufijo=randomUUID().slice(0,8);
  const local=await post('/prestadores',{ruc:String(20200000000+parseInt(sufijo,16)%90000000),razon:'Ensayo de réplica',nombre:'Réplica '+sufijo,correo:'replica@sifitur.test',categoria:'Hospedaje',direccion:'Huamanga',distrito:'Ayacucho',latitud:-13.15,longitud:-74.21},acceso);
  for(const tipo of ['LICENCIA','ITSE','REGISTRO'])await post('/prestadores/'+local.id+'/documentos',{tipo,numero:sufijo,vence:'2030-05-01'},acceso);
  await post('/prestadores/'+local.id+'/formalidad',{formal:true},acceso);
  await esperar(async()=> (await replica.query('SELECT formal FROM prestadores WHERE id=$1',[local.id])).rows[0]?.formal);
  const qr=base+'/publico/qr/'+local.id;
  const antes=await fetch(qr);assert.equal(antes.status,200);await antes.arrayBuffer();
  await replica.query('SELECT pg_wal_replay_pause()');pausa=true;
  await esperar(async()=> (await replica.query('SELECT pg_get_wal_replay_pause_state() estado')).rows[0].estado==='paused');
  await post('/prestadores/'+local.id+'/formalidad',{formal:false},acceso);
  assert.equal((await replica.query('SELECT formal FROM prestadores WHERE id=$1',[local.id])).rows[0].formal,true);
  const despues=await fetch(qr);
  assert.equal(despues.status,404);await despues.arrayBuffer();
  await replica.query('SELECT pg_wal_replay_resume()');pausa=false;
  await esperar(async()=> (await replica.query('SELECT formal FROM prestadores WHERE id=$1',[local.id])).rows[0]?.formal===false);
  Object.assign(informe,{standby:true,escriturasEnReplica:'rechazadas',antes:antes.status,replicaAtrasada:true,despues:despues.status,reproduccionRecuperada:true});
  console.log(JSON.stringify(informe,null,2));
  await writeFile('evidencias/sprint02/replica.json',JSON.stringify(informe,null,2)+'\n');
} finally {
  if(pausa)await replica.query('SELECT pg_wal_replay_resume()').catch(()=>{});
  if(api&&api.exitCode===null){const salida=new Promise(resolve=>api.once('exit',resolve));api.kill();await salida;}
  await replica.end().catch(()=>{});
  await primaria.end().catch(()=>{});
}
