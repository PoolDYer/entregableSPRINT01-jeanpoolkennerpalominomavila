import { Ficha,huellaFicha,sha256 } from '../dominio/inspeccion';
import { AlmacenLectura,TransaccionInspeccion } from '../dominio/contratos';
import { EvidenciaInvalida } from '../dominio/errores';

export class RegistrarInspeccionCasoUso {
  constructor(private objetos:AlmacenLectura) {}
  async ejecutar(ficha:Ficha,inspector:string,tx:TransaccionInspeccion) {
    const estado=await tx.operacion(ficha,inspector,huellaFicha(ficha));
    if(estado.estado!=='BORRADOR') return estado;
    await tx.comprobarRuta(ficha,inspector);
    const referencias=await tx.vincular(ficha,inspector,estado.id);
    for(const e of referencias) {
      if(sha256(await this.objetos.obtener(e.objeto))!==e.sha256) throw new EvidenciaInvalida('El original no coincide con su hash');
    }
    return tx.confirmar(estado.id);
  }
}
