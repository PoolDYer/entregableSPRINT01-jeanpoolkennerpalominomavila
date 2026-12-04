import { Controller, Get, Module } from '@nestjs/common';
import { AuditoriaModule } from './modules/auditoria/auditoria.module';
import { ConsultaModule } from './modules/consulta/consulta.module';
import { IdentidadModule } from './modules/identidad/identidad.module';
import { Publico } from './modules/identidad/seguridad';
import { IndicadoresModule } from './modules/indicadores/indicadores.module';
import { InfraestructuraModule } from './infra/db';
import { WorkerEnMemoria } from './infra/worker-en-memoria';
import { InspeccionesModule } from './modules/inspecciones';
import { OperativosModule } from './modules/operativos/operativos.module';
import { PadronModule } from './modules/padron/padron.module';
import { SubsanacionesModule } from './modules/subsanaciones/subsanaciones.module';

@Controller('salud')
class Salud {
  @Publico() @Get() consultar(){return {estado:'operativo'};}
}
@Module({imports:[InfraestructuraModule,AuditoriaModule,IdentidadModule,PadronModule,OperativosModule,InspeccionesModule,SubsanacionesModule,ConsultaModule,IndicadoresModule],controllers:[Salud],providers:[WorkerEnMemoria]})
export class AppModule {}
