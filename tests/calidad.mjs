import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import pg from 'pg';

const clave=process.env.ADMIN_PASSWORD, id=process.env.PRESTADOR_ID;
if(!id||!clave||!process.env.JWT_SECRET)throw Error('Falta configuración de laboratorio');
const db=new pg.Client({connectionString:process.env.DATABASE_URL??'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur'});
const verificarPuerto=async puerto=>{
  const control=createServer();
  await new Promise((resolve,reject)=>control.once('error',reject).listen(puerto,'127.0.0.1',resolve));
  await new Promise(resolve=>control.close(resolve));
};
const origen=puerto=>'http://127.0.0.1:'+puerto;
const api='/api/v1';
const esperar=async puerto=>{
  for(let n=0;n<60;n++){
    try{if((await fetch(origen(puerto)+api+'/salud',{signal:AbortSignal.timeout(400)})).ok)return;}catch{}
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  throw Error('La instancia de laboratorio no arrancó en '+puerto);
};

const puertos=[3471,3472,3473];
for(const p of puertos)await verificarPuerto(p);
const procesos=[];
let puerta;
const evidencia={fecha:new Date().toISOString(),ensayos:{}};
const levantar=(puerto,redis)=>{
  const p=spawn(process.execPath,['dist/main.js'],{env:{...process.env,PORT:String(puerto),REDIS_URL:redis},stdio:'ignore',windowsHide:true});
  procesos.push(p);
  return p;
};
const terminar=async p=>{
  if(p.exitCode!==null||p.signalCode!==null)return;
  const salida=new Promise(resolve=>p.once('exit',resolve));
  p.kill();
  await salida;
};
try{
  await db.connect();
  const [primera,segunda]=puertos;
  const proceso=levantar(primera,'redis://127.0.0.1:56380');
  levantar(segunda,'redis://127.0.0.1:56381');
  await Promise.all([esperar(primera),esperar(segunda)]);
  const qr=api+'/publico/qr/'+id;
  const anterior=await fetch(origen(primera)+qr);
  const anteriorCaliente=await fetch(origen(primera)+qr);
  assert.equal(anterior.status,200);
  assert.equal(anteriorCaliente.headers.get('x-sifitur-cache'),'ACIERTO');
  const sinCache=await fetch(origen(segunda)+qr);
  assert.equal(sinCache.headers.get('x-sifitur-cache'),'SIN_REDIS');
  assert.equal(sinCache.status,200);
  assert.deepEqual(await sinCache.json(),await anterior.json());
  evidencia.ensayos['EQ-10']={acierto:anteriorCaliente.headers.get('x-sifitur-cache'),contingencia:sinCache.headers.get('x-sifitur-cache'),status:sinCache.status};
  let turno=0;
  puerta=createServer(async (req,res)=>{
    const preferido=turno++%2===0?[primera,segunda]:[segunda,primera];
    const partes=[];
    for await(const parte of req)partes.push(parte);
    const tipo=req.headers['content-type'];
    const autorizacion=req.headers.authorization;
    for(const puerto of preferido){
      try{
        const respuesta=await fetch(origen(puerto)+req.url,{method:req.method,headers:{...(tipo&&{'content-type':tipo}),...(autorizacion&&{authorization:autorizacion})},body:partes.length?Buffer.concat(partes):undefined,signal:AbortSignal.timeout(1200)});
        res.writeHead(respuesta.status,{'Content-Type':respuesta.headers.get('content-type')??'application/json','X-Instancia':String(puerto)});
        res.end(Buffer.from(await respuesta.arrayBuffer()));
        return;
      }catch{}
    }
    res.writeHead(502).end();
  });
  await new Promise(resolve=>puerta.listen(puertos[2],'127.0.0.1',resolve));
  const destino=origen(puertos[2]);
  const antes=[];
  for(let i=0;i<4;i++){
    const respuesta=await fetch(destino+qr);
    assert.equal(respuesta.status,200);
    antes.push(Number(respuesta.headers.get('x-instancia')));
  }
  assert.deepEqual([...new Set(antes)].sort(),[primera,segunda]);
  await terminar(proceso);
  const despues=[];
  for(let i=0;i<12;i++){
    const t=performance.now(),r=await fetch(destino+qr);
    despues.push({codigo:r.status,instancia:Number(r.headers.get('x-instancia')),ms:Math.round((performance.now()-t)*100)/100});
  }
  assert.ok(despues.every(x=>x.codigo===200&&x.instancia===segunda));
  const login=await fetch(destino+api+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@sifitur.test',clave})});
  assert.equal(login.status,201);
  evidencia.ensayos['EQ-02']={antes,despues,escrituraDeSesion:login.status};
  const plan=await db.query("EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT p.id,p.nombre FROM prestadores p WHERE p.id=$1 AND p.formal AND NOT EXISTS (SELECT 1 FROM documentos d WHERE d.prestador_id=p.id AND d.vence < CURRENT_DATE)",[id]);
  const base=await db.query("SELECT current_setting('server_version') version, pg_database_size(current_database())::int bytes, (SELECT count(*)::int FROM prestadores) prestadores, (SELECT count(*)::int FROM documentos) documentos");
  const tablas=await db.query("SELECT relname nombre, n_live_tup filas, pg_total_relation_size(relid)::int bytes FROM pg_stat_user_tables ORDER BY bytes DESC");
  const estado=await db.query("SELECT xact_commit,xact_rollback,blks_read,blks_hit FROM pg_stat_database WHERE datname=current_database()");
  evidencia.ensayos['BD']={base:base.rows[0],tablas:tablas.rows,estado:estado.rows[0],plan:plan.rows[0]['QUERY PLAN']};
  await writeFile('evidencias/sprint02/calidad-local.json',JSON.stringify(evidencia,null,2)+'\n');
  console.log('Contingencia Redis, dos instancias y análisis PostgreSQL verificados.');
}finally{
  puerta?.closeAllConnections();
  if(puerta)await new Promise(resolve=>puerta.close(resolve));
  await Promise.all(procesos.map(terminar));
  await db.end().catch(()=>{});
}
