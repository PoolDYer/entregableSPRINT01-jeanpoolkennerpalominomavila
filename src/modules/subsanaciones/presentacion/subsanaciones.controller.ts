import { Controller,Get,Param,Post,Req } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Roles,Solicitud } from '../../identidad/seguridad';
import { Entrada,uuid,Validar } from '../../../infra/http';
import { Subsanaciones,escrito,decision } from '../aplicacion/subsanaciones';

@ApiTags('Subsanaciones') @ApiBearerAuth()
@Controller('subsanaciones')
export class SubsanacionesController {
  constructor(private s:Subsanaciones){}
  @Get() @Roles('COORDINADOR','PRESTADOR') listar(@Req() r:Solicitud){return this.s.listar(r);}
  @Post() @Roles('PRESTADOR') enviar(@Entrada(escrito) b:z.infer<typeof escrito>,@Req() r:Solicitud){return this.s.enviar(b,r);}
  @Post(':id/evaluar') @Roles('COORDINADOR') evaluar(@Param('id',new Validar(uuid)) id:string,@Entrada(decision) b:z.infer<typeof decision>,@Req() r:Solicitud){return this.s.evaluar(id,b,r);}
}
