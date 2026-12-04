import { BaseDatos } from '../../infra/db';
import { Auditoria } from '../auditoria/auditoria.module';
import { GestionRutas } from '../operativos/operativos.module';
import { Padron } from '../padron/padron.module';
import { RegistrarInspeccionCasoUso } from './aplicacion/registrar-inspeccion.caso-uso';
import { Module } from '@nestjs/common';
import { Correo,CorreoModule } from '../../infra/correo';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { OperativosModule } from '../operativos/operativos.module';
import { PadronModule } from '../padron/padron.module';
import { ProcesarActaCasoUso } from './aplicacion/procesar-acta.caso-uso';
import { Objetos,ObjetosModule } from './infraestructura/almacen-s3';
import { GeneradorActasPdf } from './infraestructura/generador-actas-pdf';
import { NotificadorInstitucional } from './infraestructura/notificador-institucional';
import { RepositorioInspeccionesPostgres } from './infraestructura/repositorio-postgres';
import { DespachoInspecciones,Inspecciones } from './dominio/contratos';
import { InspeccionesController } from './presentacion/inspection.controller';

@Module({
  imports:[AuditoriaModule,OperativosModule,PadronModule,ObjetosModule,CorreoModule],
  providers:[{
    provide:RepositorioInspeccionesPostgres,
    inject:[BaseDatos,GestionRutas,Padron,Objetos,Auditoria],
    useFactory:(db:BaseDatos,rutas:GestionRutas,padron:Padron,objetos:Objetos,auditoria:Auditoria)=>
      new RepositorioInspeccionesPostgres(db,rutas,padron,objetos,auditoria,new RegistrarInspeccionCasoUso(objetos)),
  },
    {provide:Inspecciones,useExisting:RepositorioInspeccionesPostgres},
    {provide:DespachoInspecciones,useExisting:RepositorioInspeccionesPostgres},{
    provide:ProcesarActaCasoUso,
    inject:[RepositorioInspeccionesPostgres,Objetos,Correo],
    useFactory:(repo:RepositorioInspeccionesPostgres,objetos:Objetos,correo:Correo)=>
      new ProcesarActaCasoUso(repo,objetos,new GeneradorActasPdf(),new NotificadorInstitucional(correo)),
  }],
  exports:[Inspecciones,DespachoInspecciones,ProcesarActaCasoUso],
  controllers:[InspeccionesController],
})
export class InspeccionesModule {}
