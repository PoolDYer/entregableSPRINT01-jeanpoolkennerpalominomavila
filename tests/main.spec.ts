import { INestApplication } from '@nestjs/common';
import { iniciar } from '../src/main';

describe('arranque de la API', () => {
  let app: INestApplication;
  const anterior = {
    PORT: process.env.PORT, WEB_URL: process.env.WEB_URL,
    PUBLIC_URL: process.env.PUBLIC_URL, VERIFICACION_URL: process.env.VERIFICACION_URL,
  };

  beforeAll(async () => {
    process.env.PORT = '0';
    process.env.WEB_URL = 'http://127.0.0.1:15173';
    process.env.PUBLIC_URL = 'http://127.0.0.1:13200';
    delete process.env.VERIFICACION_URL;
    app = await iniciar();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    for (const [key, value] of Object.entries(anterior)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });

  it('publica salud y Swagger y configura las rutas de la API', async () => {
    const base = await app.getUrl();
    const salud = await fetch(base + '/api/v1/salud');
    expect(salud.status).toBe(200);
    await expect(salud.json()).resolves.toEqual({ estado: 'operativo' });
    const swagger = await fetch(base + '/docs');
    expect(swagger.status).toBe(200);
    const cors = await fetch(base + '/api/v1/salud', { headers: { Origin: 'http://127.0.0.1:15173' } });
    expect(cors.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:15173');
  });

  it('usa los orígenes locales predeterminados cuando no se configuran', async () => {
    const web = process.env.WEB_URL, publico = process.env.PUBLIC_URL, puerto = process.env.PORT;
    delete process.env.WEB_URL; delete process.env.PUBLIC_URL; process.env.PORT = '0';
    const local = await iniciar();
    try {
      const base = await local.getUrl();
      const respuesta = await fetch(base + '/api/v1/salud', { headers: { Origin: 'http://localhost:5173' } });
      expect(respuesta.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    } finally {
      await local.close();
      if (web === undefined) delete process.env.WEB_URL; else process.env.WEB_URL = web;
      if (publico === undefined) delete process.env.PUBLIC_URL; else process.env.PUBLIC_URL = publico;
      if (puerto === undefined) delete process.env.PORT; else process.env.PORT = puerto;
    }
  }, 30_000);
});
