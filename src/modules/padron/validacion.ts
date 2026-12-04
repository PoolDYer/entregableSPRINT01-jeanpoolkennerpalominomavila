import { Injectable,OnApplicationBootstrap,OnModuleDestroy } from '@nestjs/common';
import { BaseDatos,Conexion } from '../../infra/db';
import { VerificadorInstitucional } from './verificador';

type Tarea = { id: string; prestador_id: string; generacion: string; ruc: string; intentos: number };
@Injectable()
export class ValidacionPadron implements OnApplicationBootstrap, OnModuleDestroy {
  private reloj?: ReturnType<typeof setInterval>;
  private turno?: Promise<unknown>;
  constructor(private db: BaseDatos, private verificador: VerificadorInstitucional) {}

  encolar(cx: Conexion, local: { id: string; ruc: string; generacion_verificacion: string }) {
    return cx.query('INSERT INTO validaciones_padron(prestador_id,generacion,ruc) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [local.id,local.generacion_verificacion,local.ruc]);
  }

  onApplicationBootstrap() {
    if (!process.env.VERIFICACION_URL) return;
    const tick = () => {
      if (this.turno) return;
      this.turno = this.procesar().catch(error => console.error('Verificación pendiente', error.message))
        .finally(() => { this.turno = undefined; });
    };
    this.reloj = setInterval(tick, 3000);
    this.reloj.unref();
    tick();
  }

  async onModuleDestroy() {
    clearInterval(this.reloj);
    await this.turno;
  }

  async procesar() {
    const tarea = await this.db.una<Tarea>(`
      UPDATE validaciones_padron SET siguiente=now()+interval '1 minute'
      WHERE id = (
        SELECT id FROM validaciones_padron
        WHERE estado='PENDIENTE' AND siguiente<=now()
        ORDER BY siguiente FOR UPDATE SKIP LOCKED LIMIT 1
      ) RETURNING id,prestador_id,generacion,ruc,intentos
    `);
    if (!tarea) return false;
    const verificado = await this.verificador.estado(tarea.ruc) === 'VERIFICADO';
    await this.db.transaccion(async cx => {
      const actual = await this.db.una<{generacion_verificacion:string}>('SELECT generacion_verificacion FROM prestadores WHERE id=$1 FOR UPDATE', [tarea.prestador_id], cx);
      const vigente = actual?.generacion_verificacion === tarea.generacion;
      const intentos = tarea.intentos + 1;
      const estado = !vigente ? 'OBSOLETO' : verificado ? 'VERIFICADO' : intentos >= 3 ? 'REVISION' : 'PENDIENTE';
      if (estado === 'VERIFICADO' || estado === 'REVISION') {
        await cx.query("UPDATE prestadores SET verificacion=$1 WHERE id=$2 AND verificacion='PENDIENTE'", [estado,tarea.prestador_id]);
      }
      await cx.query("UPDATE validaciones_padron SET estado=$1,intentos=$2,siguiente=now()+interval '10 seconds' WHERE id=$3", [estado,intentos,tarea.id]);
    });
    return true;
  }
}
