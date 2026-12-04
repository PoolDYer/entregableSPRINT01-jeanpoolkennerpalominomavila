import 'dotenv/config';
import { Global, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow } from 'pg';

export type Conexion = Pick<PoolClient, 'query'>;
export const urlBase = () => process.env.DATABASE_URL ?? 'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur';

@Injectable()
export class BaseDatos implements OnModuleDestroy {
  readonly pool = new Pool({ connectionString: urlBase(), max: 20 });

  async filas<T extends QueryResultRow>(sql: string, valores: unknown[] = [], cx: Conexion = this.pool): Promise<T[]> {
    return (await cx.query<T>(sql, valores)).rows;
  }

  async una<T extends QueryResultRow>(sql: string, valores: unknown[] = [], cx: Conexion = this.pool): Promise<T | undefined> {
    return (await this.filas<T>(sql, valores, cx))[0];
  }

  async transaccion<T>(trabajo: (conexion: PoolClient) => Promise<T>): Promise<T> {
    const conexion = await this.pool.connect();
    try {
      await conexion.query('BEGIN');
      const resultado = await trabajo(conexion);
      await conexion.query('COMMIT');
      return resultado;
    } catch (error) {
      await conexion.query('ROLLBACK');
      throw error;
    } finally {
      conexion.release();
    }
  }

  async onModuleDestroy() { await this.pool.end(); }
}

@Global()
@Module({ providers: [BaseDatos], exports: [BaseDatos] })
export class InfraestructuraModule {}
