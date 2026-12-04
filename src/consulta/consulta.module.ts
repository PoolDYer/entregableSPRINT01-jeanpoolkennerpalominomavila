import { Controller, Get, Header, Module, NotFoundException, Param, Query, Res } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { createHash } from 'node:crypto';
import { Response } from 'express';
import { Publico } from '../identidad/seguridad';
import { diaLima } from '../infra/calendario';
import { ReplicaLectura, ReplicaLecturaModule } from '../infra/replica';
import { uuid, Validar } from '../infra/http';
import { Padron, PadronModule } from '../padron/padron.module';
import { CachePublica, CachePublicaModule } from './cache';

@ApiTags('Consulta ciudadana') @Publico()
@Controller('publico')
class ConsultaController {
  constructor(private padron:Padron,private redis:CachePublica,private replica:ReplicaLectura) {}
  private async consulta(q:string,id?:string,filtros={categoria:'',distrito:''}) {
    const revision=await this.padron.revision();
    const version=revision!.revision;
    const termino=/^\d{11}$/.test(q)?createHash('sha256').update(q).digest('hex'):q;
    const parametros=filtros.categoria||filtros.distrito?[termino,id,filtros]:[termino,id];
    return this.redis.leer('publico:'+version+':'+diaLima()+':'+JSON.stringify(parametros),async()=>await this.replica.leer(version,pool=>this.padron.publico(q,id,pool,filtros))??this.padron.publico(q,id,undefined,filtros));
  }
  @Get('directorio') @Header('Cache-Control','no-store')
  @ApiQuery({name:'q',required:false,type:String})
  @ApiQuery({name:'categoria',required:false,type:String})
  @ApiQuery({name:'distrito',required:false,type:String})
  async directorio(@Query('q') q:unknown,@Query('categoria') categoria:unknown,@Query('distrito') distrito:unknown,@Res({passthrough:true}) res:Response) {
    const normalizar=(valor:unknown)=>typeof valor==='string'?valor.trim().slice(0,100):'';
    const {datos,cache}=await this.consulta(normalizar(q),undefined,{categoria:normalizar(categoria),distrito:normalizar(distrito)});
    res.setHeader('X-Sifitur-Cache',cache);
    return datos;
  }
  @Get('qr/:id') @Header('Cache-Control','no-store')
  async qr(@Param('id',new Validar(uuid)) id:string,@Res({passthrough:true}) res:Response) {
    const {datos,cache}=await this.consulta('',id);
    res.setHeader('X-Sifitur-Cache',cache);
    if(!datos[0]) throw new NotFoundException('No existe una ficha pública vigente');
    return datos[0];
  }
}
@Module({imports:[PadronModule,CachePublicaModule,ReplicaLecturaModule],controllers:[ConsultaController]})
export class ConsultaModule {}
