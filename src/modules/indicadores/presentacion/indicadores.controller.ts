import { BadRequestException,Controller,Get,Param,Query,Res } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import { exportarExcel,exportarPdf } from '../infraestructura/exportadores';
import { Response } from 'express';
import { Roles } from '../../identidad/seguridad';
import { Indicadores } from '../aplicacion/indicadores';

@ApiTags('Indicadores') @ApiBearerAuth() @Roles('COORDINADOR','ADMIN_TI')
@Controller('indicadores')
export class IndicadoresController {
  constructor(private s:Indicadores){}
  @Get() resumen(@Query() q:{distrito?:string;desde?:string;hasta?:string}){return this.s.datos(q);}
  @Get('exportar/:formato')
  async exportar(@Param('formato') formato:string,@Query() q:{distrito?:string;desde?:string;hasta?:string},@Res() res:Response){
    const d=await this.s.datos(q);
    if(formato==='geojson'){res.type('application/geo+json').send(d.geojson);return;}
    if(formato==='xlsx'){
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(await exportarExcel(d));
      return;
    }
    if(formato==='pdf'){
      res.type('application/pdf');
      exportarPdf(d,res);
      return;
    }
    throw new BadRequestException('Formato de exportación inválido');
  }
}
