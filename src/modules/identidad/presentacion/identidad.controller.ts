import { Controller,Get,Param,Patch,Post,Req } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { contexto } from '../../auditoria/auditoria.module';
import { Entrada,uuid,Validar } from '../../../infra/http';
import { Publico,Roles,Solicitud } from '../seguridad';
import { Identidad,credenciales,nuevaCuenta,cuentaCambio,secreto } from '../aplicacion/identidad';

@ApiTags('Identidad')
@Controller('auth')
export class AuthController {
  constructor(private s: Identidad) {}
  @Post('login') @Publico()
  login(@Entrada(credenciales) b: z.infer<typeof credenciales>) { return this.s.login(b); }
  @Post('refresh') @Publico()
  refresh(@Entrada(z.object({ renovacion: secreto }).strict()) b: { renovacion: string }) { return this.s.renovar(b.renovacion); }
  @Post('recuperar') @Publico()
  recuperar(@Entrada(credenciales.pick({ email: true })) b: { email: string }) { return this.s.recuperar(b.email); }
  @Post('restablecer') @Publico()
  restablecer(@Entrada(credenciales.pick({ clave: true }).extend({ token: secreto })) b: { token: string; clave: string }) { return this.s.restablecer(b.token,b.clave); }
  @Get('perfil') @ApiBearerAuth()
  perfil(@Req() r: Solicitud) { return r.usuario; }
}

@ApiTags('Usuarios') @ApiBearerAuth()
@Controller('usuarios')
export class UsuariosController {
  constructor(private s: Identidad) {}
  @Get() @Roles('ADMIN_TI') listar() { return this.s.listar(); }
  @Get('inspectores') @Roles('ADMIN_TI','COORDINADOR') inspectores() { return this.s.inspectores(); }
  @Post() @Roles('ADMIN_TI')
  crear(@Entrada(nuevaCuenta) b: z.infer<typeof nuevaCuenta>, @Req() r: Solicitud) { return this.s.crear(b,contexto(r)); }
  @Patch(':id') @Roles('ADMIN_TI')
  cambiar(@Param('id',new Validar(uuid)) id:string,@Entrada(cuentaCambio) b:z.infer<typeof cuentaCambio>,@Req() r:Solicitud) { return this.s.cambiar(id,b,contexto(r)); }
}
