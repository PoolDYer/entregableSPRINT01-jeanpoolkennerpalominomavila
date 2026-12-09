import { PUERTO_IDENTIDAD } from './dominio/persistencia';
import { RepositorioIdentidad } from './infraestructura/repositorio-postgres';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { CorreoModule } from '../../infra/correo';
import { Autorizacion } from './seguridad';
import { Identidad } from './aplicacion/identidad';
import { AuthController,UsuariosController } from './presentacion/identidad.controller';
export { Identidad } from './aplicacion/identidad';

export function secretoJwt() {
  const valor = process.env.JWT_SECRET;
  if (!valor || valor.length < 24) throw new Error('JWT_SECRET necesita al menos 24 caracteres');
  return valor;
}

@Module({ imports: [JwtModule.registerAsync({ useFactory: () => ({ secret: secretoJwt() }) }), AuditoriaModule, CorreoModule],
  providers: [RepositorioIdentidad,{provide:PUERTO_IDENTIDAD,useExisting:RepositorioIdentidad}, Identidad,{provide: APP_GUARD,useClass: Autorizacion}], exports: [Identidad], controllers: [AuthController,UsuariosController] })
export class IdentidadModule {}
