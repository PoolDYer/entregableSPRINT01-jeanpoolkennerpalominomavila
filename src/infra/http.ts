import { BadRequestException, Body, Injectable, PipeTransform } from '@nestjs/common';
import { ApiBadRequestResponse,ApiBody } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z, ZodType } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

const mensajes: Partial<Record<z.ZodIssueCode,string>> = {
  invalid_type: 'El valor no tiene el tipo esperado',
  invalid_string: 'El formato no es válido',
  invalid_enum_value: 'El valor debe estar entre las opciones permitidas',
  too_small: 'El valor está por debajo del mínimo permitido',
  too_big: 'El valor supera el máximo permitido',
  unrecognized_keys: 'Se recibieron campos no permitidos',
};

@Injectable()
export class Validar<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: ZodType<T>) {}
  transform(valor: unknown): T {
    const resultado = this.esquema.safeParse(valor);
    if (!resultado.success) {
      throw new BadRequestException(resultado.error.issues.map(error => {
        const campo = error.path.join('.') || 'Solicitud';
        return campo + ': ' + (error.code === 'custom' ? error.message : mensajes[error.code] ?? 'Valor no válido');
      }));
    }
    return resultado.data;
  }
}

export function Entrada<T>(esquema: ZodType<T>): ParameterDecorator {
  return (destino, metodo, indice) => {
    if (metodo === undefined) throw new Error('Entrada debe aplicarse a un método HTTP');
    const descriptor = Object.getOwnPropertyDescriptor(destino, metodo)!;
    const esquemaApi = zodToJsonSchema(esquema as unknown as Parameters<typeof zodToJsonSchema>[0], { target: 'openApi3', $refStrategy: 'none' }) as SchemaObject;
    ApiBody({ schema: esquemaApi })(destino, metodo, descriptor);
    ApiBadRequestResponse({ description: 'Se rechazaron uno o más campos de la solicitud.' })(destino, metodo, descriptor);
    Body(new Validar(esquema))(destino, metodo, indice);
  };
}

export const uuid = z.string().uuid();
export const texto = z.string().trim().min(1).max(250);
export const fecha = z.string().date();
export const instante = z.string().datetime({ offset: true });
