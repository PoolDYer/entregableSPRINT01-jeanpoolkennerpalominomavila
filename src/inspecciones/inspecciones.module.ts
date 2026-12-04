import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { OperativosModule } from '../operativos/operativos.module';
import { PadronModule } from '../padron/padron.module';
import { ObjetosModule } from './infraestructura/objetos';
import { Inspecciones } from './infraestructura/repositorio';
import { InspeccionesController } from './presentacion/http';

export { Inspecciones } from './infraestructura/repositorio';

@Module({imports:[AuditoriaModule,OperativosModule,PadronModule,ObjetosModule],providers:[Inspecciones],exports:[Inspecciones],controllers:[InspeccionesController]})
export class InspeccionesModule {}
