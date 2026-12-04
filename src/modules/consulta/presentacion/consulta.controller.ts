import { Controller,Get,Header,NotFoundException,Param,Query,Res } from '@nestjs/common';
import { ApiQuery,ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Publico } from '../../identidad/seguridad';
import { uuid,Validar } from '../../../infra/http';
import { ConsultaPublica } from '../aplicacion/consulta';

@ApiTags('Consulta ciudadana') @Publico()
@Controller('publico')
export class ConsultaController {
  constructor(private servicio:ConsultaPublica) {}
  @Get('directorio') @Header('Cache-Control','no-store')
  @ApiQuery({name:'q',required:false,type:String})
  @ApiQuery({name:'categoria',required:false,type:String})
  @ApiQuery({name:'distrito',required:false,type:String})
  async directorio(@Query('q') q:unknown,@Query('categoria') categoria:unknown,@Query('distrito') distrito:unknown,@Res({passthrough:true}) res:Response) {
    const normalizar=(valor:unknown)=>typeof valor==='string'?valor.trim().slice(0,100):'';
    const {datos,cache}=await this.servicio.consulta(normalizar(q),undefined,{categoria:normalizar(categoria),distrito:normalizar(distrito)});
    res.setHeader('X-Sifitur-Cache',cache);
    return datos;
  }
  @Get('qr/:id') @Header('Cache-Control','no-store')
  async qr(@Param('id',new Validar(uuid)) id:string,@Res({passthrough:true}) res:Response) {
    const {datos,cache}=await this.servicio.consulta('',id);
    res.setHeader('X-Sifitur-Cache',cache);
    if(!datos[0]) throw new NotFoundException('No existe una ficha pública vigente');
    return datos[0];
  }
}
