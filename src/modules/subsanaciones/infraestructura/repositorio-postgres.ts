import type { PersistenciaSubsanaciones } from '../dominio/persistencia';
import { Injectable } from '@nestjs/common';
import { BaseDatos, Conexion } from '../../../infra/db';


@Injectable()
export class RepositorioSubsanaciones implements PersistenciaSubsanaciones {
  constructor(private readonly db:BaseDatos) {}

  transaccion<T>(trabajo:(cx:Conexion)=>Promise<T>) {
    return this.db.transaccion(trabajo);
  }

  delAutor(id:string) {
    return this.db.filas('SELECT * FROM descargos WHERE autor=$1 ORDER BY fecha DESC', [id]);
  }

  listar() {
    return this.db.filas('SELECT * FROM descargos ORDER BY fecha DESC LIMIT 200');
  }

  crear(id:string,actor:string,texto:string,pruebas:string[],plazo:Date,cx:Conexion) {
    return this.db.una<{id:string}>('INSERT INTO descargos(inspeccion_id,autor,texto,evidencia_ids,tardio) VALUES($1,$2,$3,$4,now()>$5) ON CONFLICT DO NOTHING RETURNING *', [id,actor,texto,pruebas,plazo], cx);
  }

  evaluar(id:string,decision:string,motivo:string,actor:string,cx:Conexion) {
    return this.db.una('UPDATE descargos SET decision=$1,motivo=$2,revisor=$3,evaluado=now() WHERE id=$4 AND decision IS NULL RETURNING *', [decision,motivo,actor,id], cx);
  }
}
