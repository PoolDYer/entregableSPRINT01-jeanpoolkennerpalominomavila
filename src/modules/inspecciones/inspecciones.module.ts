import { Module } from '@nestjs/common';
import { Correo,CorreoModule } from '../../infra/correo';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { OperativosModule } from '../operativos/operativos.module';
import { PadronModule } from '../padron/padron.module';
import { ProcesarActaCasoUso } from './aplicacion/procesar-acta.caso-uso';
import { Objetos,ObjetosModule } from './infraestructura/almacen-s3';
import { GeneradorActasPdf } from './infraestructura/generador-actas-pdf';
import { NotificadorInstitucional } from './infraestructura/notificador-institucional';
import { Inspecciones } from './infraestructura/repositorio-postgres';
import { InspeccionesController } from './presentacion/inspection.controller';

@Module({
  imports:[AuditoriaModule,OperativosModule,PadronModule,ObjetosModule,CorreoModule],
  providers:[Inspecciones,{
    provide:ProcesarActaCasoUso,
    inject:[Inspecciones,Objetos,Correo],
    useFactory:(repo:Inspecciones,objetos:Objetos,correo:Correo)=>
      new ProcesarActaCasoUso(repo,objetos,new GeneradorActasPdf(),new NotificadorInstitucional(correo)),
  }],
  exports:[Inspecciones,ProcesarActaCasoUso],
  controllers:[InspeccionesController],
})
export class InspeccionesModule {}
