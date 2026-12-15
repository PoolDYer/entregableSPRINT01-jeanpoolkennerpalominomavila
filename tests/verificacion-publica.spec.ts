import { GET } from '../publico/app/verificar/route.js';

it.each([
  [' abc 1 ', '/qr/abc%201'],
  ['a/b?x', '/qr/a%2Fb%3Fx'],
  ['  ', '/#verificar'],
  ['..', '/#verificar'],
])('mantiene el origen público del QR para %p detrás del balanceador', (codigo, ruta) => {
  const nextUrl = new URL('https://0.0.0.0:3200/verificar');
  nextUrl.searchParams.set('codigo', codigo);
  const respuesta = GET({ nextUrl, url: nextUrl.href });
  expect(respuesta.status).toBe(307);
  expect(respuesta.headers.get('location')).toBe(ruta);
});
