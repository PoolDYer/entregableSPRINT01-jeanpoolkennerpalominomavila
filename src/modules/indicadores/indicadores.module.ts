import { Module } from '@nestjs/common';
import { InspeccionesModule } from '../inspecciones';
import { PadronModule } from '../padron/padron.module';
import { Indicadores } from './aplicacion/indicadores';
import { IndicadoresController } from './presentacion/indicadores.controller';


@Module({imports:[PadronModule,InspeccionesModule],providers:[Indicadores],controllers:[IndicadoresController]})
export class IndicadoresModule {}
