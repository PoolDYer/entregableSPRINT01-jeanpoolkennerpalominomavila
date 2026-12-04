import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { z, ZodType } from 'zod';

@Injectable()
export class Validar<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: ZodType<T>) {}
  transform(valor: unknown): T {
    const resultado = this.esquema.safeParse(valor);
    if (!resultado.success) throw new BadRequestException(resultado.error.issues.map(error => error.path.join('.') + ': ' + error.message));
    return resultado.data;
  }
}
export const uuid = z.string().uuid();
export const texto = z.string().trim().min(1).max(250);
export const fecha = z.string().date();
export const instante = z.string().datetime({ offset: true });
