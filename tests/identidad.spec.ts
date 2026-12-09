import { BadRequestException, ConflictException, ExecutionContext, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { Autorizacion, Solicitud } from '../src/modules/identidad/seguridad';
import { Identidad, cuentaCambio, credenciales, nuevaCuenta, secreto } from '../src/modules/identidad/aplicacion/identidad';
import { IdentidadModule, secretoJwt } from '../src/modules/identidad/identidad.module';
import { PersistenciaIdentidad } from '../src/modules/identidad/dominio/persistencia';
import { Usuario } from '../src/modules/identidad/dominio/usuario';
import { Auditoria, Contexto } from '../src/modules/auditoria/auditoria.module';
import { Correo } from '../src/infra/correo';
import { BaseDatos, Conexion } from '../src/infra/db';

const sha = (v: string) => createHash('sha256').update(v).digest('hex');

describe('Guardia Autorizacion y esquemas de Identidad', () => {
  it('exige una clave JWT de al menos 24 caracteres al configurar el módulo', () => {
    const proveedor = (Reflect.getMetadata('imports', IdentidadModule) as any[])[0].providers[0];
    const factory = proveedor.useFactory as () => { secret: string };
    const anterior = process.env.JWT_SECRET;
    try {
      delete process.env.JWT_SECRET;
      expect(() => secretoJwt()).toThrow('JWT_SECRET necesita al menos 24 caracteres');
      process.env.JWT_SECRET = 'corta';
      expect(() => secretoJwt()).toThrow('JWT_SECRET necesita al menos 24 caracteres');
      process.env.JWT_SECRET = 'clave-jwt-de-prueba-de-24-caracteres';
      expect(factory()).toEqual({ secret: process.env.JWT_SECRET });
    } finally {
      if (anterior === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = anterior;
    }
  });

  const usuarioBase: Usuario = {
    id: 'u-1',
    email: 'coord@sifitur.test',
    nombre: 'Coordinadora',
    rol: 'COORDINADOR',
    activo: true,
    prestador_id: null,
    revision: 3,
  };

  function crearContexto(authHeader?: string) {
    const req = { headers: authHeader ? { authorization: authHeader } : {} } as Solicitud;
    const ctx = {
      getHandler: () => 'handler',
      getClass: () => 'class',
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return { req, ctx };
  }

  it('permite rutas marcadas como públicas sin requerir token', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValueOnce(true) } as unknown as Reflector;
    const guard = new Autorizacion(reflector, {} as JwtService, {} as BaseDatos);
    const { req, ctx } = crearContexto();
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rechaza solicitudes sin Bearer, con JWT inválido o con sesión revocada', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const jwt = {
      verifyAsync: jest.fn()
        .mockRejectedValueOnce(new Error('expired'))
        .mockResolvedValue({ sub: 'u-1', revision: 3 }),
    } as unknown as JwtService;
    const db = {
      una: jest.fn()
        .mockResolvedValueOnce({ ...usuarioBase, activo: false })
        .mockResolvedValueOnce({ ...usuarioBase, revision: 4 }),
    } as unknown as BaseDatos;

    const guard = new Autorizacion(reflector, jwt, db);
    await expect(guard.canActivate(crearContexto().ctx)).rejects.toThrow(new UnauthorizedException('Sesión requerida'));
    await expect(guard.canActivate(crearContexto('Basic abc').ctx)).rejects.toThrow(UnauthorizedException);
    await expect(guard.canActivate(crearContexto('Bearer bad').ctx)).rejects.toThrow(new UnauthorizedException('Sesión inválida o caducada'));
    await expect(guard.canActivate(crearContexto('Bearer ok').ctx)).rejects.toThrow(new UnauthorizedException('Sesión revocada'));
    await expect(guard.canActivate(crearContexto('Bearer ok').ctx)).rejects.toThrow(new UnauthorizedException('Sesión revocada'));
  });

  it('aplica verificación de roles y adjunta el usuario autenticado', async () => {
    const reflector = {
      getAllAndOverride: jest.fn()
        .mockReturnValueOnce(false).mockReturnValueOnce(['ADMIN_TI'])
        .mockReturnValueOnce(false).mockReturnValueOnce(['COORDINADOR']),
    } as unknown as Reflector;
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ sub: 'u-1', revision: 3 }) } as unknown as JwtService;
    const db = { una: jest.fn().mockResolvedValue(usuarioBase) } as unknown as BaseDatos;
    const guard = new Autorizacion(reflector, jwt, db);

    await expect(guard.canActivate(crearContexto('Bearer ok').ctx)).rejects.toThrow(new ForbiddenException('Rol sin acceso'));
    const ok = crearContexto('Bearer ok');
    await expect(guard.canActivate(ok.ctx)).resolves.toBe(true);
    expect(ok.req.usuario).toEqual(usuarioBase);
  });

  it('valida estrictamente esquemas Zod de credenciales, cuentas y token secreto', () => {
    expect(credenciales.safeParse({ email: 'a@b.pe', clave: 'Password123' }).success).toBe(true);
    expect(credenciales.safeParse({ email: 'invalido', clave: '123' }).success).toBe(false);
    expect(nuevaCuenta.safeParse({ email: 'a@b.pe', clave: 'Password123', nombre: 'Ana', rol: 'INSPECTOR', extra: 1 }).success).toBe(false);
    expect(secreto.safeParse('a'.repeat(64)).success).toBe(true);
    expect(secreto.safeParse('G'.repeat(64)).success).toBe(false);
  });
});

describe('Servicio Identidad (login, rotación, recuperación, RBAC y auditoría)', () => {
  const cx = {} as Conexion;
  const ctxAuditoria: Contexto = { actor: 'admin-1', origen: '127.0.0.1', correlacion: 'corr-1' };

  function crearServicio(repoOverrides: Partial<PersistenciaIdentidad> = {}) {
    const repo = {
      transaccion: jest.fn(async <T>(fn: (c: Conexion) => Promise<T>) => fn(cx)),
      registrarSesion: jest.fn().mockResolvedValue(undefined),
      buscarCredenciales: jest.fn(),
      consumirSesion: jest.fn(),
      bloquearCuenta: jest.fn(),
      buscarRecuperacion: jest.fn(),
      bloquearId: jest.fn().mockResolvedValue(undefined),
      retirarRecuperaciones: jest.fn().mockResolvedValue(undefined),
      registrarRecuperacion: jest.fn().mockResolvedValue(undefined),
      cancelarRecuperacion: jest.fn().mockResolvedValue(undefined),
      consumirRecuperacion: jest.fn(),
      actualizarClave: jest.fn().mockResolvedValue(undefined),
      cerrarSesiones: jest.fn().mockResolvedValue(undefined),
      listar: jest.fn().mockResolvedValue([]),
      inspectores: jest.fn().mockResolvedValue([]),
      inspectorActivo: jest.fn().mockResolvedValue(true),
      coordinadores: jest.fn().mockResolvedValue([]),
      crear: jest.fn(),
      actualizarCuenta: jest.fn().mockResolvedValue(undefined),
      ...repoOverrides,
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('jwt.firmado') } as unknown as JwtService;
    const auditoria = { registrar: jest.fn().mockResolvedValue(undefined) } as unknown as Auditoria;
    const correo = { enviar: jest.fn().mockResolvedValue(undefined) } as unknown as Correo;
    return { servicio: new Identidad(repo as unknown as PersistenciaIdentidad, jwt, auditoria, correo), repo, jwt, auditoria, correo };
  }

  it('autentica con bcrypt real, normaliza correo y almacena SHA-256 del token de renovación', async () => {
    const claveHash = await hash('ClaveSegura2026', 4);
    const usuario: Usuario = { id: 'u-1', email: 'insp@sifitur.test', nombre: 'Insp', rol: 'INSPECTOR', activo: true, prestador_id: null, revision: 2 };
    const { servicio, repo, jwt } = crearServicio({
      buscarCredenciales: jest.fn().mockResolvedValue({ ...usuario, clave: claveHash }),
    });

    const sesion = await servicio.login({ email: 'INSP@SIFITUR.TEST', clave: 'ClaveSegura2026' });
    expect(sesion.acceso).toBe('jwt.firmado');
    expect(sesion.renovacion).toMatch(/^[a-f0-9]{64}$/);
    expect(repo.buscarCredenciales).toHaveBeenCalledWith('insp@sifitur.test');
    expect(repo.registrarSesion).toHaveBeenCalledWith(sha(sesion.renovacion), 'u-1', 2, cx);
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 'u-1', revision: 2 }, { expiresIn: '15m' });
  });

  it('rechaza contraseña errónea o cuenta inactiva sin emitir sesión', async () => {
    const claveHash = await hash('Correcta123', 4);
    const { servicio, repo } = crearServicio({
      buscarCredenciales: jest.fn()
        .mockResolvedValueOnce({ id: 'u-1', email: 'a@b.pe', nombre: 'A', rol: 'INSPECTOR', activo: true, prestador_id: null, revision: 1, clave: claveHash })
        .mockResolvedValueOnce({ id: 'u-2', email: 'b@b.pe', nombre: 'B', rol: 'INSPECTOR', activo: false, prestador_id: null, revision: 1, clave: claveHash }),
    });
    await expect(servicio.login({ email: 'a@b.pe', clave: 'Incorrecta' })).rejects.toThrow(UnauthorizedException);
    await expect(servicio.login({ email: 'b@b.pe', clave: 'Correcta123' })).rejects.toThrow(UnauthorizedException);
    expect(repo.registrarSesion).not.toHaveBeenCalled();
  });

  it('rota el token de renovación y rechaza cuando cambia la revisión de la cuenta', async () => {
    const { servicio, repo } = crearServicio({
      consumirSesion: jest.fn()
        .mockResolvedValueOnce({ usuario_id: 'u-1', revision: 1 })
        .mockResolvedValueOnce({ usuario_id: 'u-1', revision: 1 }),
      bloquearCuenta: jest.fn()
        .mockResolvedValueOnce({ id: 'u-1', email: 'a@b.pe', nombre: 'A', rol: 'COORDINADOR', activo: true, prestador_id: null, revision: 1 })
        .mockResolvedValueOnce({ id: 'u-1', email: 'a@b.pe', nombre: 'A', rol: 'COORDINADOR', activo: true, prestador_id: null, revision: 2 }),
    });
    const r = await servicio.renovar('a'.repeat(64));
    expect(r.acceso).toBe('jwt.firmado');
    expect(repo.registrarSesion).toHaveBeenCalledTimes(1);
    await expect(servicio.renovar('a'.repeat(64))).rejects.toThrow(new UnauthorizedException('Renovación inválida'));
  });

  it('mantiene respuesta uniforme en recuperar() y cancela token si falla el envío SMTP', async () => {
    const { servicio, repo, correo } = crearServicio({
      buscarRecuperacion: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 'u-9', email: 'u9@sifitur.test' }),
    });
    await expect(servicio.recuperar('noexiste@sifitur.test')).resolves.toEqual({ mensaje: 'Si la cuenta existe, se enviará un enlace.' });
    expect(correo.enviar).not.toHaveBeenCalled();

    const webAnterior = process.env.WEB_URL;
    delete process.env.WEB_URL;
    jest.mocked(correo.enviar).mockRejectedValueOnce(new Error('SMTP caído'));
    await expect(servicio.recuperar('u9@sifitur.test')).resolves.toEqual({ mensaje: 'Si la cuenta existe, se enviará un enlace.' });
    expect(repo.registrarRecuperacion).toHaveBeenCalledTimes(1);
    expect(repo.cancelarRecuperacion).toHaveBeenCalledTimes(1);
    expect(correo.enviar).toHaveBeenCalledWith('u9@sifitur.test', 'Restablecimiento de SIFITUR', expect.stringContaining('http://localhost:5173'));
    if (webAnterior === undefined) delete process.env.WEB_URL; else process.env.WEB_URL = webAnterior;
  });

  it('restablece contraseña cerrando sesiones previas y valida vínculo prestador al crear o editar cuentas', async () => {
    const { servicio, repo, auditoria } = crearServicio({
      consumirRecuperacion: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ usuario_id: 'u-5' }),
      crear: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 'u-new', email: 'p@b.pe', nombre: 'P', rol: 'INSPECTOR', activo: true, prestador_id: null }),
      bloquearCuenta: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({ id: 'u-2', email: 'c@b.pe', nombre: 'C', rol: 'INSPECTOR', activo: true, prestador_id: null, revision: 1 }),
    });

    await expect(servicio.restablecer('b'.repeat(64), 'NuevaClave123')).rejects.toThrow(BadRequestException);
    await expect(servicio.restablecer('b'.repeat(64), 'NuevaClave123')).resolves.toEqual({ actualizado: true });
    expect(repo.cerrarSesiones).toHaveBeenCalledWith('u-5', cx);

    await expect(servicio.crear({ email: 'p@b.pe', nombre: 'P', clave: 'Password123', rol: 'PRESTADOR' }, ctxAuditoria)).rejects.toThrow(BadRequestException);
    await expect(servicio.crear({ email: 'p@b.pe', nombre: 'P', clave: 'Password123', rol: 'INSPECTOR' }, ctxAuditoria)).rejects.toThrow(ConflictException);
    await expect(servicio.crear({ email: 'p@b.pe', nombre: 'P', clave: 'Password123', rol: 'INSPECTOR' }, ctxAuditoria)).resolves.toMatchObject({ id: 'u-new' });
    expect(auditoria.registrar).toHaveBeenCalledWith(cx, ctxAuditoria, 'USUARIO_CREADO', 'u-new');

    await expect(servicio.cambiar('u-x', { activo: false }, ctxAuditoria)).rejects.toThrow(NotFoundException);
    await expect(servicio.cambiar('u-2', { rol: 'PRESTADOR' }, ctxAuditoria)).rejects.toThrow(BadRequestException);
  });

  it('cubre cambios de cuenta válidos, delegaciones y esquema de actualización', async () => {
    const usuario: Usuario = { id: 'u-8', email: 'i@test.test', nombre: 'Inspectora', rol: 'INSPECTOR', activo: true, prestador_id: null, revision: 1 };
    const { servicio, repo } = crearServicio({
      bloquearCuenta: jest.fn().mockResolvedValue(usuario),
      crear: jest.fn().mockResolvedValue({ id: 'p-1', email: 'p@test.test', nombre: 'Prestador', rol: 'PRESTADOR' }),
    });
    expect(cuentaCambio.safeParse({ activo: false }).success).toBe(true);
    expect(cuentaCambio.safeParse({}).success).toBe(false);
    await expect(servicio.cambiar('u-8', { activo: false }, ctxAuditoria)).resolves.toEqual({ actualizado: true });
    await expect(servicio.cambiar('u-8', { rol: 'COORDINADOR' }, ctxAuditoria)).resolves.toEqual({ actualizado: true });
    await expect(servicio.crear({ email: 'p@test.test', nombre: 'Prestador', clave: 'Password123', rol: 'PRESTADOR', prestador_id: 'p-1' }, ctxAuditoria)).resolves.toMatchObject({ id: 'p-1' });
    await servicio.listar();
    await servicio.inspectores();
    await servicio.inspectorActivo('u-8', cx);
    await servicio.coordinadores(cx);
    expect(repo.actualizarCuenta).toHaveBeenCalledTimes(2);
  });
});
