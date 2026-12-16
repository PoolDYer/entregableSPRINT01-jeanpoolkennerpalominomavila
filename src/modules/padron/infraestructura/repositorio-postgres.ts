import type { PersistenciaPadron,LocalGuardado } from '../dominio/persistencia';
import { Injectable } from '@nestjs/common';
import { BaseDatos, Conexion } from '../../../infra/db';

const columnas = 'ruc,razon,nombre,correo,categoria,direccion,distrito,latitud,longitud';

@Injectable()
export class RepositorioPadron implements PersistenciaPadron {
  constructor(private readonly db:BaseDatos) {}

  transaccion<T>(trabajo:(cx:Conexion)=>Promise<T>) {
    return this.db.transaccion(trabajo);
  }

  iniciarRevision(dia:string,cx:Conexion) {
    return cx.query('INSERT INTO revisiones VALUES($1) ON CONFLICT DO NOTHING', [dia]);
  }

  revisarDocumentos(dia:string,limite:string,cx:Conexion) {
    return cx.query("UPDATE documentos SET estado=CASE WHEN vence<$1 THEN 'VENCIDO' WHEN vence<$2 THEN 'POR_VENCER' ELSE 'VIGENTE' END WHERE estado IS DISTINCT FROM CASE WHEN vence<$1 THEN 'VENCIDO' WHEN vence<$2 THEN 'POR_VENCER' ELSE 'VIGENTE' END", [dia,limite]);
  }

  crearAvisos(usuarios:string[],dia:string,limite:string,cx:Conexion) {
    return cx.query('INSERT INTO avisos SELECT u.id,d.id,d.vence FROM documentos d CROSS JOIN unnest($1::uuid[]) u(id) WHERE d.vence >= $2 AND d.vence < $3 ON CONFLICT DO NOTHING', [usuarios,dia,limite]);
  }

  revision() {
    return this.db.una<{revision:string}>('SELECT revision FROM revision_publica WHERE id');
  }

  cambiarRevision(cx:Conexion) {
    return cx.query('UPDATE revision_publica SET revision=revision+1 WHERE id', []);
  }

  listar() {
    return this.db.filas('SELECT id,nombre,ruc,categoria,direccion,distrito,latitud,longitud,formal,verificacion FROM prestadores ORDER BY nombre LIMIT 500');
  }

  marcas(distrito?:string) {
    return this.db.filas<{id:string; latitud:number; longitud:number; distrito:string; formal:boolean}>('SELECT id,latitud,longitud,distrito,formal FROM prestadores WHERE ($1::text IS NULL OR lower(distrito)=lower($1))', [distrito??null]);
  }

  uno(id:string,cx?:Conexion) {
    return this.db.una<{id:string;correo:string;nombre:string;verificacion:string}>('SELECT * FROM prestadores WHERE id=$1', [id], cx??this.db.pool);
  }

  documentos(id:string) {
    return this.db.filas<{vence:string}>('SELECT id,tipo,numero,vence::text FROM documentos WHERE prestador_id=$1 ORDER BY vence', [id]);
  }

  bloquear(id:string,cx:Conexion) {
    return this.db.una('SELECT * FROM prestadores WHERE id=$1 FOR UPDATE', [id], cx);
  }

  guardarHistorial(id:string,anterior:unknown,cx:Conexion) {
    return cx.query('INSERT INTO prestador_historial(prestador_id,datos) VALUES($1,$2)', [id,JSON.stringify(anterior)]);
  }

  actualizarPrestador(valores:unknown[],verificacion:string,id:string,cx:Conexion) {
    return this.db.una<LocalGuardado>('UPDATE prestadores SET ('+columnas+',verificacion)=('+Array.from({length:10},(_,i)=>'$'+(i+1)).join(',')+'),formal=false,generacion_verificacion=gen_random_uuid(),actualizado=now() WHERE id=$11 RETURNING *', [...valores,verificacion,id], cx);
  }

  crearPrestador(valores:unknown[],verificacion:string,cx:Conexion) {
    return this.db.una<LocalGuardado>('INSERT INTO prestadores('+columnas+',verificacion) VALUES('+Array.from({length:10},(_,i)=>'$'+(i+1)).join(',')+') RETURNING *', [...valores,verificacion], cx);
  }

  guardarDocumento(id:string,tipo:string,numero:string,vence:string,estado:string,cx:Conexion) {
    return this.db.una<{id:string}>('INSERT INTO documentos(prestador_id,tipo,numero,vence,estado) VALUES($1,$2,$3,$4,$5) ON CONFLICT(prestador_id,tipo,numero) DO UPDATE SET vence=excluded.vence,estado=excluded.estado RETURNING *', [id,tipo,numero,vence,estado], cx);
  }

  documentosFormalidad(id:string,cx:Conexion) {
    return this.db.filas<{tipo:string;vence:string}>('SELECT tipo,vence::text FROM documentos WHERE prestador_id=$1', [id], cx);
  }

  verificarFormalidad(id:string,cx:Conexion) {
    return cx.query("UPDATE prestadores SET verificacion=CASE WHEN verificacion='VERIFICADO' THEN verificacion ELSE 'VERIFICADO_MANUAL' END WHERE id=$1", [id]);
  }

  formalidad(id:string,formal:boolean,cx:Conexion) {
    return this.db.una('UPDATE prestadores SET formal=$1,actualizado=now() WHERE id=$2 RETURNING id,formal', [formal,id], cx);
  }

  avisos(usuario:string,dia:string) {
    return this.db.filas('SELECT a.vence::text,d.tipo,d.numero,p.nombre FROM avisos a JOIN documentos d ON d.id=a.documento AND d.vence=a.vence JOIN prestadores p ON p.id=d.prestador_id WHERE a.destinatario=$1 AND a.vence >= $2 ORDER BY a.vence', [usuario,dia]);
  }

  vencidos(id:string,dia:string) {
    return this.db.una<{vencidos:number}>('SELECT count(*)::int AS vencidos FROM documentos WHERE prestador_id=$1 AND vence<$2', [id,dia]);
  }

  antecedentes(id:string) {
    return this.db.una<{antecedentes: Record<string,number>}>('SELECT antecedentes FROM prestadores WHERE id=$1', [id]);
  }

  actualizarAntecedentes(id:string,datos:Record<string,number>,cx:Conexion) {
    return cx.query('UPDATE prestadores SET antecedentes=$1 WHERE id=$2', [JSON.stringify(datos),id]);
  }

  visitas(ids:string[]) {
    return this.db.filas<{id:string;nombre:string;direccion:string;distrito:string;categoria:string;latitud:number;longitud:number}>('SELECT id,nombre,direccion,distrito,categoria,latitud,longitud FROM prestadores WHERE id=ANY($1::uuid[])', [ids]);
  }

  publico(q:string,id:string|undefined,dia:string,filtros:{categoria:string;distrito:string},cx?:Conexion) {
    return this.db.filas(`
      SELECT p.id,p.nombre,p.categoria,p.direccion,p.distrito,p.latitud,p.longitud,
        p.actualizado AS fecha_actualizacion,true AS formal
      FROM prestadores p
      WHERE p.formal AND ($1::uuid IS NULL OR p.id=$1)
        AND ($2='' OR CASE WHEN $2 ~ '^[0-9]{11}$' THEN p.ruc=$2
          ELSE position(lower($2) in lower(p.nombre))>0 OR position(lower($2) in lower(p.razon))>0 END)
        AND ($4='' OR lower(p.categoria)=lower($4))
        AND ($5='' OR lower(p.distrito)=lower($5))
        AND NOT EXISTS(SELECT 1 FROM documentos d WHERE d.prestador_id=p.id AND d.vence<$3)
      ORDER BY p.nombre LIMIT 40
    `, [id??null,q,dia,filtros.categoria,filtros.distrito], cx??this.db.pool);
  }
}
