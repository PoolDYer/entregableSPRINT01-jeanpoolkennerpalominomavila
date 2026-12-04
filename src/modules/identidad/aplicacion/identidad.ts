import { PUERTO_IDENTIDAD,PersistenciaIdentidad } from '../dominio/persistencia';
import { BadRequestException,ConflictException,Inject,Injectable,NotFoundException,UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare,hash } from 'bcryptjs';
import { createHash,randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Auditoria,Contexto } from '../../auditoria/auditoria.module';
import { Conexion } from '../../../infra/db';
import { Correo } from '../../../infra/correo';
import { texto,uuid } from '../../../infra/http';
import { roles,Usuario } from '../seguridad';


export const credenciales = z.object({ email: z.string().email(), clave: z.string().min(8).max(72) }).strict();
export const nuevaCuenta = credenciales.extend({ nombre: texto, rol: z.enum(roles), prestador_id: uuid.optional() }).strict();
export const cuentaCambio = z.object({ rol: z.enum(roles).optional(), activo: z.boolean().optional() }).strict().refine(p => p.rol !== undefined || p.activo !== undefined);
export const secreto = z.string().length(64).regex(/^[a-f0-9]+$/);
const resumen = (token: string) => createHash('sha256').update(token).digest('hex');
const generar = () => randomBytes(32).toString('hex');


@Injectable()
export class Identidad {
  constructor(@Inject(PUERTO_IDENTIDAD) private repo:PersistenciaIdentidad, private jwt: JwtService, private auditoria: Auditoria, private correo: Correo) {}

  private async emitir(u: Usuario, cx: Conexion) {
    const renovacion = generar();
    await this.repo.registrarSesion(resumen(renovacion),u.id,u.revision,cx);
    const acceso = await this.jwt.signAsync({ sub: u.id, revision: u.revision }, { expiresIn: '15m' });
    return { acceso, renovacion, usuario: { id: u.id, nombre: u.nombre, rol: u.rol, prestador_id: u.prestador_id } };
  }
  async login(datos: z.infer<typeof credenciales>) {
    const u = await this.repo.buscarCredenciales(datos.email.toLowerCase());
    if (!u?.activo || !await compare(datos.clave, u.clave)) throw new UnauthorizedException('Credenciales inválidas');
    return this.repo.transaccion(cx => this.emitir(u, cx));
  }
  async renovar(token: string) {
    return this.repo.transaccion(async cx => {
      const sesion = await this.repo.consumirSesion(resumen(token),cx);
      const u = sesion && await this.repo.bloquearCuenta(sesion.usuario_id,cx);
      if (!u?.activo || u.revision !== sesion?.revision) throw new UnauthorizedException('Renovación inválida');
      return this.emitir(u, cx);
    });
  }
  async recuperar(email: string) {
    const u = await this.repo.buscarRecuperacion(email.toLowerCase());
    if (!u) return { mensaje: 'Si la cuenta existe, se enviará un enlace.' };
    const token = generar();
    await this.repo.transaccion(async cx => {
      await this.repo.bloquearId(u.id,cx);
      await this.repo.retirarRecuperaciones(u.id,cx);
      await this.repo.registrarRecuperacion(resumen(token),u.id,cx);
    });
    try {
      await this.correo.enviar(u.email, 'Restablecimiento de SIFITUR', 'Abre el enlace temporal: ' + (process.env.WEB_URL ?? 'http://localhost:5173') + '/?recuperacion=' + token);
    } catch {
      await this.repo.cancelarRecuperacion(resumen(token));
    }
    return { mensaje: 'Si la cuenta existe, se enviará un enlace.' };
  }
  async restablecer(token: string, clave: string) {
    const nueva = await hash(clave, 12);
    return this.repo.transaccion(async cx => {
      const r = await this.repo.consumirRecuperacion(resumen(token),cx);
      if (!r) throw new BadRequestException('Enlace inválido o caducado');
      await this.repo.actualizarClave(nueva,r.usuario_id,cx);
      await this.repo.cerrarSesiones(r.usuario_id,cx);
      return { actualizado: true };
    });
  }
  listar() { return this.repo.listar(); }
  inspectores() { return this.repo.inspectores(); }
  inspectorActivo(id: string, cx: Conexion) {
    return this.repo.inspectorActivo(id,cx);
  }
  coordinadores(cx: Conexion) {
    return this.repo.coordinadores(cx);
  }
  async crear(datos: z.infer<typeof nuevaCuenta>, contexto: Contexto) {
    if ((datos.rol === 'PRESTADOR') !== Boolean(datos.prestador_id)) throw new BadRequestException('Solo el rol prestador debe vincularse a un expediente');
    const clave = await hash(datos.clave, 12);
    return this.repo.transaccion(async cx => {
      const u = await this.repo.crear(datos.email.toLowerCase(),datos.nombre,clave,datos.rol,datos.prestador_id??null,cx);
      if (!u) throw new ConflictException('Ya existe una cuenta con ese correo');
      await this.auditoria.registrar(cx, contexto, 'USUARIO_CREADO', u.id);
      return u;
    });
  }
  async cambiar(id: string, cambio: z.infer<typeof cuentaCambio>, contexto: Contexto) {
    return this.repo.transaccion(async cx => {
      const anterior = await this.repo.bloquearCuenta(id,cx);
      if (!anterior) throw new NotFoundException('Cuenta inexistente');
      const rol = cambio.rol ?? anterior.rol;
      if (rol === 'PRESTADOR' && !anterior.prestador_id) throw new BadRequestException('La cuenta necesita un prestador vinculado');
      await this.repo.actualizarCuenta(rol,cambio.activo??anterior.activo,id,cx);
      await this.auditoria.registrar(cx, contexto, 'USUARIO_ACTUALIZADO', id, cambio);
      return { actualizado: true };
    });
  }
}
