import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuditoriaController } from '../src/modules/auditoria/presentacion/auditoria.controller';
import { ConsultaController } from '../src/modules/consulta/presentacion/consulta.controller';
import { AuthController, UsuariosController } from '../src/modules/identidad/presentacion/identidad.controller';
import { IndicadoresController } from '../src/modules/indicadores/presentacion/indicadores.controller';
import { esquemaFicha, InspeccionesController } from '../src/modules/inspecciones/presentacion/inspection.controller';
import { anillo, operativo, ruta, OperativosController } from '../src/modules/operativos/presentacion/operativos.controller';
import { PadronController } from '../src/modules/padron/presentacion/padron.controller';
import { SubsanacionesController } from '../src/modules/subsanaciones/presentacion/subsanaciones.controller';

const request = { usuario: { id: 'u1', rol: 'COORDINADOR', prestador_id: 'p1' }, ip: '127.0.0.1', id: 'req-1' } as any;

describe('Controladores HTTP', () => {
  it('valida que el polígono cierre, el operativo tenga fechas ordenadas y la ficha use dos evidencias', () => {
    const coords = [[0, 0], [1, 0], [1, 1], [0, 0]];
    expect(anillo.safeParse(coords).success).toBe(true);
    expect(anillo.safeParse([[0, 0], [1, 0], [1, 1], [2, 2]]).success).toBe(false);
    const base = { nombre: 'Operativo', inicio: '2026-12-04T10:00:00Z', fin: '2026-12-04T11:00:00Z', poligono: { type: 'Polygon', coordinates: [coords] } };
    expect(operativo.safeParse(base).success).toBe(true);
    expect(operativo.safeParse({ ...base, fin: base.inicio }).success).toBe(false);
    expect(ruta.safeParse({ inspector: '00000000-0000-4000-8000-000000000001', prestadores: ['00000000-0000-4000-8000-000000000002'], version: 0 }).success).toBe(true);
    const ficha = { operacion: '00000000-0000-4000-8000-000000000001', prestador_id: '00000000-0000-4000-8000-000000000002', ruta_id: '00000000-0000-4000-8000-000000000003', version: 1, formulario: {}, foto: '00000000-0000-4000-8000-000000000004', firma: '00000000-0000-4000-8000-000000000005' };
    expect(esquemaFicha.safeParse(ficha).success).toBe(true);
    expect(esquemaFicha.safeParse({ ...ficha, firma: ficha.foto }).success).toBe(false);
  });

  it('delega auditoría y controla la respuesta de consulta pública', async () => {
    const auditoria = { listar: jest.fn(async () => []) };
    await expect(new AuditoriaController(auditoria as never).listar()).resolves.toEqual([]);
    const servicio = { consulta: jest.fn(async () => ({ datos: [{ id: 'p1' }], cache: 'ACIERTO' })) };
    const controller = new ConsultaController(servicio as never);
    const res = { setHeader: jest.fn() } as any;
    await expect(controller.directorio('  hotel  ', ' Hospedaje ', undefined, res)).resolves.toEqual([{ id: 'p1' }]);
    expect(servicio.consulta).toHaveBeenCalledWith('hotel', undefined, { categoria: 'Hospedaje', distrito: '' });
    expect(res.setHeader).toHaveBeenCalledWith('X-Sifitur-Cache', 'ACIERTO');
    await expect(controller.qr('00000000-0000-4000-8000-000000000001', res)).resolves.toEqual({ id: 'p1' });
    servicio.consulta.mockResolvedValueOnce({ datos: [], cache: 'FALLO' });
    await expect(controller.qr('00000000-0000-4000-8000-000000000001', res)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('delega autenticación y administración de cuentas con contexto de auditoría', async () => {
    const s = {
      login: jest.fn(), renovar: jest.fn(), recuperar: jest.fn(), restablecer: jest.fn(),
      listar: jest.fn(), inspectores: jest.fn(), crear: jest.fn(), cambiar: jest.fn(),
    };
    const auth = new AuthController(s as never);
    auth.login({ email: 'a@test.test', clave: '12345678' } as any);
    auth.refresh({ renovacion: 'token' }); auth.recuperar({ email: 'a@test.test' });
    auth.restablecer({ token: 'token', clave: '12345678' });
    expect(auth.perfil(request)).toBe(request.usuario);
    const usuarios = new UsuariosController(s as never);
    usuarios.listar(); usuarios.inspectores();
    usuarios.crear({ email: 'a@test.test', nombre: 'A', clave: '12345678', rol: 'INSPECTOR' } as any, request);
    usuarios.cambiar('u2', { activo: false }, request);
    expect(s.crear).toHaveBeenCalledWith(expect.any(Object), { actor: 'u1', origen: '127.0.0.1', correlacion: 'req-1' });
    expect(s.cambiar).toHaveBeenCalled();
  });

  it('responde a indicadores en GeoJSON, XLSX y PDF y rechaza formato desconocido', async () => {
    const s = { datos: jest.fn(async () => ({ geojson: '{"type":"FeatureCollection"}' })) };
    const exportador = { excel: jest.fn(async () => Buffer.from('xlsx')), pdf: jest.fn() };
    const controller = new IndicadoresController(s as never, exportador as never);
    const res = { type: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis() } as any;
    await expect(controller.resumen({})).resolves.toEqual({ geojson: '{"type":"FeatureCollection"}' });
    await controller.exportar('geojson', {}, res);
    await controller.exportar('xlsx', {}, res);
    await controller.exportar('pdf', {}, res);
    await expect(controller.exportar('csv', {}, res)).rejects.toBeInstanceOf(BadRequestException);
    expect(res.type).toHaveBeenCalledWith('application/pdf');
    expect(exportador.pdf).toHaveBeenCalled();
  });

  it('maneja inspecciones, respuestas PDF y conflicto de confirmación', async () => {
    const s = {
      subir: jest.fn(), borrador: jest.fn(), confirmar: jest.fn(), listar: jest.fn(), propia: jest.fn(),
      pdf: jest.fn(async () => Buffer.from('pdf')), actualizar: jest.fn(),
    };
    const controller = new InspeccionesController(s as never);
    const f = { operacion: 'op1' } as any;
    controller.subir({ mimetype: 'image/png', buffer: Buffer.from('x') }, { tipo: 'FOTO' } as any, request);
    controller.guardar(f, request);
    expect(() => controller.confirmar('op2', f, request)).toThrow(ConflictException);
    controller.confirmar('op1', f, request);
    controller.listar(request); controller.recuperar('op1', request);
    const res = { type: jest.fn().mockReturnThis(), send: jest.fn() } as any;
    await controller.pdf('op1', request, res);
    expect(res.send).toHaveBeenCalledWith(Buffer.from('pdf'));

    const conArchivo = {
      ...s,
      descargarPdf: jest.fn(async () => ({ contenido: Buffer.from('pdf2'), archivo: 'SANT-20261215-OP1.pdf' })),
    };
    const resHeader = { setHeader: jest.fn(), type: jest.fn().mockReturnThis(), send: jest.fn() } as any;
    await new InspeccionesController(conArchivo as never).pdf('op1', request, resHeader);
    expect(resHeader.setHeader).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename="SANT-20261215-OP1.pdf"');
    expect(resHeader.send).toHaveBeenCalledWith(Buffer.from('pdf2'));

    controller.plazo('op1', { plazo: '2026-12-10T12:00:00Z' }, request);
    controller.anular('op1', { motivo: 'cierre' }, request);
    expect(s.confirmar).toHaveBeenCalled();
  });

  it('delega rutas, padrón, riesgos y subsanaciones', async () => {
    const rutas = { listar: jest.fn(), crear: jest.fn(), rutas: jest.fn(), asignar: jest.fn() };
    const consultas = { propias: jest.fn() };
    const ops = new OperativosController(rutas as never, consultas as never);
    ops.listar(); ops.crear({} as any, request); ops.rutas('op1'); ops.asignar('op1', {} as any, request); ops.propias(request);

    const padron = { listar: jest.fn(), geocodificar: jest.fn(), avisos: jest.fn(), antecedentes: jest.fn(), detalle: jest.fn(), guardar: jest.fn(), guardarDocumento: jest.fn(), formalidad: jest.fn() };
    const riesgo = { ejecutar: jest.fn() };
    const p = new PadronController(padron as never, riesgo as never);
    p.listar(); p.geocodificar('Jr. Lima 166', 'Ayacucho'); p.geocodificar(undefined, undefined); p.avisos(request); p.riesgo('p1'); p.antecedentes('p1', {}, request); p.detalle('p1', request);
    p.crear({} as any, request); p.actualizar('p1', {} as any, request); p.doc('p1', {} as any, request); p.formal('p1', { formal: true }, request);

    const subsanaciones = { listar: jest.fn(), enviar: jest.fn(), evaluar: jest.fn() };
    const s = new SubsanacionesController(subsanaciones as never);
    s.listar(request); s.enviar({} as any, request); s.evaluar('d1', {} as any, request);
    expect(rutas.asignar).toHaveBeenCalled();
    expect(padron.guardar).toHaveBeenCalledTimes(2);
    expect(subsanaciones.evaluar).toHaveBeenCalled();
  });
});
