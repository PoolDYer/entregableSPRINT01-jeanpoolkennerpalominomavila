import { Controller, Get, Module } from '@nestjs/common';
import { AuditoriaModule } from './auditoria/auditoria.module';
import { ConsultaModule } from './consulta/consulta.module';
import { IdentidadModule } from './identidad/identidad.module';
import { Publico } from './identidad/seguridad';
import { IndicadoresModule } from './indicadores/indicadores.module';
import { InfraestructuraModule } from './infra/db';
import { InspeccionesModule } from './inspecciones/inspecciones.module';
import { OperativosModule } from './operativos/operativos.module';
import { PadronModule } from './padron/padron.module';
import { SubsanacionesModule } from './subsanaciones/subsanaciones.module';

@Controller('salud')
class Salud {
  @Publico() @Get() consultar(){return {estado:'operativo'};}
}
@Module({imports:[InfraestructuraModule,AuditoriaModule,IdentidadModule,PadronModule,OperativosModule,InspeccionesModule,SubsanacionesModule,ConsultaModule,IndicadoresModule],controllers:[Salud]})
export class AppModule {}
