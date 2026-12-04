import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp,readFile,rm,rmdir,writeFile } from 'node:fs/promises';
import { createServer,request } from 'node:https';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir=await mkdtemp(path.join(tmpdir(),'sifitur-tls-'));
const clave=path.join(dir,'servidor.key'),cert=path.join(dir,'servidor.crt');
const openssl=process.env.OPENSSL??(process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl');
const backend=process.env.API_URL??'http://127.0.0.1:3400';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(backend))throw Error('Prueba permitida solo contra el laboratorio');
let servidor;
try{
  execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',clave,'-out',cert],{stdio:'ignore'});
  const ca=await readFile(cert);
  servidor=createServer({cert:ca,key:await readFile(clave),minVersion:'TLSv1.3'},async (req,res)=>{
    try{
      const upstream=await fetch(backend+req.url,{signal:AbortSignal.timeout(1500)});
      res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')??'application/json'});
      res.end(Buffer.from(await upstream.arrayBuffer()));
    }catch{res.writeHead(502).end();}
  });
  await new Promise((resolve,reject)=>servidor.once('error',reject).listen(0,'127.0.0.1',resolve));
  const ejecutar=(version,ruta)=>new Promise((resolve,reject)=>{
    const r=request({hostname:'127.0.0.1',port:servidor.address().port,path:ruta,ca,minVersion:version,maxVersion:version},res=>{
      const protocolo=res.socket.getProtocol();
      res.resume();res.on('end',()=>resolve({codigo:res.statusCode,protocolo}));
    });
    r.on('error',reject).end();
  });
  const autorizacion=await ejecutar('TLSv1.3','/api/v1/usuarios');
  assert.deepEqual(autorizacion,{codigo:401,protocolo:'TLSv1.3'});
  await assert.rejects(ejecutar('TLSv1.2','/api/v1/salud'));
  const evidencia={fecha:new Date().toISOString(),estado:'aprobado',tls13:autorizacion,tls12:'rechazado',entorno:'Proxy TLS de laboratorio, certificado temporal confiado explícitamente'};
  await writeFile('evidencias/sprint02/tls-local.json',JSON.stringify(evidencia,null,2)+'\n');
  console.log(evidencia);
} finally {
  servidor?.closeAllConnections();
  if(servidor)await new Promise(resolve=>servidor.close(resolve));
  await Promise.all([rm(clave,{force:true}),rm(cert,{force:true})]);
  await rmdir(dir);
}
