import { RepositorioAuditoria } from '../src/modules/auditoria/infraestructura/repositorio-postgres';
import { RepositorioIdentidad } from '../src/modules/identidad/infraestructura/repositorio-postgres';
import { RepositorioOperativos } from '../src/modules/operativos/infraestructura/repositorio-postgres';
import { RepositorioPadron } from '../src/modules/padron/infraestructura/repositorio-postgres';
import { RepositorioSubsanaciones } from '../src/modules/subsanaciones/infraestructura/repositorio-postgres';

function baseDatos() {
  const cx = { query: jest.fn(async () => ({ rows: [], rowCount: 1 })) };
  const db = {
    pool: cx,
    filas: jest.fn(async () => []),
    una: jest.fn(async () => ({ id: 'registro' })),
    transaccion: jest.fn(async (trabajo: (conexion: any) => unknown) => trabajo(cx)),
  };
  return { db: db as never, cx };
}

describe('Adaptadores PostgreSQL', () => {
  it('cubre las consultas y operaciones del repositorio de identidad', async () => {
    const { db, cx } = baseDatos();
    const repo = new RepositorioIdentidad(db);
    const contexto = { actor: null, origen: 'prueba', correlacion: 'c-1' };
    await repo.transaccion(async conexion => conexion.query('SELECT 1'));
    await repo.registrarSesion('hash', 'u1', 1, cx as never);
    await repo.buscarCredenciales('a@b.test');
    await repo.consumirSesion('hash', cx as never);
    await repo.bloquearCuenta('u1', cx as never);
    await repo.buscarRecuperacion('a@b.test');
    await repo.bloquearId('u1', cx as never);
    await repo.retirarRecuperaciones('u1', cx as never);
    await repo.registrarRecuperacion('hash', 'u1', cx as never);
    await repo.cancelarRecuperacion('hash');
    await repo.consumirRecuperacion('hash', cx as never);
    await repo.actualizarClave('clave', 'u1', cx as never);
    await repo.cerrarSesiones('u1', cx as never);
    await repo.listar();
    await repo.inspectores();
    await repo.inspectorActivo('u1', cx as never);
    await repo.coordinadores(cx as never);
    await repo.crear('a@b.test', 'Cuenta', 'hash', 'INSPECTOR', null, cx as never);
    await repo.actualizarCuenta('INSPECTOR', false, 'u1', cx as never);
    expect(cx.query).toHaveBeenCalled();
    expect((db as any).una).toHaveBeenCalled();
  });

  it('cubre las operaciones de padrón y sus parámetros opcionales', async () => {
    const { db, cx } = baseDatos();
    const repo = new RepositorioPadron(db);
    await repo.transaccion(async conexion => conexion.query('SELECT 1'));
    await repo.iniciarRevision('2026-12-04', cx as never);
    await repo.revisarDocumentos('2026-12-04', '2027-01-04', cx as never);
    await repo.crearAvisos(['u1'], '2026-12-04', '2027-01-04', cx as never);
    await repo.revision();
    await repo.cambiarRevision(cx as never);
    await repo.listar();
    await repo.marcas();
    await repo.marcas('Huamanga');
    await repo.uno('p1');
    await repo.uno('p1', cx as never);
    await repo.documentos('p1');
    await repo.bloquear('p1', cx as never);
    await repo.guardarHistorial('p1', { nombre: 'Local' }, cx as never);
    await repo.actualizarPrestador([], 'PENDIENTE', 'p1', cx as never);
    await repo.crearPrestador([], 'PENDIENTE', cx as never);
    await repo.guardarDocumento('p1', 'ITSE', 'n1', '2027-01-01', 'VIGENTE', cx as never);
    await repo.documentosFormalidad('p1', cx as never);
    await repo.verificarFormalidad('p1', cx as never);
    await repo.formalidad('p1', true, cx as never);
    await repo.avisos('u1', '2026-12-04');
    await repo.vencidos('p1', '2026-12-04');
    await repo.antecedentes('p1');
    await repo.actualizarAntecedentes('p1', { clausuras: 0 }, cx as never);
    await repo.visitas(['p1']);
    await repo.publico('hotel', undefined, '2026-12-04', { categoria: '', distrito: '' });
    await repo.publico('12345678901', 'p1', '2026-12-04', { categoria: 'hotel', distrito: 'Huamanga' }, cx as never);
    expect((db as any).filas.mock.calls.length).toBeGreaterThan(5);
  });

  it('cubre creación y asignación de rutas, incluido control de versión', async () => {
    const { db, cx } = baseDatos();
    const identidad = { inspectorActivo: jest.fn(async () => ({ id: 'i1' })) };
    const auditoria = { registrar: jest.fn(async () => undefined) };
    const repo = new RepositorioOperativos(db, identidad as never, auditoria as never);
    await repo.listar();
    await repo.crear({ nombre: 'Operativo', inicio: 'hoy', fin: 'mañana', poligono: {} } as never, {} as never);
    await repo.asignar('o1', { inspector: 'i1', prestadores: ['p1', 'p1'], version: 0 } as never, {} as never);
    await repo.asignar('o1', { inspector: 'i1', prestadores: ['p1'], version: 2 } as never, {} as never);
    await repo.rutas('o1');
    await repo.propias('i1');
    await repo.autorizada('i1', 'p1', 'r1', 1, cx as never);
    await repo.tienePrestador('i1', 'p1');
    identidad.inspectorActivo.mockResolvedValueOnce(undefined as never);
    await expect(repo.asignar('o1', { inspector: 'i1', prestadores: ['p1'], version: 0 } as never, {} as never)).rejects.toThrow();
    identidad.inspectorActivo.mockResolvedValue({ id: 'i1' });
    (db as any).una.mockResolvedValueOnce(undefined);
    await expect(repo.asignar('o1', { inspector: 'i1', prestadores: ['p1'], version: 0 } as never, {} as never)).rejects.toThrow();
    (db as any).una.mockResolvedValueOnce(undefined);
    await expect(repo.asignar('o1', { inspector: 'i1', prestadores: ['p1'], version: 2 } as never, {} as never)).rejects.toThrow();
  });

  it('cubre auditoría y subsanaciones', async () => {
    const { db, cx } = baseDatos();
    const audit = new RepositorioAuditoria(db);
    await audit.registrar(cx as never, { actor: null, origen: 'prueba', correlacion: 'c1' }, 'ALTA', 'r1');
    await audit.listar();
    const repo = new RepositorioSubsanaciones(db);
    await repo.transaccion(async conexion => conexion.query('SELECT 1'));
    await repo.delAutor('u1');
    await repo.listar();
    await repo.crear('i1', 'u1', 'texto', ['e1'], new Date(), cx as never);
    await repo.evaluar('d1', 'ACEPTADO', 'motivo', 'u1', cx as never);
    expect(cx.query).toHaveBeenCalled();
  });
});
