import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Padron, local } from '../src/modules/padron/aplicacion/padron';
import { PersistenciaPadron } from '../src/modules/padron/dominio/persistencia';
import { ValidacionPadron } from '../src/modules/padron/validacion';
import { ConsultaPublica } from '../src/modules/consulta/aplicacion/consulta';
import { CachePublica } from '../src/modules/consulta/infraestructura/cache';
import { Auditoria, Contexto } from '../src/modules/auditoria/auditoria.module';
import { Identidad } from '../src/modules/identidad/identidad.module';
import { Usuario } from '../src/modules/identidad/seguridad';
import { Conexion } from '../src/infra/db';
import { diaLima } from '../src/infra/calendario';

describe('Módulo Padron (titularidad, formalidad, historial y revisión)', () => {
  const cx = {} as Conexion;
  const ctx: Contexto = { actor: 'coord-1', origen: '127.0.0.1', correlacion: 'corr-p' };
  const localValido = {
    ruc: '20492817461',
    razon: 'Hotel Santa Rosa SAC',
    nombre: 'Hotel Santa Rosa',
    correo: 'contacto@santarosa.pe',
    categoria: 'Hospedaje',
    direccion: 'Jr. Lima 140',
    distrito: 'Ayacucho',
    latitud: -13.16,
    longitud: -74.22,
  };

  function crearPadron(overrides: Partial<PersistenciaPadron> = {}) {
    const repo = {
      transaccion: jest.fn(async <T>(fn: (c: Conexion) => Promise<T>) => fn(cx)),
      iniciarRevision: jest.fn().mockResolvedValue({ rowCount: 1 }),
      revisarDocumentos: jest.fn().mockResolvedValue(undefined),
      crearAvisos: jest.fn().mockResolvedValue(undefined),
      revision: jest.fn().mockResolvedValue('rev-1'),
      cambiarRevision: jest.fn().mockResolvedValue(undefined),
      listar: jest.fn().mockResolvedValue([]),
      marcas: jest.fn().mockResolvedValue([]),
      uno: jest.fn().mockResolvedValue({ id: 'loc-1', ...localValido, formal: false, verificacion: 'PENDIENTE', actualizado: '2026-12-04' }),
      documentos: jest.fn().mockResolvedValue([]),
      bloquear: jest.fn(),
      guardarHistorial: jest.fn().mockResolvedValue(undefined),
      actualizarPrestador: jest.fn(),
      crearPrestador: jest.fn().mockResolvedValue({ id: 'loc-1', ...localValido, formal: false, verificacion: 'PENDIENTE', actualizado: '2026-12-04' }),
      guardarDocumento: jest.fn(),
      documentosFormalidad: jest.fn().mockResolvedValue([]),
      verificarFormalidad: jest.fn().mockResolvedValue(undefined),
      formalidad: jest.fn().mockResolvedValue({ id: 'loc-1', formal: true }),
      avisos: jest.fn().mockResolvedValue([]),
      vencidos: jest.fn().mockResolvedValue({ vencidos: 1 }),
      antecedentes: jest.fn().mockResolvedValue({ antecedentes: { clausuras: 2, infracciones: 1 } }),
      actualizarAntecedentes: jest.fn().mockResolvedValue(undefined),
      visitas: jest.fn().mockResolvedValue([]),
      publico: jest.fn().mockResolvedValue([]),
      ...overrides,
    };
    const identidad = { coordinadores: jest.fn().mockResolvedValue([{ id: 'c1' }, { id: 'c2' }]) } as unknown as Identidad;
    const audit = { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as Auditoria;
    const validacion = { encolar: jest.fn().mockResolvedValue(undefined) } as unknown as ValidacionPadron;
    const geocodificador = { ubicar: jest.fn().mockResolvedValue(undefined) };
    return { padron: new Padron(repo as unknown as PersistenciaPadron, identidad, audit, validacion, geocodificador as never), repo, audit, validacion, geocodificador };
  }

  it('valida el esquema de entrada de un establecimiento (RUC de 11 dígitos y coordenadas)', () => {
    expect(local.safeParse(localValido).success).toBe(true);
    expect(local.safeParse({ ...localValido, latitud: undefined, longitud: undefined }).success).toBe(true);
    expect(local.safeParse({ ...localValido, latitud: undefined }).success).toBe(false);
    expect(local.safeParse({ ...localValido, ruc: '123' }).success).toBe(false);
    expect(local.safeParse({ ...localValido, latitud: 95 }).success).toBe(false);
  });

  it('geocodifica automáticamente al guardar si faltan coordenadas y expone búsqueda en mapa', async () => {
    const { padron, repo, geocodificador } = crearPadron();
    const { latitud: _lat, longitud: _lon, ...sinCoords } = localValido;

    await expect(padron.geocodificar('  ')).rejects.toThrow(BadRequestException);
    await expect(padron.geocodificar('Jr. Lima 166', 'Ayacucho')).rejects.toThrow(NotFoundException);
    await expect(padron.guardar(sinCoords, ctx)).rejects.toThrow(BadRequestException);

    geocodificador.ubicar.mockResolvedValue({ latitud: -13.1605, longitud: -74.227, etiqueta: 'Jr. Lima 166, Ayacucho' });
    await expect(padron.geocodificar('Jr. Lima 166', 'Ayacucho')).resolves.toEqual({
      latitud: -13.1605,
      longitud: -74.227,
      etiqueta: 'Jr. Lima 166, Ayacucho',
    });
    await padron.guardar(sinCoords, ctx);
    expect(repo.crearPrestador).toHaveBeenCalledWith(
      expect.arrayContaining(['Jr. Lima 140', 'Ayacucho', -13.1605, -74.227]),
      'PENDIENTE',
      cx,
    );
  });

  it('impide a un PRESTADOR ver el detalle de otro expediente y calcula estado de documentos', async () => {
    const { padron } = crearPadron({
      documentos: jest.fn().mockResolvedValue([
        { id: 'd1', tipo: 'LICENCIA', numero: '01', vence: '2000-01-01' },
        { id: 'd2', tipo: 'ITSE', numero: '02', vence: '2099-01-01' },
      ]),
    });
    const ajeno: Usuario = { id: 'u1', email: 'a@b.pe', nombre: 'P', rol: 'PRESTADOR', activo: true, prestador_id: 'otro-id', revision: 1 };
    const propio: Usuario = { ...ajeno, prestador_id: 'loc-1' };

    await expect(padron.detalle('loc-1', ajeno)).rejects.toThrow(ForbiddenException);
    const res = await padron.detalle('loc-1', propio);
    expect(res.documentos.map(d => d.estado)).toEqual(['VENCIDO', 'VIGENTE']);
  });

  it('guarda historial al actualizar, convierte conflicto SQL 23505 y rechaza ID inexistente', async () => {
    const { padron, repo, audit, validacion } = crearPadron({
      bloquear: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 'loc-1', nombre: 'Anterior' }),
      actualizarPrestador: jest.fn().mockResolvedValue({ id: 'loc-1', ...localValido, formal: false, verificacion: 'PENDIENTE', actualizado: '2026-12-04' }),
    });
    await expect(padron.guardar(localValido, ctx, 'loc-inexistente')).rejects.toThrow(NotFoundException);

    await padron.guardar(localValido, ctx, 'loc-1');
    expect(repo.guardarHistorial).toHaveBeenCalledWith('loc-1', { id: 'loc-1', nombre: 'Anterior' }, cx);
    expect(validacion.encolar).toHaveBeenCalledTimes(1);
    expect(audit.registrar).toHaveBeenCalledWith(cx, ctx, 'PADRON_ACTUALIZADO', 'loc-1');

    const dup = crearPadron({ crearPrestador: jest.fn().mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' })) });
    await expect(dup.padron.guardar(localValido, ctx)).rejects.toThrow(ConflictException);
  });

  it('exige licencia, ITSE y registro vigentes para publicar formalidad', async () => {
    const { padron, repo, audit } = crearPadron({
      documentosFormalidad: jest.fn()
        .mockResolvedValueOnce([
          { tipo: 'LICENCIA', vence: '2099-01-01' },
          { tipo: 'ITSE', vence: '2099-01-01' },
          { tipo: 'REGISTRO', vence: '2000-01-01' },
        ])
        .mockResolvedValueOnce([
          { tipo: 'LICENCIA', vence: '2099-01-01' },
          { tipo: 'ITSE', vence: '2099-01-01' },
          { tipo: 'REGISTRO', vence: '2099-01-01' },
        ]),
    });

    await expect(padron.formalidad('loc-1', true, ctx)).rejects.toThrow(BadRequestException);
    await expect(padron.formalidad('loc-1', true, ctx)).resolves.toEqual({ id: 'loc-1', formal: true });
    expect(repo.verificarFormalidad).toHaveBeenCalledWith('loc-1', cx);
    expect(audit.registrar).toHaveBeenCalledWith(cx, ctx, 'FORMALIDAD', 'loc-1', { formal: true });
  });

  it('ejecuta revisión diaria de forma idempotente y combina hechos de riesgo', async () => {
    const { padron, repo } = crearPadron({
      iniciarRevision: jest.fn().mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rowCount: 1 }),
    });
    await padron.revisar('2026-12-04');
    expect(repo.revisarDocumentos).not.toHaveBeenCalled();

    await padron.revisar('2026-12-04');
    expect(repo.revisarDocumentos).toHaveBeenCalledWith('2026-12-04', '2027-01-03', cx);
    expect(repo.crearAvisos).toHaveBeenCalledWith(['c1', 'c2'], '2026-12-04', '2027-01-03', cx);
    await expect(padron.hechosRiesgo('loc-1')).resolves.toEqual({ clausuras: 2, infracciones: 1, vencidos: 1 });
  });
});

describe('ConsultaPublica y CachePublica', () => {
  it('hashea RUC de 11 dígitos en la clave de caché pero entrega el término original al lector SQL', async () => {
    const ruc = '20492817461';
    const rucHash = createHash('sha256').update(ruc).digest('hex');
    const leer = jest.fn().mockResolvedValue([{ id: '1', nombre: 'Hotel' }]);
    const cache = { leer: jest.fn(async (_clave, cargar) => ({ datos: await cargar(), cache: 'FALLO' })) };
    const servicio = new ConsultaPublica(async () => 'v7', leer, cache);

    await servicio.consulta(ruc, undefined, { categoria: 'Hospedaje', distrito: '' });
    const claveUsada = cache.leer.mock.calls[0][0];
    expect(claveUsada).toContain(rucHash);
    expect(claveUsada).not.toContain(ruc);
    expect(claveUsada).toContain(diaLima());
    expect(leer).toHaveBeenCalledWith('v7', ruc, undefined, { categoria: 'Hospedaje', distrito: '' });
  });

  it('degrada a SIN_REDIS cuando Redis no está disponible sin perder la respuesta', async () => {
    const previo = process.env.REDIS_URL;
    process.env.REDIS_URL = 'redis://127.0.0.1:1';
    const cache = new CachePublica();
    try {
      const resultado = await cache.leer('clave-prueba', async () => [{ id: 'ok' }]);
      expect(resultado).toEqual({ datos: [{ id: 'ok' }], cache: 'SIN_REDIS' });
    } finally {
      cache.onModuleDestroy();
      if (previo === undefined) delete process.env.REDIS_URL;
      else process.env.REDIS_URL = previo;
    }
  });
});
