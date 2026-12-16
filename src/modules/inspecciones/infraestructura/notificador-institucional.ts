import { Correo } from '../../../infra/correo';
import { Notificador } from '../dominio/contratos';

export class NotificadorInstitucional implements Notificador {
  constructor(private readonly correo:Correo) {}

  async enviar(correo:string, expediente:string, contenido:Buffer, tarea:string, nombreArchivo?:string) {
    await this.correo.enviar(correo,'Acta de fiscalización SIFITUR','Adjuntamos el acta del expediente '+expediente,contenido,tarea,nombreArchivo);
  }
}
