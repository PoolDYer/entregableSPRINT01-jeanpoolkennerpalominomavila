import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';

const origen=__ENV.API_URL || 'http://127.0.0.1:3400';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origen)) throw new Error('Usa una API HTTP local');
const nominal=__ENV.MODO==='nominal';
const token=__ENV.TOKEN_COORDINADOR;
const id=__ENV.PRESTADOR_ID;

export const options=nominal ? {
  discardResponseBodies:true,
  scenarios:{
    calentamiento:{executor:'constant-arrival-rate',rate:20,timeUnit:'1s',duration:__ENV.CALENTAMIENTO||'5m',preAllocatedVUs:30,maxVUs:200},
    medicion:{executor:'constant-arrival-rate',rate:20,timeUnit:'1s',duration:__ENV.DURACION||'30m',startTime:__ENV.CALENTAMIENTO||'5m',preAllocatedVUs:30,maxVUs:200},
  },
  thresholds:{'http_req_duration{scenario:medicion,tipo:lectura}':['p(95)<200'],'http_req_duration{scenario:medicion,tipo:escritura}':['p(95)<250'],'http_req_failed{scenario:medicion}':['rate<0.01'],'dropped_iterations{scenario:medicion}':['count==0']},
  summaryTrendStats:['avg','med','p(90)','p(95)','p(99)','max'],
} : {
  discardResponseBodies:true,
  stages:[{duration:'15s',target:100},{duration:'20s',target:500},{duration:'20s',target:1000},{duration:'25s',target:2000},{duration:'15s',target:2000},{duration:'15s',target:0}],
  thresholds:{http_req_failed:['rate<0.01']},
  summaryTrendStats:['avg','med','p(90)','p(95)','p(99)','max'],
};

export default function(){
  if(nominal && exec.scenario.iterationInTest%20===19){
    const r=http.post(origen+'/api/v1/prestadores/'+id+'/documentos',JSON.stringify({tipo:'ITSE',numero:'CARGA',vence:'2030-06-20'}),{headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},tags:{tipo:'escritura'}});
    check(r,{'metadato registrado':r=>r.status===201});
  }else{
    const r=http.get(origen+'/api/v1/publico/qr/'+id,{tags:{tipo:'lectura'}});
    check(r,{'QR consultado':r=>r.status===200});
  }
  if(!nominal)sleep(1);
}
