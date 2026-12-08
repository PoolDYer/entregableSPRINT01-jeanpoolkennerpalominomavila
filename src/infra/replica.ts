import { Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class ReplicaLectura implements OnModuleDestroy {
  private readonly modoSoloLectura = process.env.DB_LECTURA_MODO === 'solo-lectura';
  private readonly timeout = Number(process.env.DB_LECTURA_TIMEOUT_MS) || 300;
  private readonly pool = process.env.DB_LECTURA_URL
    ? new Pool({connectionString:process.env.DB_LECTURA_URL,max:10,connectionTimeoutMillis:this.timeout,query_timeout:Math.max(500,this.timeout)})
    : undefined;
  constructor() { this.pool?.on('error',error=>console.warn('Réplica temporalmente no disponible',error.message)); }

  async leer<T>(revision:string,consulta:(pool:Pool)=>Promise<T>):Promise<T|undefined>{
    if (!this.pool) return undefined;
    try {
      const {rows:[corte]} = await this.pool.query<{suficiente:boolean}>(
        `SELECT CASE WHEN $2::boolean THEN current_setting('transaction_read_only') = 'on'
          ELSE pg_is_in_recovery() END AND revision >= $1::bigint AS suficiente FROM revision_publica WHERE id`,
        [revision,this.modoSoloLectura],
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
