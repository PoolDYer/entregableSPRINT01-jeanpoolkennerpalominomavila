import { Module } from '@nestjs/common';
import { ReplicaLectura,ReplicaLecturaModule } from '../../infra/replica';
import { Padron,PadronModule } from '../padron/padron.module';
import { CachePublica,CachePublicaModule } from './infraestructura/cache';
import { ConsultaPublica } from './aplicacion/consulta';
import { ConsultaController } from './presentacion/consulta.controller';

@Module({
  imports:[PadronModule,CachePublicaModule,ReplicaLecturaModule],
  providers:[{
    provide:ConsultaPublica,
    inject:[Padron,ReplicaLectura,CachePublica],
    useFactory:(padron:Padron,replica:ReplicaLectura,cache:CachePublica)=>new ConsultaPublica(
      async ()=>(await padron.revision())!.revision,
      async (version,q,id,filtros)=>await replica.leer(version,pool=>padron.publico(q,id,pool,filtros))??padron.publico(q,id,undefined,filtros),
      cache,
    ),
  }],
  controllers:[ConsultaController],
})
export class ConsultaModule {}
