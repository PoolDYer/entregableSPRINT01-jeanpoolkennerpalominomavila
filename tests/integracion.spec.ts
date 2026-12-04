import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import { Auditoria } from '../src/modules/auditoria/auditoria.module';
import { CachePublica } from '../src/modules/consulta/infraestructura/cache';
import { Identidad } from '../src/modules/identidad/identidad.module';
import { iniciar } from '../src/main';
import { Padron } from '../src/modules/padron/padron.module';
import { BaseDatos } from '../src/infra/db';
import { diaLima,sumarDias } from '../src/infra/calendario';

const ejecutar=promisify(execFile);
const integrar=process.env.JEST_INTEGRACION==='1'?describe:describe.skip;
integrar('SIFITUR con servicios de laboratorio',()=>{
  let app:INestApplication;
  let api:string;
  beforeAll(async()=>{
    process.env.PORT='0';
    app=await iniciar();
    api=await app.getUrl();
  },25_000);
  afterAll(async()=>{await app?.close();});

  it('recorre API, custodia, trabajador y correo con persistencia real',async()=>{
    const resultado=await ejecutar(process.execPath,['tests/integracion.mjs'],{
      env:{...process.env,API_URL:api},
    });
    expect(JSON.parse(resultado.stdout)).toMatchObject({estado:'aprobado'});
  },100_000);

  it('registra exactamente un evento por alta y otro por cambio de cuenta', async () => {
    const db = app.get(BaseDatos);
    const identidad = app.get(Identidad);
    const email = 'sdd-eventos-' + randomUUID() + '@sifitur.test';
    const contexto = {actor:null, origen:'prueba de integración', correlacion:randomUUID()};
    const cuenta = await identidad.crear(
      {email, nombre:'Cuenta de auditoría', rol:'INSPECTOR', clave:'Solo-Laboratorio-2026'},
      contexto,
    );
    expect(cuenta).toBeDefined();
    await identidad.cambiar(cuenta!.id, {activo:false}, contexto);
    const eventos = await db.filas(
      'SELECT accion,correlacion FROM auditoria WHERE recurso=$1 ORDER BY id',
      [cuenta!.id],
    );
    expect(eventos).toEqual(['USUARIO_CREADO','USUARIO_ACTUALIZADO'].map(
      accion => ({accion, correlacion:contexto.correlacion}),
    ));
  });

  it('revierte el alta de una cuenta cuando falla el evento de auditoría', async () => {
    const db = app.get(BaseDatos);
    const identidad = app.get(Identidad);
    const auditoria = app.get(Auditoria);
    const email = 'sdd-rollback-' + randomUUID() + '@sifitur.test';
    const fallo = jest.spyOn(auditoria, 'registrar').mockRejectedValueOnce(new Error('Fallo de auditoría simulado'));
    try {
      await expect(identidad.crear(
        {email, nombre:'Cuenta para reversión', rol:'INSPECTOR', clave:'Solo-Laboratorio-2026'},
        {actor:null, origen:'prueba de integración', correlacion:randomUUID()},
      )).rejects.toThrow('Fallo de auditoría simulado');
      expect(await db.una('SELECT id FROM usuarios WHERE email=$1', [email])).toBeUndefined();
      expect(fallo).toHaveBeenCalledTimes(1);
    } finally {
      fallo.mockRestore();
    }
  });

  it('configura el TTL y repone la proyección pública cuando vence', async () => {
    const redis = createClient({url:process.env.REDIS_URL || 'redis://127.0.0.1:56380'});
    const clave = 'sifitur:prueba-ttl:' + randomUUID();
    const cache = app.get(CachePublica);
    const construir = jest.fn().mockResolvedValueOnce('primera').mockResolvedValueOnce('segunda');
    await redis.connect();
    try {
      await expect(cache.leer(clave, construir)).resolves.toEqual({datos:'primera', cache:'FALLO'});
      const ttl = await redis.ttl(clave);
      expect(ttl).toBeGreaterThan(50);
      expect(ttl).toBeLessThanOrEqual(60);
      await expect(cache.leer(clave, construir)).resolves.toEqual({datos:'primera', cache:'ACIERTO'});
      await redis.pExpire(clave, 1);
      for (let i = 0; i < 10 && await redis.exists(clave); i++) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      expect(await redis.exists(clave)).toBe(0);
      await expect(cache.leer(clave, construir)).resolves.toEqual({datos:'segunda', cache:'FALLO'});
      expect(construir).toHaveBeenCalledTimes(2);
    } finally {
      await redis.del(clave);
      await redis.close();
    }
  });

  it('registra alertas idempotentes dentro del plazo y excluye el día 30',async()=>{
    const db=app.get(BaseDatos),padron=app.get(Padron);
    const siguiente=await db.una<{dia:string}>('SELECT (GREATEST(COALESCE(max(dia),$1::date),$1::date)+1)::text AS dia FROM revisiones',[diaLima()]);
    const dia=siguiente!.dia;
    const coord=await db.una<{id:string}>("SELECT id FROM usuarios WHERE activo AND rol='COORDINADOR' LIMIT 1");
    const local=await db.una<{id:string}>('SELECT id FROM prestadores ORDER BY actualizado DESC LIMIT 1');
    const lotes=await db.filas<{id:string}>(`
      INSERT INTO documentos(prestador_id,tipo,numero,vence)
      SELECT $1,'ITSE',gen_random_uuid()::text,v FROM unnest($2::date[]) AS f(v) RETURNING id
    `,[local!.id,[-1,0,29,30].map(d=>sumarDias(dia,d))]);
    await Promise.all([padron.revisar(dia),padron.revisar(dia)]);
    const avisos=await db.filas<{documento:string}>('SELECT documento FROM avisos WHERE destinatario=$1 AND documento=ANY($2::uuid[])',[coord!.id,lotes.map(l=>l.id)]);
    expect(avisos.map(a=>a.documento).sort()).toEqual([lotes[1].id,lotes[2].id].sort());
    expect((await db.una<{estado:string}>('SELECT estado FROM documentos WHERE id=$1',[lotes[0].id]))?.estado).toBe('VENCIDO');
  });
});
