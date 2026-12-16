import nodemailer from 'nodemailer';
import { Correo } from '../src/infra/correo';
import { CachePublica } from '../src/modules/consulta/infraestructura/cache';
import { GeneradorActasPdf } from '../src/modules/inspecciones/infraestructura/generador-actas-pdf';
import { Objetos } from '../src/modules/inspecciones/infraestructura/almacen-s3';
import { NotificadorInstitucional } from '../src/modules/inspecciones/infraestructura/notificador-institucional';

describe('Servicios externos', () => {
  it('simula el correo en la evaluación sin llamar a un proveedor', async () => {
    const env = jest.replaceProperty(process, 'env', { ...process.env, SIFITUR_DEMO_SINK: 'true' });
    const fetchMock = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('sin salida externa'));
    const smtp = jest.spyOn(nodemailer, 'createTransport');
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const correo = new Correo();
      await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo', undefined, 'acta-1'))
        .resolves.toEqual({ messageId: 'acta-1' });
      await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo'))
        .resolves.toEqual({ messageId: 'demo-sink' });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(smtp).not.toHaveBeenCalled();
    } finally {
      fetchMock.mockRestore();
      smtp.mockRestore();
      log.mockRestore();
      env.restore();
    }
  });

  it('envía correo por Resend y presenta fallos de respuesta', async () => {
    const env = { key: process.env.RESEND_API_KEY, endpoint: process.env.RESEND_API_URL, from: process.env.EMAIL_FROM };
    process.env.RESEND_API_KEY = 'test-key';
    process.env.RESEND_API_URL = 'http://mail.test/send';
    process.env.EMAIL_FROM = ' Test <test@example.test> ';
    const anteriorFetch = global.fetch;
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'mail-1' }) })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => 'temporal' })
      .mockResolvedValueOnce({ ok: true, json: async () => { throw new Error('sin json'); } })
      .mockResolvedValueOnce({ ok: false, status: 502, text: async () => { throw new Error('sin cuerpo'); } })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    global.fetch = fetchMock as never;
    const correo = new Correo();
    await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo', Buffer.from('pdf'), 'id-1')).resolves.toEqual({ messageId: 'mail-1' });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.headers['X-Entity-Ref-ID']).toBe('id-1');
    expect(body.attachments[0].filename).toBe('acta.pdf');
    await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo')).rejects.toThrow('Resend HTTP 503: temporal');
    await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo', undefined, 'ref')).resolves.toEqual({ messageId: 'ref' });
    await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo')).rejects.toThrow('Resend HTTP 502');
    await expect(correo.enviar('destino@test.test', 'asunto', 'cuerpo')).resolves.toEqual({ messageId: 'resend-ok' });
    global.fetch = anteriorFetch;
    if (env.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = env.key;
    if (env.endpoint === undefined) delete process.env.RESEND_API_URL; else process.env.RESEND_API_URL = env.endpoint;
    if (env.from === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = env.from;
  });

  it('envía correo por SMTP con y sin autenticación', async () => {
    const env = { key: process.env.RESEND_API_KEY, host: process.env.SMTP_HOST, port: process.env.SMTP_PORT, user: process.env.SMTP_USER, pass: process.env.SMTP_PASS, secure: process.env.SMTP_SECURE };
    delete process.env.RESEND_API_KEY;
    process.env.SMTP_HOST = 'smtp.test';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'usuario';
    process.env.SMTP_PASS = 'clave';
    process.env.SMTP_SECURE = 'false';
    const sendMail = jest.fn(async () => ({ messageId: 'smtp-1' }));
    const transporte = { sendMail } as any;
    const crear = jest.spyOn(nodemailer, 'createTransport').mockReturnValue(transporte);
    await expect(new Correo().enviar('destino@test.test', 'asunto', 'cuerpo', Buffer.from('pdf'), 'ref')).resolves.toEqual({ messageId: 'smtp-1' });
    const opciones = crear.mock.calls[0][0] as any;
    expect(opciones.secure).toBe(true);
    expect(opciones.auth).toEqual({ user: 'usuario', pass: 'clave' });
    expect((sendMail.mock.calls[0] as any)[0].messageId).toContain('ref');
    delete process.env.SMTP_USER;
    await new Correo().enviar('destino@test.test', 'asunto', 'cuerpo');
    expect((crear.mock.calls[1][0] as any).auth).toBeUndefined();
    crear.mockRestore();
    for (const [name, value] of Object.entries({ RESEND_API_KEY: env.key, SMTP_HOST: env.host, SMTP_PORT: env.port, SMTP_USER: env.user, SMTP_PASS: env.pass, SMTP_SECURE: env.secure })) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });

  it('usa valores SMTP locales y aplica TLS si se configura explícitamente', async () => {
    const env = jest.replaceProperty(process, 'env', { ...process.env, SMTP_SECURE: 'true' });
    delete process.env.RESEND_API_KEY;
    delete process.env.SIFITUR_DEMO_SINK;
    delete process.env.EMAIL_FROM;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_HOST;
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'smtp-local' });
    const crear = jest.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail } as never);
    try {
      await expect(new Correo().enviar('destino@test.test', 'asunto', 'cuerpo'))
        .resolves.toEqual({ messageId: 'smtp-local' });
      expect(crear).toHaveBeenCalledWith(expect.objectContaining({ host: '127.0.0.1', port: 51025, secure: true }));
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from: 'SIFITUR <avisos@sifitur.local>' }));
    } finally {
      crear.mockRestore();
      env.restore();
    }
  });

  it('devuelve aciertos, fallos, valores cacheados y degrada si Redis falla', async () => {
    const cache = new CachePublica() as any;
    const cliente = cache.cliente;
    const carga = jest.fn(async () => ({ nombre: 'Hotel' }));
    Object.defineProperty(cliente, 'isReady', { configurable: true, value: true });
    jest.spyOn(cliente, 'get').mockResolvedValue(JSON.stringify({ guardado: true }));
    await expect(cache.leer('c1', carga)).resolves.toMatchObject({ cache: 'ACIERTO', datos: { guardado: true } });
    (cliente.get as jest.Mock).mockResolvedValueOnce(null);
    jest.spyOn(cliente, 'set').mockResolvedValue('OK');
    await expect(cache.leer('c2', carga)).resolves.toMatchObject({ cache: 'FALLO', datos: { nombre: 'Hotel' } });
    (cliente.get as jest.Mock).mockResolvedValueOnce(null);
    (cliente.set as jest.Mock).mockRejectedValueOnce(new Error('Redis sin espacio'));
    await expect(cache.leer('c3', carga)).resolves.toMatchObject({ cache: 'SIN_REDIS' });
    Object.defineProperty(cliente, 'isReady', { configurable: true, value: false });
    jest.spyOn(cliente, 'connect').mockRejectedValueOnce(new Error('sin Redis'));
    await expect(cache.leer('c4', carga)).resolves.toMatchObject({ cache: 'SIN_REDIS' });
    Object.defineProperty(cliente, 'isOpen', { configurable: true, value: true });
    jest.spyOn(cliente, 'destroy').mockImplementation(() => undefined);
    cache.onModuleDestroy();
  });

  it('prepara bucket, guarda, lee y borra objetos S3 con fallbacks', async () => {
    const objetos = new Objetos() as any;
    const send = jest.spyOn(objetos.s3, 'send');
    send.mockResolvedValueOnce({});
    await objetos.preparar();
    send.mockResolvedValue({});
    await objetos.guardar('doc', Buffer.from('pdf'), 'application/pdf');
    send.mockResolvedValueOnce({ Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } });
    await expect(objetos.obtener('doc')).resolves.toEqual(Buffer.from([1, 2, 3]));
    await objetos.borrar('doc');

    const fallback = new Objetos() as any;
    const sendFallback = jest.spyOn(fallback.s3, 'send');
    sendFallback.mockRejectedValueOnce(new Error('bucket ausente')).mockResolvedValueOnce({});
    await fallback.preparar();
    const existente = new Objetos() as any;
    const sendExistente = jest.spyOn(existente.s3, 'send');
    const yaCreado = new Error('ya creado'); yaCreado.name = 'BucketAlreadyOwnedByYou';
    sendExistente.mockRejectedValueOnce(new Error('head falló')).mockRejectedValueOnce(yaCreado);
    await existente.preparar();
    const falla = new Objetos() as any;
    jest.spyOn(falla.s3, 'send').mockRejectedValueOnce(new Error('head falló')).mockRejectedValueOnce(new Error('create falló')).mockResolvedValue({});
    await expect(falla.preparar()).rejects.toThrow('create falló');
    await expect(falla.preparar()).resolves.toEqual({});
  });

  it('reintenta el acceso a un bucket B2 preexistente sin intentar crearlo', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env, S3_BUCKET: 'sifitur-evaluacion-test', S3_AUTO_CREATE_BUCKET: 'false',
    });
    try {
      const objetos = new Objetos();
      const send = jest.spyOn(objetos['s3'], 'send') as jest.Mock;
      send
        .mockRejectedValueOnce(new Error('acceso denegado'))
        .mockResolvedValueOnce({});
      await expect(objetos.preparar()).rejects.toThrow('No se pudo acceder al bucket S3 "sifitur-evaluacion-test"');
      expect(send).toHaveBeenCalledTimes(1);
      await expect(objetos.preparar()).resolves.toEqual({});
      expect(send.mock.calls.map(([comando]) => comando.constructor.name)).toEqual(['HeadBucketCommand', 'HeadBucketCommand']);
    } finally {
      env.restore();
    }
  });

  it('genera actas PDF y notifica por correo', async () => {
    const pdf = new GeneradorActasPdf();
    await expect(pdf.generar('i1', 'Hotel', { respuesta: 'Sí' }, Buffer.from('no es imagen'))).rejects.toBeDefined();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6XcAAAAASUVORK5CYII=', 'base64');
    const resultado = await pdf.generar('i1', 'Hotel', { respuesta: 'Sí', cantidad: 2 }, png);
    expect(resultado.subarray(0, 4).toString()).toBe('%PDF');

    const larga = 'Detalle extenso de constatación en campo. '.repeat(60);
    const formal = await pdf.generar(
      'fea5613e-1540-4863-a266-50f11263d4b6',
      'Hotel Santa Rosa Ayacucho',
      {
        motivo: 'Inspección inopinada nocturna de formalidad y control de tarifario.',
        observacion: larga,
        placa_qr_visible: false,
        conformidad_sanitaria: true,
        etiqueta_vacia: '',
        ___: 'valor',
        etiquetas: ['centro'],
      },
      png,
      {
        operacion: 'op-centro-01',
        prestadorId: '11111111-1111-4111-8111-111111111111',
        ruc: '20451234567',
        razon: 'Inversiones Santa Rosa S.A.C.',
        categoria: 'Hospedaje 3 Estrellas',
        direccion: 'Jr. Asamblea 235',
        distrito: 'Ayacucho',
        latitud: -13.16048,
        longitud: -74.22571,
        formal: true,
        verificacion: 'VERIFICADO',
        operativo: 'Operativo Centro Histórico Huamanga',
        version: 1,
        inspector: 'Carlos Mendoza Quispe',
        fecha: 'fecha-invalida',
        qrUrl: 'https://consulta.evaluacion.auraperu.shop/qr/11111111-1111-4111-8111-111111111111',
      },
    );
    expect(formal.subarray(0, 4).toString()).toBe('%PDF');

    const minimo = await pdf.generar('i2', 'Hostal', {}, png, {
      verificacion: 'PENDIENTE',
      fecha: '2026-12-15T19:00:00Z',
      qrImagen: png,
    });
    expect(minimo.subarray(0, 4).toString()).toBe('%PDF');

    const correo = { enviar: jest.fn(async () => undefined) };
    await new NotificadorInstitucional(correo as never).enviar('h@test.test', 'i1', resultado, 't1');
    expect(correo.enviar).toHaveBeenCalledWith('h@test.test', 'Acta de fiscalización SIFITUR', expect.stringContaining('i1'), resultado, 't1', undefined);
    await new NotificadorInstitucional(correo as never).enviar('h@test.test', 'i1', resultado, 't1', 'SANT-20261215-I1.pdf');
    expect(correo.enviar).toHaveBeenLastCalledWith('h@test.test', 'Acta de fiscalización SIFITUR', expect.stringContaining('i1'), resultado, 't1', 'SANT-20261215-I1.pdf');
  });
});
