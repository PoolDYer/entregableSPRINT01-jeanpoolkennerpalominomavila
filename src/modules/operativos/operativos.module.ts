import { Padron,PadronModule } from '../padron/padron.module';
import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { Operativos } from './aplicacion/operativos';
import { OperativosController } from './presentacion/operativos.controller';
import { RepositorioOperativos } from './infraestructura/repositorio-postgres';
export { RepositorioOperativos } from './infraestructura/repositorio-postgres';


@Module({imports:[IdentidadModule,AuditoriaModule,PadronModule],providers:[RepositorioOperativos,{provide:Operativos,inject:[RepositorioOperativos,Padron],useFactory:(rutas:RepositorioOperativos,padron:Padron)=>new Operativos(rutas,padron)}],exports:[RepositorioOperativos],controllers:[OperativosController]})
export class OperativosModule {}
