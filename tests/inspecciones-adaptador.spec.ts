import { ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { EvidenciaInvalida } from '../src/modules/inspecciones/dominio/errores';
import { Ficha, codigoActa, huellaFicha, prefijoEstablecimiento, sha256 } from '../src/modules/inspecciones/dominio/inspeccion';
import { archivoValido } from '../src/modules/inspecciones/dominio/evidencia';
import { RepositorioInspeccionesPostgres } from '../src/modules/inspecciones/infraestructura/repositorio-postgres';

const ficha: Ficha = {
  operacion: 'operacion-1', prestador_id: 'prestador-1', ruta_id: 'ruta-1', version: 1,
  formulario: { observacion: 'ok' }, foto: 'foto-1', firma: 'firma-1',
};
const fila = {
  id: 'inspeccion-1', operacion: ficha.operacion, prestador_id: ficha.prestador_id,
  inspector_id: 'inspector-1', estado: 'BORRADOR', huella: 'huella', acta_objeto: null,
  acta_hash: null, plazo: null,
};
const usuario = { id: 'inspector-1', rol: 'INSPECTOR', prestador_id: null } as any;

function preparar() {
  const cx = { query: jest.fn(async () => ({ rows: [], rowCount: 2 })) };
  const db = {
    pool: cx,
    filas: jest.fn(async () => []),
    una: jest.fn(async () => ({ ...fila, huella: huellaFicha(ficha) })),
    transaccion: jest.fn(async (trabajo: (cx: any) => unknown) => trabajo(cx)),
  };
  const rutas = { autorizada: jest.fn(async () => ({ id: 'ruta-1' })), tienePrestador: jest.fn(async () => true) };
  const padron = { uno: jest.fn(async () => ({ id: 'prestador-1', nombre: 'Hostal', correo: 'h@test.test' })) };
  const objetos = { guardar: jest.fn(async () => undefined), borrar: jest.fn(async () => undefined), obtener: jest.fn(async () => Buffer.from('acta')) };
  const audit = { registrar: jest.fn(async () => undefined) };
  const registro = { ejecutar: jest.fn(async (_f: Ficha, _u: string, tx: any) => {
    await tx.operacion(ficha, usuario.id, huellaFicha(ficha));
    await tx.comprobarRuta(ficha, usuario.id);
    await tx.vincular(ficha, usuario.id, fila.id);
    return tx.confirmar(fila.id);
  }) };
  return {
    cx, db, rutas, padron, objetos, audit, registro,
    repo: new RepositorioInspeccionesPostgres(db as never, rutas as never, padron as never, objetos as never, audit as never, registro as never),
  };
}

describe('Repositorio PostgreSQL de inspecciones', () => {
  it('valida formatos admitidos por tipo y normaliza valores anidados para la huella', () => {
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const jpeg = Buffer.from([255, 216, 255, 0]);
    const pdf = Buffer.from('%PDF-1.4');
    expect(archivoValido('FIRMA', 'image/png', png)).toBe(true);
    expect(archivoValido('FIRMA', 'image/jpeg', jpeg)).toBe(false);
    expect(archivoValido('FOTO', 'image/jpeg', jpeg)).toBe(true);
    expect(archivoValido('DESCARGO', 'application/pdf', pdf)).toBe(true);
    expect(archivoValido('OTRO', 'image/png', png)).toBe(false);
    expect(archivoValido('FOTO', 'image/png', Buffer.alloc(0))).toBe(false);
    expect(archivoValido('FOTO', 'image/png', Buffer.alloc(5 * 1024 * 1024 + 1))).toBe(false);
    const estructurada = { ...ficha, formulario: { arreglo: [null, { z: 1, a: true }], valor: 2 } };
    expect(huellaFicha(estructurada)).toMatch(/^[a-f0-9]{64}$/);
    expect(prefijoEstablecimiento('Hotel Santa Rosa Ayacucho')).toBe('SANT');
    expect(prefijoEstablecimiento('Hotel')).toBe('HOTE');
    expect(prefijoEstablecimiento('')).toBe('ACTA');
    expect(codigoActa('Hotel Santa Rosa Ayacucho', '2026-12-15T19:45:00Z', 'fea5613e-1540')).toBe('SANT-20261215-FEA5613E');
    expect(codigoActa('Hotel Sol', 'invalida')).toBe('SOL-00000000');
  });

  it('autoriza, valida, guarda y limpia evidencia si falla su persistencia', async () => {
    const { repo, rutas, padron, objetos, db } = preparar();
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const carga = { prestador_id: ficha.prestador_id, tipo: 'DESCARGO', sha256: sha256(png) } as any;
    const actor = { id: 'prestador-1', rol: 'PRESTADOR', prestador_id: 'prestador-1' } as any;
    await repo.subir({ mimetype: 'image/png', buffer: png }, carga, actor);
    expect(objetos.guardar).toHaveBeenCalled();
    await expect(repo.subir(undefined, carga, actor)).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(repo.subir({ mimetype: 'image/png', buffer: png }, carga, usuario)).rejects.toBeInstanceOf(ForbiddenException);
    const inspector = { ...usuario, rol: 'INSPECTOR' };
    await repo.subir({ mimetype: 'image/png', buffer: png }, { ...carga, tipo: 'FOTO' }, inspector);
    rutas.tienePrestador.mockResolvedValueOnce(false);
    await expect(repo.subir({ mimetype: 'image/png', buffer: png }, { ...carga, tipo: 'FOTO' }, inspector)).rejects.toBeInstanceOf(ForbiddenException);
    (db as any).una.mockRejectedValueOnce(new Error('fallo SQL'));
    await expect(repo.subir({ mimetype: 'image/png', buffer: png }, carga, actor)).rejects.toThrow('fallo SQL');
    expect(objetos.borrar).toHaveBeenCalled();
    padron.uno.mockResolvedValueOnce(undefined as never);
  });

  it('guarda borradores y convierte referencias externas inexistentes', async () => {
    const { repo, rutas, db } = preparar();
    await repo.borrador(ficha, usuario.id);
    rutas.autorizada.mockResolvedValueOnce(undefined as never);
    await expect(repo.borrador(ficha, usuario.id)).rejects.toBeInstanceOf(ForbiddenException);
    rutas.autorizada.mockResolvedValue({ id: 'ruta-1' });
    const error: any = new Error('fk'); error.code = '23503';
    (db as any).transaccion.mockRejectedValueOnce(error);
    await expect(repo.borrador(ficha, usuario.id)).rejects.toBeInstanceOf(UnprocessableEntityException);
    (db as any).una.mockResolvedValueOnce({ ...fila, inspector_id: 'otro' });
    await expect(repo.borrador(ficha, usuario.id)).rejects.toBeInstanceOf(ForbiddenException);
    (db as any).una.mockResolvedValueOnce({ ...fila, huella: 'distinta' });
    await expect(repo.borrador(ficha, usuario.id)).rejects.toThrow('otro contenido');
  });

  it('confirma evidencia, auditoría y outbox, y traduce errores de vínculo', async () => {
    const { repo, db, cx, audit, rutas } = preparar();
    (db as any).filas.mockResolvedValue([{ id: 'foto-1' }, { id: 'firma-1' }]);
    await repo.confirmar(ficha, usuario.id, { actor: usuario.id, origen: 'web', correlacion: 'c1' } as any);
    expect(audit.registrar).toHaveBeenCalled();
    expect(cx.query).toHaveBeenCalled();
    const error = new EvidenciaInvalida('foto inválida');
    const registro = { ejecutar: jest.fn(async () => { throw error; }) };
    const prep = preparar();
    const conFalla = new RepositorioInspeccionesPostgres(prep.db as never, prep.rutas as never, prep.padron as never, prep.objetos as never, prep.audit as never, registro as never);
    await expect(conFalla.confirmar(ficha, usuario.id, {} as any)).rejects.toBeInstanceOf(UnprocessableEntityException);
    const fk: any = new Error('fk'); fk.code = '23503'; registro.ejecutar.mockRejectedValueOnce(fk);
    await expect(conFalla.confirmar(ficha, usuario.id, {} as any)).rejects.toBeInstanceOf(UnprocessableEntityException);
    rutas.autorizada.mockResolvedValueOnce(undefined as never);
  });

  it('aplica visibilidad por rol, valida actas y gestiona plazos y anulación', async () => {
    const { repo, db, objetos, audit, cx } = preparar();
    await repo.listar(usuario);
    await repo.listar({ id: 'p1', rol: 'PRESTADOR', prestador_id: 'p1' } as any);
    await repo.listar({ id: 'c1', rol: 'COORDINADOR', prestador_id: null } as any);
    await expect(repo.propia('op', usuario)).resolves.toBeDefined();
    (db as any).una.mockResolvedValueOnce(undefined);
    await expect(repo.propia('op', usuario)).rejects.toBeInstanceOf(NotFoundException);
    (db as any).una.mockResolvedValueOnce({ ...fila, inspector_id: 'otro' });
    await expect(repo.propia('op', usuario)).rejects.toBeInstanceOf(ForbiddenException);
    (db as any).una.mockResolvedValueOnce({ ...fila, estado: 'BORRADOR' });
    await expect(repo.propia('op', { id: 'prestador-1', rol: 'PRESTADOR', prestador_id: ficha.prestador_id } as any)).rejects.toBeInstanceOf(ForbiddenException);
    (db as any).una.mockResolvedValueOnce({ ...fila, estado: 'EMITIDA', acta_objeto: 'acta', acta_hash: sha256(Buffer.from('acta')), fecha: '2026-12-15T19:00:00Z' });
    const desc = await repo.descargarPdf('op', { ...usuario, rol: 'ADMIN_TI' });
    expect(desc.contenido).toEqual(Buffer.from('acta'));
    expect(desc.archivo).toBe('HOST-20261215-OPERACIO.pdf');
    (db as any).una.mockResolvedValueOnce({ ...fila, estado: 'EMITIDA', acta_objeto: 'acta', acta_hash: sha256(Buffer.from('acta')) });
    await expect(repo.pdf('op', { ...usuario, rol: 'ADMIN_TI' })).resolves.toEqual(Buffer.from('acta'));
    (db as any).una.mockResolvedValueOnce({ ...fila, estado: 'RECIBIDA', acta_objeto: null });
    await expect(repo.pdf('op', usuario)).rejects.toBeInstanceOf(NotFoundException);
    (db as any).una.mockResolvedValueOnce({ ...fila, estado: 'EMITIDA', acta_objeto: 'acta', acta_hash: 'incorrecto' });
    await expect(repo.pdf('op', usuario)).rejects.toBeInstanceOf(UnprocessableEntityException);
    await repo.actualizar('op', {} as any, { plazo: 'mañana' });
    await repo.actualizar('op', {} as any, { motivo: 'corrección' });
    (db as any).una.mockResolvedValueOnce(undefined);
    await expect(repo.actualizar('op', {} as any, { motivo: 'x' })).rejects.toThrow();
    (cx.query as jest.Mock).mockResolvedValueOnce({ rows: [], rowCount: 1 });
    await expect(repo.vincularDescargo('i1', 'p1', 'u1', ['e1'], cx as never)).resolves.toBeUndefined();
    (cx.query as jest.Mock).mockResolvedValueOnce({ rows: [], rowCount: 0 });
    await expect(repo.vincularDescargo('i1', 'p1', 'u1', ['e1'], cx as never)).rejects.toBeInstanceOf(UnprocessableEntityException);
    await repo.metricas('hoy', 'mañana');
    expect(objetos.obtener).toHaveBeenCalled();
    expect(audit.registrar).toHaveBeenCalled();
  });

  it('procesa y despacha trabajos, además de registrar reintentos', async () => {
    const { repo, db, cx, audit, padron } = preparar();
    const procesar = jest.fn(async (_t: any, _a: any, tx: any) => {
      await tx.prestador('p1');
      await tx.contexto({ ...fila, ruta_id: 'ruta-1', inspector_id: 'inspector-1', version: 1, fecha: '2026-12-15T19:00:00Z' });
      await tx.contexto({ ...fila });
      await tx.firma({ id: 'i1' });
      await tx.emitir('i1', 'acta.pdf', 'hash');
      await tx.notificar('i1');
    });
    await repo.trabajar('t1', procesar);
    expect(procesar).toHaveBeenCalled();
    expect(padron.uno).toHaveBeenCalled();
    expect(audit.registrar).toHaveBeenCalled();
    (db as any).una.mockResolvedValueOnce(undefined);
    await repo.trabajar('t1', procesar);
    (db as any).una.mockResolvedValueOnce({ id: 't1', tipo: 'EMITIR', recurso: 'i1' }).mockResolvedValueOnce(undefined);
    await expect(repo.trabajar('t1', procesar)).rejects.toThrow('Inspección no registrada');
    (db as any).una.mockResolvedValueOnce({ id: 't1', tipo: 'EMITIR', recurso: 'i1' }).mockResolvedValueOnce({ ...fila, firma: 'f1' }).mockResolvedValueOnce(undefined);
    const sinFirma = jest.fn(async (_t: any, _a: any, tx: any) => tx.firma({ id: 'i1' }));
    await expect(repo.trabajar('t1', sinFirma)).rejects.toThrow('Firma no encontrada');
    await repo.reintentarTrabajo('t1', new Error('no disponible'));
    await repo.despacharTrabajos(async () => undefined);
    (db as any).filas.mockResolvedValueOnce([{ id: 't2' }]);
    await repo.despacharTrabajos(async () => undefined);
    expect(cx.query).toHaveBeenCalled();
  });
});
