import { AlmacenEvidencias,GeneradorActas,Notificador,RepositorioActas } from '../dominio/contratos';
import { sha256 } from '../dominio/inspeccion';

export class ProcesarActaCasoUso {
  constructor(private readonly repositorio:RepositorioActas,private readonly objetos:AlmacenEvidencias,
    private readonly pdf:GeneradorActas,private readonly notificador:Notificador) {}

  procesar(id:string) {
    return this.repositorio.trabajar(id,async (tarea,acta,tx)=>{
      const prestador=await tx.prestador(acta.prestador_id);
      if(tarea.tipo==='EMITIR'&&acta.estado==='RECIBIDA'){
        const firma=await tx.firma(acta);
        const original=await this.objetos.obtener(firma.objeto);
        if(sha256(original)!==firma.sha256)throw new Error('Firma no íntegra');
        const contenido=await this.pdf.generar(acta.id,prestador.nombre,acta.formulario,original);
        const hash=sha256(contenido);
        const objeto='actas/'+acta.id+'/'+hash+'.pdf';
        await this.objetos.guardar(objeto,contenido,'application/pdf');
        await tx.emitir(acta.id,objeto,hash);
      }
      if(tarea.tipo==='AVISAR'&&acta.estado==='EMITIDA'&&acta.acta_objeto){
        await this.notificador.enviar(prestador.correo,acta.id,await this.objetos.obtener(acta.acta_objeto),tarea.id);
        await tx.notificar(acta.id);
      }
    });
  }
}
