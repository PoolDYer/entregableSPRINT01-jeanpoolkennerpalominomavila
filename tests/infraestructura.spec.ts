import { BadRequestException } from '@nestjs/common';
import { Pool } from 'pg';
import { z } from 'zod';
import { BaseDatos, urlBase } from '../src/infra/db';
import { completarDocumento } from '../src/infra/documentar';
import { Entrada, Validar } from '../src/infra/http';
import { ReplicaLectura } from '../src/infra/replica';
import { Auditoria as ServicioAuditoria, contexto } from '../src/modules/auditoria/aplicacion/auditoria';
import { PadronModule } from '../src/modules/padron/padron.module';
import { EvaluarRiesgo } from '../src/modules/riesgo/riesgo.module';

describe('Infraestructura de datos, validación y contrato', () => {
  it('construye contexto de auditoría y delega registro y consulta', async () => {
    const repo = { registrar: jest.fn(), listar: jest.fn(async () => [{ accion: 'ALTA' }]) };
    const servicio = new ServicioAuditoria(repo as never);
    expect(contexto({ usuario: { id: 'u1' }, ip: undefined, id: 'req-1' } as any)).toEqual({ actor: 'u1', origen: 'desconocido', correlacion: 'req-1' });
    await servicio.registrar({} as never, { actor: 'u1', origen: 'web', correlacion: 'c1' }, 'ALTA', 'p1');
    await servicio.registrar({} as never, { actor: null, origen: 'worker', correlacion: 'c2' }, 'CAMBIO', 'p1', { activo: true });
    await expect(servicio.listar()).resolves.toEqual([{ accion: 'ALTA' }]);
    expect(repo.registrar).toHaveBeenCalledTimes(2);
  });

  it('construye el evaluador de riesgo desde el proveedor del módulo', async () => {
    const proveedor = (Reflect.getMetadata('providers', PadronModule) as any[]).find(x => x.provide === EvaluarRiesgo);
    const evaluador: EvaluarRiesgo = proveedor.useFactory({ hechosRiesgo: async () => ({ vencidos: 0 }) }, () => undefined);
    await expect(evaluador.ejecutar('p1')).resolves.toMatchObject({ nivel: 'PENDIENTE' });
  });

  it('ejecuta consultas, transacciones y cierre del pool', async () => {
    const anterior = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    expect(urlBase()).toContain('127.0.0.1:55433');
    process.env.DATABASE_URL = 'postgres://prueba/db';
    expect(urlBase()).toBe('postgres://prueba/db');
    if (anterior === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = anterior;

    const db = new BaseDatos();
    const cx: any = { query: jest.fn(async () => ({ rows: [{ id: '1' }], rowCount: 1 })), release: jest.fn() };
    await expect(db.filas('SELECT 1', [], cx)).resolves.toEqual([{ id: '1' }]);
    await expect(db.una('SELECT 1', [], cx)).resolves.toEqual({ id: '1' });
    jest.spyOn(db.pool, 'query').mockResolvedValue({ rows: [{ id: '2' }], rowCount: 1 } as never);
    await expect(db.filas('SELECT 2')).resolves.toEqual([{ id: '2' }]);
    await expect(db.una('SELECT 2')).resolves.toEqual({ id: '2' });
    jest.spyOn(db.pool, 'connect').mockResolvedValue(cx as never);
    await expect(db.transaccion(async conexion => { await conexion.query('SELECT 1'); return 7; })).resolves.toBe(7);
    expect(cx.query).toHaveBeenCalledWith('BEGIN');
    expect(cx.query).toHaveBeenCalledWith('COMMIT');
    expect(cx.release).toHaveBeenCalled();
    const falla = new Error('rollback');
    cx.query.mockImplementationOnce(async () => ({ rows: [] })).mockImplementationOnce(async () => { throw falla; });
    await expect(db.transaccion(async conexion => { await conexion.query('SELECT 1'); })).rejects.toBe(falla);
    expect(cx.query).toHaveBeenCalledWith('ROLLBACK');
    jest.spyOn(db.pool, 'end').mockResolvedValue(undefined as never);
    await db.onModuleDestroy();
  });

  it('usa réplica opcional y cae a undefined ante atraso o error', async () => {
    const anterior = process.env.DB_LECTURA_URL;
    delete process.env.DB_LECTURA_URL;
    const ausente = new ReplicaLectura();
    await expect(ausente.leer('1', async () => 'leído')).resolves.toBeUndefined();
    await ausente.onModuleDestroy();
    process.env.DB_LECTURA_URL = 'postgres://replica/db';
    const replica = new ReplicaLectura() as any;
    const pool = replica.pool;
    jest.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ suficiente: false }] });
    await expect(replica.leer('2', async () => 'no')).resolves.toBeUndefined();
    jest.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ suficiente: true }] });
    await expect(replica.leer('2', async () => 'sí')).resolves.toBe('sí');
    jest.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ suficiente: true }] });
    await expect(replica.leer('2', async () => { throw new Error('caída'); })).resolves.toBeUndefined();
    jest.spyOn(pool, 'query').mockRejectedValueOnce(new Error('réplica caída'));
    await expect(replica.leer('2', async () => 'no')).resolves.toBeUndefined();
    jest.spyOn(pool, 'end').mockResolvedValue(undefined as never);
    await replica.onModuleDestroy();
    if (anterior === undefined) delete process.env.DB_LECTURA_URL; else process.env.DB_LECTURA_URL = anterior;
  });

  it('avisa cuando el pool de lectura emite un error fuera de una consulta', async () => {
    const env = jest.replaceProperty(process, 'env', { ...process.env, DB_LECTURA_URL: 'postgres://replica/db' });
    const replica = new ReplicaLectura() as any;
    const aviso = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      replica.pool.emit('error', new Error('conexión cerrada'));
      expect(aviso).toHaveBeenCalledWith('Réplica temporalmente no disponible', 'conexión cerrada');
    } finally {
      await replica.onModuleDestroy();
      aviso.mockRestore();
      env.restore();
    }
  });

  it('usa el modo de solo lectura de Neon y exige una revisión suficiente', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      DB_LECTURA_URL: 'postgres://neon-lectura.test/db',
      DB_LECTURA_MODO: 'solo-lectura',
      DB_LECTURA_TIMEOUT_MS: '2000',
    });
    const query = jest.spyOn(Pool.prototype, 'query')
      .mockResolvedValueOnce({ rows: [{ suficiente: false }] } as never)
      .mockResolvedValueOnce({ rows: [{ suficiente: true }] } as never);
    const consultar = jest.fn(async (pool: Pool) => {
      expect(pool).toMatchObject({ options: { connectionTimeoutMillis: 2000, query_timeout: 2000 } });
      return 'resultado';
    });
    const replica = new ReplicaLectura();
    try {
      await expect(replica.leer('7', consultar)).resolves.toBeUndefined();
      expect(consultar).not.toHaveBeenCalled();
      await expect(replica.leer('7', consultar)).resolves.toBe('resultado');
      expect(query).toHaveBeenCalledWith(expect.stringContaining("current_setting('transaction_read_only')"), ['7', true]);
    } finally {
      await replica.onModuleDestroy();
      query.mockRestore();
      env.restore();
    }
  });

  it('convierte esquemas Zod en validadores y documentación de errores', () => {
    const pipe = new Validar(z.object({ nombre: z.string().trim().min(1) }).strict());
    expect(pipe.transform({ nombre: '  SIFITUR  ' })).toEqual({ nombre: 'SIFITUR' });
    expect(() => pipe.transform({ nombre: 2 })).toThrow(BadRequestException);
    expect(() => pipe.transform({ nombre: 'x', extra: true })).toThrow(BadRequestException);
    const regla = new Validar(z.string().superRefine((_valor, contexto) => contexto.addIssue({ code: z.ZodIssueCode.custom, message: 'regla propia' })));
    expect(() => regla.transform('x')).toThrow(BadRequestException);
    const respuestaInvalida = () => new Validar(z.union([z.string(), z.number()])).transform(true);
    try { respuestaInvalida(); } catch (error) {
      expect((error as BadRequestException).getResponse()).toMatchObject({ message: ['Solicitud: Valor no válido'] });
    }
    class Controlador { crear(_entrada: unknown) {} }
    Entrada(z.object({ nombre: z.string() }))(Controlador.prototype, 'crear', 0);
    expect(() => Entrada(z.string())(Controlador.prototype, undefined, 0)).toThrow('método HTTP');
  });

  it('completa OpenAPI según ruta, método y estado', () => {
    const doc: any = { paths: {
      '/api/v1/salud': { get: { operationId: 'salud_ver', responses: { '200': { description: '' } }, tags: ['Sistema'] } },
      '/api/v1/usuarios': { post: { operationId: 'usuarios_crear', responses: {} } },
      '/api/v1/inspecciones/{operacion}/confirmar': { post: { responses: { '400': { description: 'Entrada inválida' } } } },
      '/api/v1/evidencias': { post: { responses: {} } },
      '/api/v1/otra/{id}': { get: { summary: 'Detalle', responses: { '200': { description: 'ok' } } } },
      '/api/v1/vacia': {},
    } };
    expect(completarDocumento(doc)).toBe(doc);
    expect(doc.paths['/api/v1/salud'].get.summary).toContain('Ver');
    expect(doc.paths['/api/v1/usuarios'].post.security).toBeDefined();
    expect(doc.paths['/api/v1/usuarios'].post.responses['409']).toBeDefined();
    expect(doc.paths['/api/v1/inspecciones/{operacion}/confirmar'].post.responses['422']).toBeDefined();
    expect(doc.paths['/api/v1/otra/{id}'].get.responses['404']).toBeDefined();
  });
});
