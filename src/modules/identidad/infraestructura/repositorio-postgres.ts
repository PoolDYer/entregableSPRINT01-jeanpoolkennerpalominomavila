import type { PersistenciaIdentidad } from '../dominio/persistencia';
import { Injectable } from '@nestjs/common';
import { BaseDatos, Conexion } from '../../../infra/db';
import type { Usuario } from '../seguridad';

@Injectable()
export class RepositorioIdentidad implements PersistenciaIdentidad {
  constructor(private readonly db:BaseDatos) {}

  transaccion<T>(trabajo:(cx:Conexion)=>Promise<T>) {
    return this.db.transaccion(trabajo);
  }

  registrarSesion(secreto:string,id:string,revision:number,cx:Conexion) {
    return cx.query("INSERT INTO sesiones(hash,usuario_id,vence,revision) VALUES($1,$2,now()+interval '7 days',$3)", [secreto,id,revision]);
  }

  buscarCredenciales(email:string) {
    return this.db.una<Usuario & { clave: string }>('SELECT * FROM usuarios WHERE email=$1', [email]);
  }

  consumirSesion(secreto:string,cx:Conexion) {
    return this.db.una<{ usuario_id: string; revision: number }>('DELETE FROM sesiones WHERE hash=$1 AND vence>now() RETURNING usuario_id,revision', [secreto], cx);
  }

  bloquearCuenta(id:string,cx:Conexion) {
    return this.db.una<Usuario>('SELECT * FROM usuarios WHERE id=$1 FOR UPDATE', [id], cx);
  }

  buscarRecuperacion(email:string) {
    return this.db.una<Usuario>('SELECT id,email FROM usuarios WHERE activo AND email=$1', [email]);
  }

  bloquearId(id:string,cx:Conexion) {
    return cx.query('SELECT id FROM usuarios WHERE id=$1 FOR UPDATE', [id]);
  }

  retirarRecuperaciones(id:string,cx:Conexion) {
    return cx.query('DELETE FROM recuperaciones WHERE usuario_id=$1', [id]);
  }

  registrarRecuperacion(secreto:string,id:string,cx:Conexion) {
    return cx.query("INSERT INTO recuperaciones VALUES($1,$2,now()+interval '20 minutes')", [secreto,id]);
  }

  cancelarRecuperacion(secreto:string) {
    return this.db.pool.query('DELETE FROM recuperaciones WHERE hash=$1', [secreto]);
  }

  consumirRecuperacion(secreto:string,cx:Conexion) {
    return this.db.una<{ usuario_id: string }>('DELETE FROM recuperaciones WHERE hash=$1 AND vence>now() RETURNING usuario_id', [secreto], cx);
  }

  actualizarClave(clave:string,id:string,cx:Conexion) {
    return cx.query('UPDATE usuarios SET clave=$1,revision=revision+1 WHERE id=$2', [clave,id]);
  }

  cerrarSesiones(id:string,cx:Conexion) {
    return cx.query('DELETE FROM sesiones WHERE usuario_id=$1', [id]);
  }

  listar() {
    return this.db.filas('SELECT id,email,nombre,rol,activo,prestador_id FROM usuarios ORDER BY nombre');
  }

  inspectores() {
    return this.db.filas('SELECT id,nombre FROM usuarios WHERE activo AND rol=$1 ORDER BY nombre', ['INSPECTOR']);
  }

  inspectorActivo(id:string,cx:Conexion) {
    return this.db.una('SELECT id FROM usuarios WHERE id=$1 AND activo AND rol=$2', [id,'INSPECTOR'], cx);
  }

  coordinadores(cx:Conexion) {
    return this.db.filas<{id:string}>('SELECT id FROM usuarios WHERE activo AND rol=$1', ['COORDINADOR'], cx);
  }

  crear(email:string,nombre:string,clave:string,rol:Usuario['rol'],prestador:string|null,cx:Conexion) {
    return this.db.una<Usuario>('INSERT INTO usuarios(email,nombre,clave,rol,prestador_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING RETURNING id,email,nombre,rol,activo,prestador_id', [email,nombre,clave,rol,prestador], cx);
  }

  actualizarCuenta(rol:Usuario['rol'],activo:boolean,id:string,cx:Conexion) {
    return cx.query('UPDATE usuarios SET rol=$1,activo=$2,revision=revision+1 WHERE id=$3', [rol,activo,id]);
  }
}
