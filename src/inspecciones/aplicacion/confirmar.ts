import { Ficha, huellaFicha, sha256 } from '../dominio/inspeccion';

export type Evidencia = {id:string; tipo:string; objeto:string; sha256:string};
export type InspeccionGuardada = {id:string; estado:string; huella:string};
export interface AlmacenLectura { obtener(objeto:string):Promise<Buffer> }
export interface TransaccionInspeccion {
  operacion(ficha:Ficha,inspector:string,huella:string):Promise<InspeccionGuardada>;
  comprobarRuta(ficha:Ficha,inspector:string):Promise<void>;
  vincular(ficha:Ficha,inspector:string,id:string):Promise<Evidencia[]>;
  confirmar(id:string):Promise<InspeccionGuardada>;
}

export class EvidenciaInvalida extends Error {}

export class ConfirmarInspeccion {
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
