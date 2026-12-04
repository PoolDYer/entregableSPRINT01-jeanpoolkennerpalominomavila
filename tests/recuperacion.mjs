import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash,randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { S3Client,HeadObjectCommand,CopyObjectCommand,GetObjectCommand,DeleteObjectCommand } from '@aws-sdk/client-s3';
import pg from 'pg';

const base=process.env.DATABASE_URL??'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur';
const url=new URL(base);
const hostLocal=(url)=>['localhost','127.0.0.1'].includes(url.hostname);
const baseLaboratorio=url.pathname.slice(1);
if(url.protocol!=='postgres:'||!hostLocal(url)||url.port!=='55433'||url.username!=='sifitur'||!/^sifitur(?:_[a-z0-9_]+)?$/.test(baseLaboratorio)){
  throw Error('Usa una base PostgreSQL del Compose local de SIFITUR');
}
const endpoint=new URL(process.env.S3_ENDPOINT??'http://127.0.0.1:54566');
if(endpoint.protocol!=='http:'||!hostLocal(endpoint)||endpoint.port!=='54566'){
  throw Error('Usa el servicio S3 del Compose local de SIFITUR');
}
const copia='copia_sdd_'+randomUUID().replaceAll('-','').slice(0,12);
const archivo='/tmp/'+copia+'.dump';
const docker=(...args)=>execFileSync('docker',['compose','-p','sifitur-sdd','exec','-T','postgres',...args],{encoding:'utf8',windowsHide:true});
const origen=new pg.Client({connectionString:base});
const urlCopia=new URL(base);urlCopia.pathname='/'+copia;
const destino=new pg.Client({connectionString:urlCopia.toString()});
const bucket=process.env.S3_BUCKET??'evidencias-sifitur';
const s3=new S3Client({
  region:process.env.S3_REGION??'us-east-1',
  endpoint:endpoint.origin,
  forcePathStyle:true,
  credentials:{accessKeyId:process.env.S3_ACCESS_KEY??'local',secretAccessKey:process.env.S3_SECRET_KEY??'local'},
});
const hash=datos=>createHash('sha256').update(datos).digest('hex');
const resultados=[];
let existeCopia=false;
let objetoPrueba, respaldoPrueba;
async function bytes(clave){return Buffer.from(await (await s3.send(new GetObjectCommand({Bucket:bucket,Key:clave}))).Body.transformToByteArray());}
const copiar=(origen,destino)=>s3.send(new CopyObjectCommand({Bucket:bucket,CopySource:bucket+'/'+origen,Key:destino,ServerSideEncryption:'AES256'}));
const borrar=Key=>s3.send(new DeleteObjectCommand({Bucket:bucket,Key}));
try {
  await origen.connect();
  const {rows:[acta]}=await origen.query("SELECT id,acta_objeto,acta_hash FROM inspecciones WHERE acta_objeto IS NOT NULL ORDER BY fecha DESC LIMIT 1");
  if(!acta)throw Error('Ejecuta el flujo integral antes de probar una restauración');
  const {rows:archivos}=await origen.query('SELECT tipo,objeto,sha256 FROM evidencias WHERE inspeccion_id=$1',[acta.id]);
  assert.ok(archivos.some(a=>a.tipo==='FOTO')&&archivos.some(a=>a.tipo==='FIRMA'));
  docker('pg_dump','-U','sifitur','-d',baseLaboratorio,'-Fc','-f',archivo);
  docker('createdb','-U','sifitur',copia); existeCopia=true;
  docker('pg_restore','-U','sifitur','-d',copia,'--no-owner',archivo);
  await destino.connect();
  const restaurada=await destino.query('SELECT id,acta_objeto,acta_hash FROM inspecciones WHERE id=$1',[acta.id]);
  assert.deepEqual(restaurada.rows,[acta]);
  assert.deepEqual((await destino.query('SELECT tipo,objeto,sha256 FROM evidencias WHERE inspeccion_id=$1 ORDER BY tipo,objeto',[acta.id])).rows,archivos.toSorted((a,b)=>a.tipo.localeCompare(b.tipo)||a.objeto.localeCompare(b.objeto)));
  for(const archivo of [...archivos,{tipo:'ACTA',objeto:acta.acta_objeto,sha256:acta.acta_hash}]){
    objetoPrueba=copia+'/original';
    respaldoPrueba=copia+'/respaldo';
    await copiar(archivo.objeto,objetoPrueba);
    await copiar(objetoPrueba,respaldoPrueba);
    await borrar(objetoPrueba);
    await assert.rejects(bytes(objetoPrueba));
    await copiar(respaldoPrueba,objetoPrueba);
    const restaurado=await bytes(objetoPrueba);
    assert.equal(hash(restaurado),archivo.sha256);
    const meta=await s3.send(new HeadObjectCommand({Bucket:bucket,Key:objetoPrueba}));
    assert.equal(meta.ServerSideEncryption,'AES256');
    resultados.push({tipo:archivo.tipo,bytes:restaurado.length,hashCoincide:true,algoritmoSolicitado:meta.ServerSideEncryption});
    await borrar(objetoPrueba);await borrar(respaldoPrueba);
  }
  const evidencia={fecha:new Date().toISOString(),estado:'aprobado',restauracionPostgreSQL:true,objetos:resultados,alcance:'Copias de laboratorio en una base separada y objetos temporales. AES256 es metadato de la interfaz S3 emulada.'};
  await writeFile('evidencias/sprint02/recuperacion.json',JSON.stringify(evidencia,null,2)+'\n');
  console.log(JSON.stringify(evidencia,null,2));
} finally {
  if(objetoPrueba)await borrar(objetoPrueba).catch(()=>{});
  if(respaldoPrueba)await borrar(respaldoPrueba).catch(()=>{});
  await destino.end().catch(()=>{});
  await origen.end().catch(()=>{});
  if(existeCopia)docker('dropdb','-U','sifitur',copia);
  docker('rm','-f',archivo);
  s3.destroy();
}
