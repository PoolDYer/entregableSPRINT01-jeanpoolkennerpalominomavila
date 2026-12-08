import { EvaluarRiesgo } from '../../riesgo/riesgo.module';
import { Controller,Get,Param,Patch,Post,Query,Req } from '@nestjs/common';
import { ApiBearerAuth,ApiOkResponse,ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { contexto } from '../../auditoria/auditoria.module';
import { Roles,Solicitud } from '../../identidad/seguridad';
import { Entrada,uuid,Validar } from '../../../infra/http';
import { Padron,Local,local,documento } from '../aplicacion/padron';

@ApiTags('Padrón') @ApiBearerAuth()
@Controller('prestadores')
export class PadronController {
  constructor(private s:Padron,private evaluador:EvaluarRiesgo) {}
  @Get() @Roles('COORDINADOR','ADMIN_TI') listar(){return this.s.listar();}
  @Get('geocodificar') @Roles('COORDINADOR','ADMIN_TI') geocodificar(@Query('direccion') direccion:unknown,@Query('distrito') distrito:unknown){return this.s.geocodificar(typeof direccion==='string'?direccion:'',typeof distrito==='string'?distrito:'');}
  @Get('avisos') @Roles('COORDINADOR') avisos(@Req() r:Solicitud){return this.s.avisos(r.usuario.id);}
  @Get(':id/riesgo') @Roles('COORDINADOR')
  @ApiOkResponse({description:'Evaluación de riesgo o estado pendiente',schema:{type:'object', required:['nivel','datos','politica','fecha_evaluacion'], properties:{nivel:{type:'string',enum:['PENDIENTE','BAJO','MEDIO','ALTO','CRITICO']},datos:{type:'object',additionalProperties:{type:'number'}},politica:{type:'string',nullable:true},fecha_evaluacion:{type:'string',format:'date-time'},autoridad:{type:'string'},puntaje:{type:'number'},desglose:{type:'object',additionalProperties:{type:'number'}}}}})
  riesgo(@Param('id',new Validar(uuid)) id:string){return this.evaluador.ejecutar(id);}
  @Patch(':id/antecedentes') @Roles('COORDINADOR') antecedentes(@Param('id',new Validar(uuid)) id:string,@Entrada(z.object({clausuras:z.number().int().nonnegative(),infracciones:z.number().int().nonnegative(),denuncias:z.number().int().nonnegative(),aforo:z.number().int().nonnegative()}).strict()) b:Record<string,number>,@Req() r:Solicitud){return this.s.antecedentes(id,b,contexto(r));}
  @Get(':id') @Roles('COORDINADOR','ADMIN_TI','PRESTADOR') detalle(@Param('id',new Validar(uuid)) id:string,@Req() r:Solicitud){return this.s.detalle(id,r.usuario);}
  @Post() @Roles('COORDINADOR') crear(@Entrada(local) b:Local,@Req() r:Solicitud){return this.s.guardar(b,contexto(r));}
  @Patch(':id') @Roles('COORDINADOR') actualizar(@Param('id',new Validar(uuid)) id:string,@Entrada(local) b:Local,@Req() r:Solicitud){return this.s.guardar(b,contexto(r),id);}
  @Post(':id/documentos') @Roles('COORDINADOR') doc(@Param('id',new Validar(uuid)) id:string,@Entrada(documento) b:z.infer<typeof documento>,@Req() r:Solicitud){return this.s.guardarDocumento(id,b,contexto(r));}
  @Post(':id/formalidad') @Roles('COORDINADOR') formal(@Param('id',new Validar(uuid)) id:string,@Entrada(z.object({formal:z.boolean()}).strict()) b:{formal:boolean},@Req() r:Solicitud){return this.s.formalidad(id,b.formal,contexto(r));}
}
