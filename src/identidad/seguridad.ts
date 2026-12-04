import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { BaseDatos } from '../infra/db';

export const roles = ['ADMIN_TI', 'COORDINADOR', 'INSPECTOR', 'PRESTADOR'] as const;
export type Rol = typeof roles[number];
export type Usuario = { id: string; email: string; nombre: string; rol: Rol; activo: boolean; prestador_id: string | null; revision: number };
export type Solicitud = Request & { usuario: Usuario; id: string };
export const Publico = () => SetMetadata('publico', true);
export const Roles = (...permitidos: Rol[]) => SetMetadata('roles', permitidos);

@Injectable()
export class Autorizacion implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, private readonly db: BaseDatos) {}
  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<Solicitud>();
    req.id = randomUUID();
    const destinos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('publico', destinos)) return true;
    const [esquema, clave] = (req.headers.authorization ?? '').split(' ');
    if (esquema !== 'Bearer' || !clave) throw new UnauthorizedException('Sesión requerida');
    let sesion: { sub: string; revision: number };
    try { sesion = await this.jwt.verifyAsync(clave); }
    catch { throw new UnauthorizedException('Sesión inválida o caducada'); }
    const usuario = await this.db.una<Usuario>('SELECT id,email,nombre,rol,activo,prestador_id,revision FROM usuarios WHERE id=$1', [sesion.sub]);
    if (!usuario?.activo || usuario.revision !== sesion.revision) throw new UnauthorizedException('Sesión revocada');
    const permitidos = this.reflector.getAllAndOverride<Rol[]>('roles', destinos);
    if (permitidos && !permitidos.includes(usuario.rol)) throw new ForbiddenException('Rol sin acceso');
    req.usuario = usuario;
    return true;
  }
}
