import { PUERTO_PADRON } from './dominio/persistencia';
import { RepositorioPadron } from './infraestructura/repositorio-postgres';
import { EvaluarRiesgo,RiesgoModule } from '../riesgo/riesgo.module';
import type { Politica } from '../riesgo/dominio/riesgo';
import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { IdentidadModule } from '../identidad/identidad.module';
import { VerificadorInstitucional } from './verificador';
import { Geocodificador } from './geocodificador';
import { ValidacionPadron } from './validacion';
import { Padron } from './aplicacion/padron';
import { PadronController } from './presentacion/padron.controller';
export { Padron } from './aplicacion/padron';


@Module({imports:[IdentidadModule,AuditoriaModule,RiesgoModule],providers:[RepositorioPadron,{provide:PUERTO_PADRON,useExisting:RepositorioPadron},Padron,VerificadorInstitucional,Geocodificador,ValidacionPadron,{provide:EvaluarRiesgo,inject:[Padron,'politicaRiesgo'],useFactory:(padron:Padron,politica:()=>Politica|undefined)=>new EvaluarRiesgo(id=>padron.hechosRiesgo(id),politica)}],exports:[Padron],controllers:[PadronController]})
export class PadronModule {}
