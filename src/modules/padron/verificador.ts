import { Injectable } from '@nestjs/common';

@Injectable()
export class VerificadorInstitucional {
  async estado(ruc: string): Promise<string> {
    const destino = process.env.VERIFICACION_URL;
    if (!destino) return 'PENDIENTE';
    try {
      const respuesta = await fetch(destino.replace(/\/$/, '') + '/' + ruc, { signal: AbortSignal.timeout(3000) });
      if (!respuesta.ok) return 'PENDIENTE';
      const datos = await respuesta.json();
      return datos.verificado === true ? 'VERIFICADO' : 'PENDIENTE';
    } catch {
      return 'PENDIENTE';
    }
  }
}
