import { PUERTO_SUBSANACIONES } from './dominio/persistencia';
import { RepositorioSubsanaciones } from './infraestructura/repositorio-postgres';
import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { InspeccionesModule } from '../inspecciones';
import { Subsanaciones } from './aplicacion/subsanaciones';
import { SubsanacionesController } from './presentacion/subsanaciones.controller';


@Module({imports:[InspeccionesModule,AuditoriaModule],providers:[RepositorioSubsanaciones,{provide:PUERTO_SUBSANACIONES,useExisting:RepositorioSubsanaciones},Subsanaciones],controllers:[SubsanacionesController]})
export class SubsanacionesModule {}
