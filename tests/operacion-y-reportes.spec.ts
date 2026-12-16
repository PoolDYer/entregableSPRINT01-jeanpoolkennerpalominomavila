import { BadRequestException, ConflictException } from '@nestjs/common';
import { PassThrough } from 'node:stream';
import { ProcesarActaCasoUso } from '../src/modules/inspecciones/aplicacion/procesar-acta.caso-uso';
import { sha256 } from '../src/modules/inspecciones/dominio/inspeccion';
import { Subsanaciones, decision, escrito } from '../src/modules/subsanaciones/aplicacion/subsanaciones';
import { PersistenciaSubsanaciones } from '../src/modules/subsanaciones/dominio/persistencia';
import { Indicadores } from '../src/modules/indicadores/aplicacion/indicadores';
import { exportarExcel, exportarPdf } from '../src/modules/indicadores/infraestructura/exportadores';
import { EvaluarRiesgo } from '../src/modules/riesgo/aplicacion/evaluar-riesgo';
import { politicaConfigurada } from '../src/modules/riesgo/infraestructura/politica';
import { Auditoria, contexto } from '../src/modules/auditoria/auditoria.module';
import { Correo } from '../src/infra/correo';
import { Solicitud } from '../src/modules/identidad/seguridad';
import { Conexion } from '../src/infra/db';

describe('ProcesarActaCasoUso (worker PDF, SHA-256 y notificación)', () => {
  const firmaBytes = Buffer.from('firma-valida-png');
  const pdfBytes = Buffer.from('%PDF-1.4-acta');

  function setup(actaEstado: 'RECIBIDA' | 'EMITIDA', tipo: 'EMITIR' | 'AVISAR', firmaHash = sha256(firmaBytes)) {
    const tx = {
      prestador: jest.fn().mockResolvedValue({ nombre: 'Hotel Plaza', correo: 'hotel@sifitur.test' }),
      firma: jest.fn().mockResolvedValue({ objeto: 'firmas/f1.png', sha256: firmaHash }),
      emitir: jest.fn().mockResolvedValue(undefined),
      notificar: jest.fn().mockResolvedValue(undefined),
    };
    const repo = {
      trabajar: jest.fn(async (_id, fn) => fn(
        { id: 't-1', tipo },
        { id: 'acta-1', prestador_id: 'loc-1', estado: actaEstado, formulario: { observacion: 'Todo ok' }, acta_objeto: 'actas/acta-1/abc.pdf' },
        tx,
      )),
    };
    const objetos = {
      obtener: jest.fn().mockResolvedValue(firmaBytes),
      guardar: jest.fn().mockResolvedValue(undefined),
    };
    const pdf = { generar: jest.fn().mockResolvedValue(pdfBytes) };
    const notificador = { enviar: jest.fn().mockResolvedValue(undefined) };
    return { caso: new ProcesarActaCasoUso(repo, objetos, pdf, notificador), tx, objetos, pdf, notificador };
  }

  it('genera PDF, guarda en S3 con su hash SHA-256 y emite el acta', async () => {
    const { caso, tx, objetos, pdf } = setup('RECIBIDA', 'EMITIR');
    await caso.procesar('t-1');
    const esperado = sha256(pdfBytes);
    expect(pdf.generar).toHaveBeenCalledWith('acta-1', 'Hotel Plaza', { observacion: 'Todo ok' }, firmaBytes);
    expect(objetos.guardar).toHaveBeenCalledWith(`actas/acta-1/${esperado}.pdf`, pdfBytes, 'application/pdf');
    expect(tx.emitir).toHaveBeenCalledWith('acta-1', `actas/acta-1/${esperado}.pdf`, esperado);
  });

  it('aborta la emisión si la firma recuperada de S3 fue alterada', async () => {
    const { caso, tx, objetos } = setup('RECIBIDA', 'EMITIR', '0'.repeat(64));
    await expect(caso.procesar('t-1')).rejects.toThrow('Firma no íntegra');
    expect(objetos.guardar).not.toHaveBeenCalled();
    expect(tx.emitir).not.toHaveBeenCalled();
  });

  it('envía la notificación por correo con el acta adjunta al procesar AVISAR', async () => {
    const { caso, tx, notificador } = setup('EMITIDA', 'AVISAR');
    await caso.procesar('t-1');
    expect(notificador.enviar).toHaveBeenCalledWith('hotel@sifitur.test', 'acta-1', firmaBytes, 't-1');
    expect(tx.notificar).toHaveBeenCalledWith('acta-1');
  });

  it('reenvía el contexto enriquecido del expediente al generador de actas cuando está disponible', async () => {
    const { caso, tx, pdf } = setup('RECIBIDA', 'EMITIR');
    const extra = { operativo: 'Operativo Centro Histórico Huamanga', version: 1, direccion: 'Jr. 28 de Julio 145', distrito: 'Ayacucho' };
    (tx as any).contexto = jest.fn().mockResolvedValue(extra);
    await caso.procesar('t-1');
    expect(pdf.generar).toHaveBeenCalledWith('acta-1', 'Hotel Plaza', { observacion: 'Todo ok' }, firmaBytes, extra);

    const aviso = setup('EMITIDA', 'AVISAR');
    (aviso.tx as any).contexto = jest.fn();
    await aviso.caso.procesar('t-1');
    expect(aviso.notificador.enviar).toHaveBeenCalledWith('hotel@sifitur.test', 'acta-1', firmaBytes, 't-1', expect.stringMatching(/^PLAZ-\d{8}-ACTA1\.pdf$/));
  });
});

describe('Subsanaciones, Indicadores, Riesgo y Auditoría', () => {
  const cx = {} as Conexion;
  const reqPrestador = {
    id: 'req-1',
    ip: '10.0.0.5',
    usuario: { id: 'u-p', email: 'p@b.pe', nombre: 'Titular', rol: 'PRESTADOR', activo: true, prestador_id: 'loc-1', revision: 1 },
  } as Solicitud;
  const reqCoord = {
    id: 'req-2',
    ip: undefined,
    usuario: { id: 'u-c', email: 'c@b.pe', nombre: 'Coord', rol: 'COORDINADOR', activo: true, prestador_id: null, revision: 1 },
  } as unknown as Solicitud;

  it('valida esquemas de subsanación, rechaza sin plazo o duplicados y audita envío/evaluación', async () => {
    const opId = '11111111-1111-4111-8111-111111111111';
    const pruebaId = '22222222-2222-4222-8222-222222222222';
    expect(escrito.safeParse({ operacion: opId, texto: 'Adjunto sustento', pruebas: [pruebaId] }).success).toBe(true);
    expect(escrito.safeParse({ operacion: opId, texto: '   ', pruebas: [] }).success).toBe(false);
    expect(decision.safeParse({ decision: 'SUBSANADO', motivo: 'Conforme' }).success).toBe(true);

    const repo = {
      transaccion: jest.fn(async <T>(fn: (c: Conexion) => Promise<T>) => fn(cx)),
      delAutor: jest.fn().mockResolvedValue([{ id: 's1' }]),
      listar: jest.fn().mockResolvedValue([{ id: 's1' }, { id: 's2' }]),
      crear: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 's-new' }),
      evaluar: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 's-new', decision: 'SUBSANADO' }),
    };
    const inspecciones = {
      propia: jest.fn()
        .mockResolvedValueOnce({ id: 'i1', prestador_id: 'loc-1', estado: 'BORRADOR', plazo: null })
        .mockResolvedValueOnce({ id: 'i1', prestador_id: 'loc-1', estado: 'EMITIDA', plazo: '2030-01-01T00:00:00Z' })
        .mockResolvedValueOnce({ id: 'i1', prestador_id: 'loc-1', estado: 'EMITIDA', plazo: '2030-01-01T00:00:00Z' }),
      vincularDescargo: jest.fn().mockResolvedValue(undefined),
    };
    const audit = { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as Auditoria;
    const srv = new Subsanaciones(repo as unknown as PersistenciaSubsanaciones, inspecciones as never, audit);

    await expect(srv.listar(reqPrestador)).resolves.toEqual([{ id: 's1' }]);
    await expect(srv.listar(reqCoord)).resolves.toEqual([{ id: 's1' }, { id: 's2' }]);
    await expect(srv.enviar({ operacion: opId, texto: 'Descargo', pruebas: [pruebaId] }, reqPrestador)).rejects.toThrow(ConflictException);
    await expect(srv.enviar({ operacion: opId, texto: 'Descargo', pruebas: [pruebaId] }, reqPrestador)).rejects.toThrow('Este expediente ya tiene un descargo');
    await expect(srv.enviar({ operacion: opId, texto: 'Descargo', pruebas: [pruebaId] }, reqPrestador)).resolves.toEqual({ id: 's-new' });
    expect(inspecciones.vincularDescargo).toHaveBeenCalledWith('i1', 'loc-1', 'u-p', [pruebaId], cx);
    expect(audit.registrar).toHaveBeenCalledWith(cx, contexto(reqPrestador), 'DESCARGO_PRESENTADO', 's-new');

    await expect(srv.evaluar('s-none', { decision: 'SUBSANADO', motivo: 'Ok' }, reqCoord)).rejects.toThrow(ConflictException);
    await expect(srv.evaluar('s-new', { decision: 'SUBSANADO', motivo: 'Ok' }, reqCoord)).resolves.toMatchObject({ decision: 'SUBSANADO' });
    expect(contexto(reqCoord)).toEqual({ actor: 'u-c', origen: 'desconocido', correlacion: 'req-2' });
  });

  it('calcula cobertura territorial GeoJSON y exporta XLSX y PDF reales', async () => {
    const padron = {
      marcas: jest.fn().mockResolvedValue([
        { id: '1', distrito: 'Ayacucho', formal: true, latitud: -13.16, longitud: -74.22 },
        { id: '2', distrito: 'San Juan', formal: false, latitud: -13.17, longitud: -74.21 },
      ]),
    };
    const inspecciones = { metricas: jest.fn().mockResolvedValue([{ prestador_id: '1', total: 3 }]) };
    const ind = new Indicadores(padron as never, inspecciones as never);

    await expect(ind.datos({ desde: '2026-05-10', hasta: '2026-01-01' })).rejects.toThrow(BadRequestException);
    const resumen = await ind.datos({ distrito: 'Ayacucho', desde: '2026-01-01', hasta: '2026-12-31' });
    expect(resumen).toMatchObject({ total: 2, visitados: 1, informales: 1, cobertura: 50 });
    expect(resumen.geojson.features).toHaveLength(2);
    expect(resumen.geojson.features[0].properties.inspecciones).toBe(3);

    const vacios = new Indicadores(
      { marcas: jest.fn().mockResolvedValue([]) } as never,
      { metricas: jest.fn().mockResolvedValue([]) } as never,
    );
    await expect(vacios.datos({})).resolves.toMatchObject({ total: 0, visitados: 0, cobertura: 0 });

    const xlsx = await exportarExcel(resumen);
    expect(xlsx.subarray(0, 2).toString('utf8')).toBe('PK');

    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on('data', c => chunks.push(c));
    const terminado = new Promise<Buffer>(resolve => stream.on('end', () => resolve(Buffer.concat(chunks))));
    exportarPdf(resumen, stream);
    const pdf = await terminado;
    expect(pdf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('valida política de riesgo desde entorno y ejecuta EvaluarRiesgo', async () => {
    const previo = process.env.POLITICA_RIESGO;
    try {
      delete process.env.POLITICA_RIESGO;
      expect(politicaConfigurada()).toBeUndefined();

      process.env.POLITICA_RIESGO = JSON.stringify({ version: 'v1', autoridad: 'DIRCETUR', pesos: { vencidos: 2 }, limites: [10, 5, 20] });
      expect(() => politicaConfigurada()).toThrow();

      process.env.POLITICA_RIESGO = JSON.stringify({ version: 'v1', autoridad: 'DIRCETUR', pesos: { vencidos: 3, clausuras: 5 }, limites: [2, 6, 12] });
      const evalServicio = new EvaluarRiesgo(async () => ({ vencidos: 1, clausuras: 1 }), politicaConfigurada);
      await expect(evalServicio.ejecutar('loc-1')).resolves.toMatchObject({ nivel: 'ALTO', puntaje: 8, politica: 'v1' });
    } finally {
      if (previo === undefined) delete process.env.POLITICA_RIESGO;
      else process.env.POLITICA_RIESGO = previo;
    }
  });

  it('Correo envía vía Resend API HTTPS con adjunto PDF base64 y propaga errores HTTP', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    const prevFrom = process.env.EMAIL_FROM;
    const prevFetch = global.fetch;
    process.env.RESEND_API_KEY = 're_test_123456';
    process.env.EMAIL_FROM = 'SIFITUR <avisos@turismo.pe>';

    try {
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ id: 'email_resend_1' }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 422,
          text: async () => '{"message":"Dominio no verificado"}',
        });
      global.fetch = fetchMock as unknown as typeof fetch;

      const correo = new Correo();
      const res = await correo.enviar('titular@local.pe', 'Acta', 'Texto', Buffer.from('%PDF-1.4'), 'task-1');
      expect(res).toEqual({ messageId: 'email_resend_1' });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.resend.com/emails');
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_123456');
      const body = JSON.parse(init.body as string);
      expect(body.from).toBe('SIFITUR <avisos@turismo.pe>');
      expect(body.to).toEqual(['titular@local.pe']);
      expect(body.headers).toEqual({ 'X-Entity-Ref-ID': 'task-1' });
      expect(body.attachments[0].content).toBe(Buffer.from('%PDF-1.4').toString('base64'));

      await expect(correo.enviar('titular@local.pe', 'Acta', 'Texto')).rejects.toThrow('Resend HTTP 422');
    } finally {
      global.fetch = prevFetch;
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
      if (prevFrom === undefined) delete process.env.EMAIL_FROM;
      else process.env.EMAIL_FROM = prevFrom;
    }
  });
});
