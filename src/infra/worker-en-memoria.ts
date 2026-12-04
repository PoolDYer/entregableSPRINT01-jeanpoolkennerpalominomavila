import { Injectable, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DespachoInspecciones, ProcesarActaCasoUso } from '../modules/inspecciones';

/** Procesa el outbox dentro del proceso API para demostraciones sin RabbitMQ. */
@Injectable()
export class WorkerEnMemoria implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private ocupado = false;

  constructor(
    private readonly despacho: DespachoInspecciones,
    private readonly procesar: ProcesarActaCasoUso,
  ) {}

  onApplicationBootstrap() {
    if (process.env.SIFITUR_INLINE_WORKER !== 'true') return;
    this.timer = setInterval(() => void this.ciclo(), 5_000);
    this.timer.unref();
    void this.ciclo();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async ciclo() {
    if (this.ocupado) return;
    this.ocupado = true;
    const tareas: string[] = [];
    try {
      await this.despacho.despacharTrabajos(async id => { tareas.push(id); });
      for (const id of tareas) {
        try {
          await this.procesar.procesar(id);
        } catch (error) {
          await this.despacho.reintentarTrabajo(id, error);
          console.error('Tarea de demostración reintentable', error instanceof Error ? error.message : 'error');
        }
      }
    } catch (error) {
      console.error('No se pudo procesar el outbox de demostración', error instanceof Error ? error.message : 'error');
    } finally {
      this.ocupado = false;
    }
  }
}
