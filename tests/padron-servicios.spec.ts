import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Padron } from '../src/modules/padron/aplicacion/padron';
import { ValidacionPadron } from '../src/modules/padron/validacion';
import { VerificadorInstitucional } from '../src/modules/padron/verificador';
import { Geocodificador } from '../src/modules/padron/geocodificador';

function crearPadron() {
  const cx = { query: jest.fn(async () => ({ rows: [], rowCount: 1 })) };
  const repo = {
    transaccion: jest.fn(async (trabajo: (cx: any) => unknown) => trabajo(cx)),
    iniciarRevision: jest.fn(async () => ({ rowCount: 1 })), revisarDocumentos: jest.fn(), crearAvisos: jest.fn(),
    revision: jest.fn(async () => ({ revision: '1' })), cambiarRevision: jest.fn(), listar: jest.fn(async () => []),
    marcas: jest.fn(async () => []), uno: jest.fn(async () => ({ id: 'p1', correo: 'hotel@test.test', nombre: 'Hotel', verificacion: 'PENDIENTE' })),
    documentos: jest.fn(async () => [{ tipo: 'ITSE', vence: '2099-01-01' }]), bloquear: jest.fn(async () => ({ id: 'p1' })),
    guardarHistorial: jest.fn(), actualizarPrestador: jest.fn(async () => ({ id: 'p1' })), crearPrestador: jest.fn(async () => ({ id: 'p1' })),
    guardarDocumento: jest.fn(async () => ({ id: 'd1' })), documentosFormalidad: jest.fn(async () => []), verificarFormalidad: jest.fn(),
    formalidad: jest.fn(async () => ({ id: 'p1', formal: true })), avisos: jest.fn(async () => []), vencidos: jest.fn(async () => undefined),
    antecedentes: jest.fn(async () => undefined), actualizarAntecedentes: jest.fn(), visitas: jest.fn(async () => []), publico: jest.fn(async () => []),
  };
  const identidad = { coordinadores: jest.fn(async () => [{ id: 'u1' }]) };
  const auditoria = { registrar: jest.fn() };
  const validacion = { encolar: jest.fn() };
  return { cx, repo, identidad, auditoria, validacion, padron: new Padron(repo as never, identidad as never, auditoria as never, validacion as never) };
}

describe('Servicios de padrón y verificación institucional', () => {
  it('programa la revisión diaria y evita repetir el mismo día', async () => {
    jest.useFakeTimers();
    const { padron, repo } = crearPadron();
    const timer = (padron as any).reloj;
    expect(timer).toBeUndefined();
    padron.onApplicationBootstrap();
    await padron.onModuleDestroy();
    const antes = (repo.transaccion as jest.Mock).mock.calls.length;
    (padron as any).comprobar();
    expect((repo.transaccion as jest.Mock).mock.calls.length).toBe(antes);
    jest.useRealTimers();
  });

  it('revisa el padrón, devuelve datos y aplica reglas de acceso', async () => {
    const { padron, repo, identidad } = crearPadron();
    await padron.revisar('2026-12-04');
    expect(repo.revisarDocumentos).toHaveBeenCalled();
    expect(identidad.coordinadores).toHaveBeenCalled();
    (repo.iniciarRevision as jest.Mock).mockResolvedValueOnce({ rowCount: 0 });
    await padron.revisar('2026-12-04');
    expect(repo.revisarDocumentos).toHaveBeenCalledTimes(1);
    await expect(padron.revision()).resolves.toEqual({ revision: '1' });
    await padron.listar(); await padron.marcas(); await padron.marcas('Huamanga');
    await expect(padron.uno('p1')).resolves.toMatchObject({ id: 'p1' });
    (repo.uno as jest.Mock).mockResolvedValueOnce(undefined);
    await expect(padron.uno('missing')).rejects.toBeInstanceOf(NotFoundException);
    await expect(padron.detalle('p2', { rol: 'PRESTADOR', prestador_id: 'p1' } as any)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(padron.detalle('p1', { rol: 'ADMIN_TI', prestador_id: null } as any)).resolves.toMatchObject({ documentos: [{ estado: 'VIGENTE' }] });
    await padron.avisos('u1'); await padron.visitas(['p1']); await padron.publico('hotel');
  });

  it('crea y actualiza locales con auditoría, revisión e idempotencia de errores', async () => {
    const { padron, repo, validacion, auditoria } = crearPadron();
    const datos = { ruc: '12345678901', razon: 'Razón', nombre: 'Hotel', correo: 'h@test.test', categoria: 'Hotel', direccion: 'Jr. Lima', distrito: 'Huamanga', latitud: -13, longitud: -74 } as any;
    const contexto = { actor: 'u1', origen: 'test', correlacion: 'c1' };
    await padron.guardar(datos, contexto);
    expect(repo.crearPrestador).toHaveBeenCalled();
    expect(validacion.encolar).toHaveBeenCalled();
    expect(auditoria.registrar).toHaveBeenCalled();
    await padron.guardar(datos, contexto, 'p1');
    expect(repo.guardarHistorial).toHaveBeenCalled();
    (repo.bloquear as jest.Mock).mockResolvedValueOnce(undefined);
    await expect(padron.guardar(datos, contexto, 'missing')).rejects.toBeInstanceOf(NotFoundException);
    const duplicate: any = new Error('duplicate'); duplicate.code = '23505';
    (repo.transaccion as jest.Mock).mockRejectedValueOnce(duplicate);
    await expect(padron.guardar(datos, contexto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('registra documentos, formalidad, antecedentes y hechos de riesgo', async () => {
    const { padron, repo, auditoria } = crearPadron();
    const contexto = { actor: 'u1', origen: 'test', correlacion: 'c1' };
    await padron.guardarDocumento('p1', { tipo: 'ITSE', numero: '1', vence: '2099-01-01' }, contexto);
    await expect(padron.formalidad('p1', true, contexto)).rejects.toBeInstanceOf(BadRequestException);
    (repo.documentosFormalidad as jest.Mock).mockResolvedValueOnce([
      { tipo: 'LICENCIA', vence: '2099-01-01' }, { tipo: 'ITSE', vence: '2099-01-01' }, { tipo: 'REGISTRO', vence: '2099-01-01' },
    ]);
    await padron.formalidad('p1', true, contexto);
    await padron.formalidad('p1', false, contexto);
    await padron.antecedentes('p1', { clausuras: 1 }, contexto);
    await expect(padron.hechosRiesgo('p1')).resolves.toEqual({ vencidos: 0 });
    (repo.vencidos as jest.Mock).mockResolvedValueOnce({ vencidos: 2 });
    (repo.antecedentes as jest.Mock).mockResolvedValueOnce({ antecedentes: { clausuras: 3 } });
    await expect(padron.hechosRiesgo('p1')).resolves.toEqual({ clausuras: 3, vencidos: 2 });
    expect(auditoria.registrar).toHaveBeenCalled();
  });

  it('actualiza estados de verificación, incluyendo tareas obsoletas y reintentos', async () => {
    const db: any = {
      una: jest.fn(async () => undefined),
      transaccion: jest.fn(async (trabajo: (cx: any) => unknown) => trabajo({ query: jest.fn(async () => ({ rowCount: 1 })) })),
    };
    const verificador = { estado: jest.fn(async () => 'PENDIENTE') };
    const servicio = new ValidacionPadron(db, verificador as never);
    expect(await servicio.procesar()).toBe(false);
    db.una.mockResolvedValueOnce({ id: 'v1', prestador_id: 'p1', generacion: 'g1', ruc: '123', intentos: 0 }).mockResolvedValueOnce({ generacion_verificacion: 'vieja' });
    expect(await servicio.procesar()).toBe(true);
    db.una.mockResolvedValueOnce({ id: 'v2', prestador_id: 'p1', generacion: 'g2', ruc: '123', intentos: 2 }).mockResolvedValueOnce({ generacion_verificacion: 'g2' });
    expect(await servicio.procesar()).toBe(true);
    verificador.estado.mockResolvedValueOnce('VERIFICADO');
    db.una.mockResolvedValueOnce({ id: 'v3', prestador_id: 'p1', generacion: 'g3', ruc: '123', intentos: 0 }).mockResolvedValueOnce({ generacion_verificacion: 'g3' });
    expect(await servicio.procesar()).toBe(true);
    db.una.mockResolvedValueOnce({ id: 'v4', prestador_id: 'p1', generacion: 'g4', ruc: '123', intentos: 0 }).mockResolvedValueOnce(undefined);
    expect(await servicio.procesar()).toBe(true);
    await servicio.onModuleDestroy();
  });

  it('activa el trabajador de verificación solo si hay URL y evita ejecuciones solapadas', async () => {
    jest.useFakeTimers();
    const anteriorUrl = process.env.VERIFICACION_URL;
    delete process.env.VERIFICACION_URL;
    const db: any = { una: jest.fn(), transaccion: jest.fn() };
    const servicio = new ValidacionPadron(db, { estado: jest.fn() } as never);
    servicio.onApplicationBootstrap();
    await servicio.onModuleDestroy();

    process.env.VERIFICACION_URL = 'http://verificador.test';
    let tick: (() => void) | undefined;
    const timer = { unref: jest.fn() } as any;
    jest.spyOn(global, 'setInterval').mockImplementation(((callback: () => void) => { tick = callback; return timer; }) as never);
    jest.spyOn(global, 'clearInterval').mockImplementation(() => undefined);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const enCurso = new Promise<boolean>((_resolve, reject) => setTimeout(() => reject(new Error('base sin respuesta')), 0));
    jest.spyOn(servicio, 'procesar').mockReturnValueOnce(enCurso);
    servicio.onApplicationBootstrap();
    tick!();
    await jest.advanceTimersByTimeAsync(0);
    await servicio.onModuleDestroy();
    expect(timer.unref).toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('Verificación pendiente', 'base sin respuesta');
    jest.restoreAllMocks();
    jest.useRealTimers();
    if (anteriorUrl === undefined) delete process.env.VERIFICACION_URL; else process.env.VERIFICACION_URL = anteriorUrl;
  });

  it('trata fallos del servicio de verificación como estado pendiente', async () => {
    const env = process.env.VERIFICACION_URL;
    delete process.env.VERIFICACION_URL;
    const verificador = new VerificadorInstitucional();
    await expect(verificador.estado('123')).resolves.toBe('PENDIENTE');
    const anteriorFetch = global.fetch;
    process.env.VERIFICACION_URL = 'http://verificador.test/';
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ verificado: true }) })
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ verificado: false }) })
      .mockRejectedValueOnce(new Error('timeout'));
    global.fetch = fetchMock as never;
    await expect(verificador.estado('123')).resolves.toBe('VERIFICADO');
    await expect(verificador.estado('123')).resolves.toBe('PENDIENTE');
    await expect(verificador.estado('123')).resolves.toBe('PENDIENTE');
    await expect(verificador.estado('123')).resolves.toBe('PENDIENTE');
    global.fetch = anteriorFetch;
    if (env === undefined) delete process.env.VERIFICACION_URL; else process.env.VERIFICACION_URL = env;
  });

  it('busca Plaza de Armas como alternativa a Plaza Mayor solo en Ayacucho', async () => {
    const geo = new Geocodificador();
    const buscar = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('[]'))
      .mockResolvedValueOnce(new Response('[{"lat":"-13.16","lon":"-74.22"}]'))
      .mockResolvedValueOnce(new Response('[]'));
    try {
      await expect(geo.ubicar('Plaza Mayor', 'Ayacucho')).resolves.toMatchObject({ latitud: -13.16 });
      expect(new URL(String(buscar.mock.calls[1][0])).searchParams.get('q')).toMatch(/^Plaza de Armas, Ayacucho,/);
      await expect(geo.ubicar('Plaza Mayor', 'Carmen Alto')).resolves.toBeUndefined();
      expect(buscar).toHaveBeenCalledTimes(3);
    } finally {
      buscar.mockRestore();
    }
  });

  it('geocodifica direcciones acotadas a Huamanga con respaldo y maneja errores', async () => {
    const geo = new Geocodificador();
    expect(await geo.ubicar('   ', 'Ayacucho')).toBeUndefined();

    const envPrev = process.env.GEOCODIFICACION_URL;
    process.env.GEOCODIFICACION_URL = 'http://nominatim.test/search';
    const fetchPrev = global.fetch;
    try {
      const fetchMock = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [
            { lat: '-13.14045', lon: '-74.22757', display_name: 'Avenida Universitaria, Mollepata, Ayacucho' },
            { lat: '-13.15252', lon: '-74.21766', display_name: 'Avenida Universitaria, Las Nazarenas, Jesús Nazareno, Huamanga' },
          ],
        })
        .mockResolvedValueOnce({ ok: true, json: async () => [] })
        .mockResolvedValueOnce({ ok: true, json: async () => [{ lat: '-13.1600', lon: '-74.2263' }] })
        .mockResolvedValueOnce({ ok: false })
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({ ok: true, json: async () => [{ lat: 'invalido', lon: '-74.22' }] })
        .mockResolvedValueOnce({ ok: true, json: async () => [] })
        .mockResolvedValueOnce({ ok: true, json: async () => [{ lat: '-13.1605', lon: '-74.2270', display_name: 'Centro, Huamanga' }] });
      global.fetch = fetchMock as never;

      await expect(geo.ubicar('Av. Universitaria 520', 'Jesús Nazareno')).resolves.toEqual({
        latitud: -13.15252,
        longitud: -74.21766,
        etiqueta: 'Avenida Universitaria, Las Nazarenas, Jesús Nazareno, Huamanga',
      });
      await expect(geo.ubicar('Jr. Pokra 310', 'Carmen Alto')).resolves.toEqual({
        latitud: -13.16,
        longitud: -74.2263,
        etiqueta: 'Jirón Pokra, Carmen Alto, Huamanga, Ayacucho, Perú',
      });
      await expect(geo.ubicar('Fallo')).resolves.toBeUndefined();
      await expect(geo.ubicar('Timeout')).resolves.toBeUndefined();
      await expect(geo.ubicar('Invalido')).resolves.toBeUndefined();
      await expect(geo.ubicar('Vacio')).resolves.toBeUndefined();
      await expect(geo.ubicar('Jr. 28 de Julio 194', 'Huamanga')).resolves.toEqual({
        latitud: -13.1605,
        longitud: -74.227,
        etiqueta: 'Centro, Huamanga',
      });
      fetchMock.mockResolvedValueOnce({ ok: true, json: async () => [{ lat: '-13.16', lon: '-74.22' }] });
      await expect(geo.ubicar('Calle sin número')).resolves.toMatchObject({ latitud: -13.16, longitud: -74.22 });
    } finally {
      global.fetch = fetchPrev;
      if (envPrev === undefined) delete process.env.GEOCODIFICACION_URL; else process.env.GEOCODIFICACION_URL = envPrev;
    }
  });
});
