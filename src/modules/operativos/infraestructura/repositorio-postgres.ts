import { BadRequestException,ConflictException,Injectable } from '@nestjs/common';
import { Auditoria,Contexto } from '../../auditoria/auditoria.module';
import { Identidad } from '../../identidad/identidad.module';
import { BaseDatos,Conexion } from '../../../infra/db';
import { Asignacion,Programacion,ConsultaRutas } from '../dominio/contratos';


@Injectable()
export class RepositorioOperativos implements ConsultaRutas {
  constructor(private db:BaseDatos,private identidad:Identidad,private audit:Auditoria) {}
  listar(){return this.db.filas('SELECT * FROM operativos ORDER BY inicio DESC LIMIT 200');}
  async crear(datos:Programacion, c:Contexto){
    return this.db.transaccion(async cx=>{
      const r=await this.db.una<{id:string}>('INSERT INTO operativos(nombre,inicio,fin,poligono) VALUES($1,$2,$3,$4) RETURNING *',[datos.nombre,datos.inicio,datos.fin,JSON.stringify(datos.poligono)],cx);
      await this.audit.registrar(cx,c,'OPERATIVO_CREADO',r!.id);
      return r;
    });
  }
  async asignar(id:string, datos:Asignacion, c:Contexto){
    return this.db.transaccion(async cx=>{
      if(!await this.identidad.inspectorActivo(datos.inspector,cx)) throw new BadRequestException('El inspector debe estar activo');
      const argumentos=[id,datos.inspector,[...new Set(datos.prestadores)]];
      const resultado=datos.version===0
        ? await this.db.una<{id:string}>('INSERT INTO rutas(operativo_id,inspector_id,prestadores) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *',argumentos,cx)
        : await this.db.una<{id:string}>('UPDATE rutas SET prestadores=$3,version=version+1 WHERE operativo_id=$1 AND inspector_id=$2 AND version=$4 RETURNING *',[...argumentos,datos.version],cx);
      if(!resultado) throw new ConflictException('La versión de la ruta cambió');
      await this.audit.registrar(cx,c,'RUTA_ASIGNADA',resultado.id);
      return resultado;
    });
  }
  rutas(id:string){return this.db.filas('SELECT id,inspector_id,prestadores,version FROM rutas WHERE operativo_id=$1 ORDER BY id',[id]);}
  propias(id:string) {
    return this.db.filas<{prestadores:string[]}>(
      'SELECT r.*,o.nombre,o.inicio,o.fin,o.poligono FROM rutas r JOIN operativos o ON o.id=r.operativo_id WHERE r.inspector_id=$1 ORDER BY o.inicio DESC',[id]);
  }
  autorizada(inspector:string,prestador:string,ruta:string,version:number,cx:Conexion=this.db.pool){
    return this.db.una('SELECT r.id FROM rutas r JOIN operativos o ON o.id=r.operativo_id WHERE r.id=$1 AND r.inspector_id=$2 AND $3=ANY(r.prestadores) AND r.version=$4 AND now() BETWEEN o.inicio AND o.fin FOR SHARE OF r',[ruta,inspector,prestador,version],cx);
  }
  tienePrestador(inspector:string,prestador:string){
    return this.db.una('SELECT id FROM rutas WHERE inspector_id=$1 AND $2=ANY(prestadores)',[inspector,prestador]);
  }
}
