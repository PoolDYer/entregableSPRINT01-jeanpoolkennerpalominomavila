import { Module } from '@nestjs/common';
import { EvaluarRiesgo } from './aplicacion/evaluar-riesgo';
import { politicaConfigurada } from './infraestructura/politica';

@Module({providers:[{provide:'politicaRiesgo',useValue:politicaConfigurada}],exports:['politicaRiesgo']})
export class RiesgoModule {}
export { EvaluarRiesgo };
