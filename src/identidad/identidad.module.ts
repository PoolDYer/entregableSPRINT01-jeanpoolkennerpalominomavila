import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Req, UnauthorizedException } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Auditoria, AuditoriaModule, contexto, Contexto } from '../auditoria/auditoria.module';
import { BaseDatos, Conexion } from '../infra/db';
import { Correo, CorreoModule } from '../infra/correo';
import { texto, uuid, Validar } from '../infra/http';
import { Autorizacion, Publico, roles, Roles, Solicitud, Usuario } from './seguridad';

const credenciales = z.object({ email: z.string().email(), clave: z.string().min(8).max(72) }).strict();
const nuevaCuenta = credenciales.extend({ nombre: texto, rol: z.enum(roles), prestador_id: uuid.optional() }).strict();
const cuentaCambio = z.object({ rol: z.enum(roles).optional(), activo: z.boolean().optional() }).strict().refine(p => p.rol !== undefined || p.activo !== undefined);
const secreto = z.string().length(64).regex(/^[a-f0-9]+$/);
const resumen = (token: string) => createHash('sha256').update(token).digest('hex');
const generar = () => randomBytes(32).toString('hex');

function secretoJwt() {
  const valor = process.env.JWT_SECRET;
  if (!valor || valor.length < 24) throw new Error('JWT_SECRET necesita al menos 24 caracteres');
  return valor;
}

@Injectable()
export class Identidad {
  constructor(private db: BaseDatos, private jwt: JwtService, private auditoria: Auditoria, private correo: Correo) {}

  private async emitir(u: Usuario, cx: Conexion) {
    const renovacion = generar();
    await cx.query("INSERT INTO sesiones(hash,usuario_id,vence,revision) VALUES($1,$2,now()+interval '7 days',$3)", [resumen(renovacion), u.id, u.revision]);
    const acceso = await this.jwt.signAsync({ sub: u.id, revision: u.revision }, { expiresIn: '15m' });
    return { acceso, renovacion, usuario: { id: u.id, nombre: u.nombre, rol: u.rol, prestador_id: u.prestador_id } };
  }
  async login(datos: z.infer<typeof credenciales>) {
    const u = await this.db.una<Usuario & { clave: string }>('SELECT * FROM usuarios WHERE email=$1', [datos.email.toLowerCase()]);
    if (!u?.activo || !await compare(datos.clave, u.clave)) throw new UnauthorizedException('Credenciales inválidas');
    return this.db.transaccion(cx => this.emitir(u, cx));
  }
  async renovar(token: string) {
    return this.db.transaccion(async cx => {
      const sesion = await this.db.una<{ usuario_id: string; revision: number }>('DELETE FROM sesiones WHERE hash=$1 AND vence>now() RETURNING usuario_id,revision', [resumen(token)], cx);
      const u = sesion && await this.db.una<Usuario>('SELECT * FROM usuarios WHERE id=$1 FOR UPDATE', [sesion.usuario_id], cx);
      if (!u?.activo || u.revision !== sesion?.revision) throw new UnauthorizedException('Renovación inválida');
      return this.emitir(u, cx);
    });
  }
  async recuperar(email: string) {
    const u = await this.db.una<Usuario>('SELECT id,email FROM usuarios WHERE activo AND email=$1', [email.toLowerCase()]);
    if (!u) return { mensaje: 'Si la cuenta existe, se enviará un enlace.' };
    const token = generar();
    await this.db.transaccion(async cx => {
      await cx.query('SELECT id FROM usuarios WHERE id=$1 FOR UPDATE', [u.id]);
      await cx.query('DELETE FROM recuperaciones WHERE usuario_id=$1', [u.id]);
      await cx.query("INSERT INTO recuperaciones VALUES($1,$2,now()+interval '20 minutes')", [resumen(token), u.id]);
    });
    try {
      await this.correo.enviar(u.email, 'Restablecimiento de SIFITUR', 'Abre el enlace temporal: ' + (process.env.WEB_URL ?? 'http://localhost:5173') + '/?recuperacion=' + token);
    } catch {
      await this.db.pool.query('DELETE FROM recuperaciones WHERE hash=$1', [resumen(token)]);
    }
    return { mensaje: 'Si la cuenta existe, se enviará un enlace.' };
  }
  async restablecer(token: string, clave: string) {
    const nueva = await hash(clave, 12);
    return this.db.transaccion(async cx => {
      const r = await this.db.una<{ usuario_id: string }>('DELETE FROM recuperaciones WHERE hash=$1 AND vence>now() RETURNING usuario_id', [resumen(token)], cx);
      if (!r) throw new BadRequestException('Enlace inválido o caducado');
      await cx.query('UPDATE usuarios SET clave=$1,revision=revision+1 WHERE id=$2', [nueva, r.usuario_id]);
      await cx.query('DELETE FROM sesiones WHERE usuario_id=$1', [r.usuario_id]);
      return { actualizado: true };
    });
  }
  listar() { return this.db.filas('SELECT id,email,nombre,rol,activo,prestador_id FROM usuarios ORDER BY nombre'); }
  inspectores() { return this.db.filas('SELECT id,nombre FROM usuarios WHERE activo AND rol=$1 ORDER BY nombre',['INSPECTOR']); }
  inspectorActivo(id: string, cx: Conexion) {
    return this.db.una('SELECT id FROM usuarios WHERE id=$1 AND activo AND rol=$2', [id, 'INSPECTOR'], cx);
  }
  coordinadores(cx: Conexion) {
    return this.db.filas<{id:string}>('SELECT id FROM usuarios WHERE activo AND rol=$1',['COORDINADOR'],cx);
  }
  async crear(datos: z.infer<typeof nuevaCuenta>, contexto: Contexto) {
    if ((datos.rol === 'PRESTADOR') !== Boolean(datos.prestador_id)) throw new BadRequestException('Solo el rol prestador debe vincularse a un expediente');
    const clave = await hash(datos.clave, 12);
    return this.db.transaccion(async cx => {
      const u = await this.db.una<Usuario>('INSERT INTO usuarios(email,nombre,clave,rol,prestador_id) VALUES($1,$2,$3,$4,$5) RETURNING id,email,nombre,rol,activo,prestador_id', [datos.email.toLowerCase(), datos.nombre, clave, datos.rol, datos.prestador_id ?? null], cx);
      await this.auditoria.registrar(cx, contexto, 'USUARIO_CREADO', u!.id);
      return u;
    });
  }
  async cambiar(id: string, cambio: z.infer<typeof cuentaCambio>, contexto: Contexto) {
    return this.db.transaccion(async cx => {
      const anterior = await this.db.una<Usuario>('SELECT * FROM usuarios WHERE id=$1 FOR UPDATE', [id], cx);
      if (!anterior) throw new NotFoundException('Cuenta inexistente');
      const rol = cambio.rol ?? anterior.rol;
      if (rol === 'PRESTADOR' && !anterior.prestador_id) throw new BadRequestException('La cuenta necesita un prestador vinculado');
      await cx.query('UPDATE usuarios SET rol=$1,activo=$2,revision=revision+1 WHERE id=$3', [rol,cambio.activo ?? anterior.activo,id]);
      await this.auditoria.registrar(cx, contexto, 'USUARIO_ACTUALIZADO', id, cambio);
      return { actualizado: true };
    });
  }
}

@ApiTags('Identidad')
@Controller('auth')
class AuthController {
  constructor(private s: Identidad) {}
  @Post('login') @Publico()
  @ApiBody({ schema: { type: 'object', required: ['email','clave'], properties: { email: { type: 'string', format: 'email' }, clave: { type: 'string', format: 'password' } } } })
  login(@Body(new Validar(credenciales)) b: z.infer<typeof credenciales>) { return this.s.login(b); }
  @Post('refresh') @Publico()
  refresh(@Body(new Validar(z.object({ renovacion: secreto }).strict())) b: { renovacion: string }) { return this.s.renovar(b.renovacion); }
  @Post('recuperar') @Publico()
  recuperar(@Body(new Validar(credenciales.pick({ email: true }))) b: { email: string }) { return this.s.recuperar(b.email); }
  @Post('restablecer') @Publico()
  restablecer(@Body(new Validar(credenciales.pick({ clave: true }).extend({ token: secreto }))) b: { token: string; clave: string }) { return this.s.restablecer(b.token,b.clave); }
  @Get('perfil') @ApiBearerAuth()
  perfil(@Req() r: Solicitud) { return r.usuario; }
}

@ApiTags('Usuarios') @ApiBearerAuth()
@Controller('usuarios')
class UsuariosController {
  constructor(private s: Identidad) {}
  @Get() @Roles('ADMIN_TI') listar() { return this.s.listar(); }
  @Get('inspectores') @Roles('ADMIN_TI','COORDINADOR') inspectores() { return this.s.inspectores(); }
  @Post() @Roles('ADMIN_TI')
  crear(@Body(new Validar(nuevaCuenta)) b: z.infer<typeof nuevaCuenta>, @Req() r: Solicitud) { return this.s.crear(b,contexto(r)); }
  @Patch(':id') @Roles('ADMIN_TI')
  cambiar(@Param('id',new Validar(uuid)) id:string,@Body(new Validar(cuentaCambio)) b:z.infer<typeof cuentaCambio>,@Req() r:Solicitud) { return this.s.cambiar(id,b,contexto(r)); }
}
@Module({ imports: [JwtModule.registerAsync({ useFactory: () => ({ secret: secretoJwt() }) }), AuditoriaModule, CorreoModule],
  providers: [Identidad,{provide: APP_GUARD,useClass: Autorizacion}], exports: [Identidad], controllers: [AuthController,UsuariosController] })
export class IdentidadModule {}
