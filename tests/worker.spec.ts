import { EventEmitter } from 'node:events';
import { NestFactory } from '@nestjs/core';
import amqp from 'amqplib';
import { DespachoInspecciones, ProcesarActaCasoUso } from '../src/modules/inspecciones';
import { iniciar } from '../src/worker';

describe('worker de emisión y notificación', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('consume, reintenta, despacha y cierra ordenadamente', async () => {
    jest.useFakeTimers();
    const handlers: Record<string, (error?: Error) => unknown> = {};
    jest.spyOn(process, 'once').mockImplementation(((evento: string, listener: (error?: Error) => unknown) => {
      handlers[evento] = listener;
      return process;
    }) as never);
    const inspecciones = {
      reintentarTrabajo: jest.fn().mockResolvedValue(undefined),
      despacharTrabajos: jest.fn(async (publicar: (id: string) => Promise<void>) => publicar('t1')),
    };
    const emision = { procesar: jest.fn().mockResolvedValue(undefined) };
    const app = { get: jest.fn((token: unknown) => token === DespachoInspecciones ? inspecciones : emision), close: jest.fn().mockResolvedValue(undefined) };
    jest.spyOn(NestFactory, 'createApplicationContext').mockResolvedValue(app as never);
    let consumir: ((mensaje: any) => Promise<void>) | undefined;
    const canal = {
      assertQueue: jest.fn().mockResolvedValue(undefined), prefetch: jest.fn().mockResolvedValue(undefined),
      consume: jest.fn(async (_queue: string, callback: (mensaje: any) => Promise<void>) => { consumir = callback; }),
      ack: jest.fn(), nack: jest.fn(), sendToQueue: jest.fn(), waitForConfirms: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
    };
    const conexion = new EventEmitter() as any;
    conexion.createConfirmChannel = jest.fn().mockResolvedValue(canal);
    conexion.close = jest.fn().mockResolvedValue(undefined);
    jest.spyOn(amqp, 'connect').mockResolvedValue(conexion);

    const env = jest.replaceProperty(process, 'env', {
      ...process.env, AMQP_URL: 'amqps://rabbit.test/evaluacion', RABBITMQ_QUORUM: 'false',
    });
    try {
      await iniciar();
      expect(amqp.connect).toHaveBeenCalledWith('amqps://rabbit.test/evaluacion');
      expect(canal.assertQueue).toHaveBeenCalledWith('sifitur.trabajos', { durable: true });
    } finally {
      env.restore();
    }
    await consumir!(null);
    await consumir!({ content: Buffer.from('ok') });
    expect(canal.ack).toHaveBeenCalledTimes(1);

    emision.procesar.mockRejectedValueOnce(new Error('temporal'));
    await consumir!({ content: Buffer.from('retry') });
    expect(inspecciones.reintentarTrabajo).toHaveBeenCalledWith('retry', expect.any(Error));
    expect(canal.ack).toHaveBeenCalledTimes(2);

    emision.procesar.mockRejectedValueOnce(new Error('fallo'));
    inspecciones.reintentarTrabajo.mockRejectedValueOnce(new Error('sin DB'));
    await consumir!({ content: Buffer.from('nack') });
    expect(canal.nack).toHaveBeenCalledWith(expect.anything(), false, true);

    await jest.advanceTimersByTimeAsync(500);
    expect(inspecciones.despacharTrabajos).toHaveBeenCalled();
    expect(canal.sendToQueue).toHaveBeenCalledWith('sifitur.trabajos', Buffer.from('t1'), { persistent: true, messageId: 't1' });
    let confirmar!: () => void;
    canal.waitForConfirms.mockImplementationOnce(() => new Promise<void>(resolver => { confirmar = resolver; }));
    await jest.advanceTimersByTimeAsync(1000);
    expect(inspecciones.despacharTrabajos).toHaveBeenCalledTimes(2);
    confirmar();
    await jest.advanceTimersByTimeAsync(0);

    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    inspecciones.despacharTrabajos.mockRejectedValueOnce(new Error('no disponible'));
    await jest.advanceTimersByTimeAsync(500);
    await Promise.resolve();
    expect(errorLog).toHaveBeenCalledWith('Despacho pendiente', 'no disponible');
    conexion.emit('error', new Error('canal inestable'));
    expect(errorLog).toHaveBeenCalledWith('Error de RabbitMQ', 'canal inestable');

    await handlers.SIGINT();
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(canal.close).toHaveBeenCalled();
    expect(conexion.close).toHaveBeenCalled();
    expect(app.close).toHaveBeenCalled();
  });

  function montarConexion() {
    const app = { get: jest.fn((token: unknown) => token === DespachoInspecciones ? { reintentarTrabajo: jest.fn(), despacharTrabajos: jest.fn() } : { procesar: jest.fn() }), close: jest.fn().mockResolvedValue(undefined) };
    jest.spyOn(NestFactory, 'createApplicationContext').mockResolvedValue(app as never);
    const canal = { assertQueue: jest.fn(), prefetch: jest.fn(), consume: jest.fn(), ack: jest.fn(), nack: jest.fn(), sendToQueue: jest.fn(), waitForConfirms: jest.fn(), close: jest.fn() };
    const conexion = new EventEmitter() as any;
    conexion.createConfirmChannel = jest.fn().mockResolvedValue(canal);
    conexion.close = jest.fn();
    const connectSpy = jest.spyOn(amqp, 'connect').mockResolvedValue(conexion);
    return { app, canal, conexion, connectSpy };
  }

  it('libera el contexto cuando RabbitMQ cierra la conexión', async () => {
    const { app, canal, conexion } = montarConexion();
    const anterior = process.exitCode;
    const env = jest.replaceProperty(process, 'env', { ...process.env, RABBITMQ_QUORUM: 'true' });
    try {
      await iniciar();
      expect(canal.assertQueue).toHaveBeenCalledWith('sifitur.trabajos', { durable: true, arguments: { 'x-queue-type': 'quorum' } });
      conexion.emit('close');
      await Promise.resolve(); await Promise.resolve();
      expect(app.close).toHaveBeenCalled();
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = anterior;
      env.restore();
    }
  });

  it.each([
    {
      nombre: 'usa AMQP_URL cuando está definido',
      env: { AMQP_URL: 'amqp://ci:secreto@rabbit.ci:5672' },
      esperado: 'amqp://ci:secreto@rabbit.ci:5672',
    },
    {
      nombre: 'usa valores por defecto cuando no hay variables AMQP/RABBITMQ',
      env: {},
      esperado: 'amqp://guest:guest@127.0.0.1:55672',
    },
    {
      nombre: 'arma la URL con RABBITMQ_HOST, puerto y credenciales codificadas',
      env: {
        RABBITMQ_HOST: 'broker.internal',
        RABBITMQ_PORT: '5673',
        RABBITMQ_DEFAULT_USER: 'usr/a',
        RABBITMQ_DEFAULT_PASS: 'cl@ve',
      },
      esperado: 'amqp://usr%2Fa:cl%40ve@broker.internal:5673',
    },
    {
      nombre: 'conserva el puerto explícito si RABBITMQ_HOST ya lo incluye',
      env: {
        RABBITMQ_HOST: 'broker.internal:5679',
        RABBITMQ_PORT: '5673',
      },
      esperado: 'amqp://guest:guest@broker.internal:5679',
    },
  ])('$nombre', async ({ env, esperado }) => {
    const claves = ['AMQP_URL', 'RABBITMQ_HOST', 'RABBITMQ_PORT', 'RABBITMQ_DEFAULT_USER', 'RABBITMQ_DEFAULT_PASS'] as const;
    const respaldo = Object.fromEntries(claves.map((k) => [k, process.env[k]]));
    const anterior = process.exitCode;
    const { conexion, connectSpy } = montarConexion();
    jest.spyOn(console, 'log').mockImplementation(() => undefined);

    try {
      for (const k of claves) delete process.env[k];
      for (const [k, v] of Object.entries(env)) process.env[k] = v;
      await iniciar();
      expect(connectSpy).toHaveBeenCalledWith(esperado);
      conexion.emit('close');
      await Promise.resolve(); await Promise.resolve();
    } finally {
      process.exitCode = anterior;
      for (const k of claves) {
        if (respaldo[k] === undefined) delete process.env[k];
        else process.env[k] = respaldo[k];
      }
    }
  });
});
