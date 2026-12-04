import { Controller, Get, Header, Module, NotFoundException, Param, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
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
  private async consulta(q:string,id?:string) {
    const revision=await this.padron.revision();
    const version=revision!.revision;
    return this.redis.leer('publico:'+revision!.revision+':'+diaLima()+':'+JSON.stringify([q,id]),async()=>await this.replica.leer(version,pool=>this.padron.publico(q,id,pool))??this.padron.publico(q,id));
  }
  @Get('directorio') @Header('Cache-Control','no-store')
  async directorio(@Query('q') q:unknown,@Res({passthrough:true}) res:Response) {
    const {datos,cache}=await this.consulta(typeof q==='string'?q.trim().slice(0,100):'');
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
