import http from 'k6/http';
import { check } from 'k6';

const dominio = __ENV.SIFITUR_EVAL_DOMAIN;
const api = __ENV.API_URL;
if (!/^evaluacion\.[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(dominio ?? '') ||
    api !== `https://api.${dominio}`) {
  throw new Error('Indica la URL HTTPS y el dominio del entorno AWS de evaluación');
}

export const options = {
  discardResponseBodies: true,
  scenarios: {
    lectura: {
      executor: 'constant-arrival-rate',
      rate: 20,
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 20,
      maxVUs: 40,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    dropped_iterations: ['count==0'],
  },
};

export default function () {
  const respuesta = http.get(`${api}/api/v1/publico/directorio`);
  check(respuesta, { 'directorio responde 200': r => r.status === 200 });
}
