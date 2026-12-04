import { Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class ReplicaLectura implements OnModuleDestroy {
  private readonly pool = process.env.DB_LECTURA_URL
    ? new Pool({connectionString:process.env.DB_LECTURA_URL,max:10,connectionTimeoutMillis:300,query_timeout:500})
    : undefined;
  constructor() { this.pool?.on('error',error=>console.warn('Réplica temporalmente no disponible',error.message)); }

  async leer<T>(revision:string,consulta:(pool:Pool)=>Promise<T>):Promise<T|undefined>{
    if (!this.pool) return undefined;
    try {
      const {rows:[corte]} = await this.pool.query<{suficiente:boolean}>(
        'SELECT pg_is_in_recovery() AND revision >= $1::bigint AS suficiente FROM revision_publica WHERE id',[revision],
      );
      if (corte?.suficiente) return consulta(this.pool).catch(()=>undefined);
    } catch {
      return undefined;
    }
  }

  async onModuleDestroy(){await this.pool?.end();}
}

@Module({providers:[ReplicaLectura],exports:[ReplicaLectura]})
export class ReplicaLecturaModule {}
