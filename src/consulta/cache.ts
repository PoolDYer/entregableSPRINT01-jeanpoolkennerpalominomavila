import { Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { createClient } from 'redis';

@Injectable()
export class CachePublica implements OnModuleDestroy {
  private cliente = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:56380', socket: { connectTimeout: 300, reconnectStrategy: false }, disableOfflineQueue: true }).on('error', () => {});
  private conexion?: Promise<unknown>;

  private async conectar() {
    if (this.cliente.isReady) return;
    if (!this.conexion) this.conexion = this.cliente.connect().finally(() => { this.conexion = undefined; });
    await this.conexion;
  }

  async leer<T>(clave: string, cargar: () => Promise<T>): Promise<{ datos: T; cache: string }> {
    try {
      await this.conectar();
      const guardado = await this.cliente.get(clave);
      if (guardado !== null) return { datos: JSON.parse(guardado), cache: 'ACIERTO' };
    } catch {
      return { datos: await cargar(), cache: 'SIN_REDIS' };
    }
    const datos = await cargar();
    try { await this.cliente.set(clave, JSON.stringify(datos), { EX: 60 }); }
    catch { return { datos, cache: 'SIN_REDIS' }; }
    return { datos, cache: 'FALLO' };
  }

  onModuleDestroy() { if (this.cliente.isOpen) this.cliente.destroy(); }
}
@Module({ providers: [CachePublica], exports: [CachePublica] })
export class CachePublicaModule {}
