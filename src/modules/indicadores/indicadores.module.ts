import { exportarExcel,exportarPdf } from './infraestructura/exportadores';
import { Module } from '@nestjs/common';
import { InspeccionesModule } from '../inspecciones';
import { PadronModule } from '../padron/padron.module';
import { ExportarIndicadores,Indicadores } from './aplicacion/indicadores';
import { IndicadoresController } from './presentacion/indicadores.controller';


@Module({imports:[PadronModule,InspeccionesModule],providers:[Indicadores,{provide:ExportarIndicadores,useValue:{excel:exportarExcel,pdf:exportarPdf} satisfies ExportarIndicadores}],controllers:[IndicadoresController]})
export class IndicadoresModule {}
