import { OpenAPIObject } from '@nestjs/swagger';

const abiertas = new Set([
  '/api/v1/salud','/api/v1/auth/login','/api/v1/auth/refresh',
  '/api/v1/auth/recuperar','/api/v1/auth/restablecer',
  '/api/v1/publico/directorio','/api/v1/publico/qr/{id}',
]);
const conflictos = new Set([
  '/api/v1/usuarios','/api/v1/prestadores','/api/v1/prestadores/{id}',
  '/api/v1/operativos/{id}/rutas','/api/v1/inspecciones/{operacion}/confirmar',
  '/api/v1/inspecciones/{operacion}/plazo','/api/v1/inspecciones/{operacion}/anular',
  '/api/v1/subsanaciones','/api/v1/subsanaciones/{id}/evaluar',
]);

export function completarDocumento(documento:OpenAPIObject):OpenAPIObject {
  for(const [ruta,recursos] of Object.entries(documento.paths)) {
    for(const metodo of ['get','post','patch','put','delete'] as const) {
      const operacion=recursos[metodo];
      if(!operacion)continue;
      const accion=operacion.operationId?.split('_').at(-1)??metodo;
      operacion.summary ??= accion.charAt(0).toUpperCase()+accion.slice(1)+' · '+(operacion.tags?.[0]??'SIFITUR');
      operacion.responses[metodo==='post'?'201':'200'] ??= {description:'Operación completada'};
      for(const [estado,respuesta] of Object.entries(operacion.responses)){
        if(respuesta&&'description' in respuesta&&!respuesta.description) respuesta.description=estado==='201'?'Operación registrada':'Operación completada';
      }
      if(!abiertas.has(ruta)){
        operacion.security ??= [{bearer:[]}];
        operacion.responses['401'] ??= {description:'Sesión ausente, inválida o revocada'};
        operacion.responses['403'] ??= {description:'Rol o expediente fuera de los permisos'};
      }
      if(ruta.includes('{'))operacion.responses['404'] ??= {description:'No se encontró un recurso disponible'};
      if(conflictos.has(ruta)&&metodo!=='get')operacion.responses['409'] ??= {description:'Estado, versión o datos en conflicto con un registro existente'};
      if(ruta==='/api/v1/evidencias'||ruta.endsWith('/confirmar')) operacion.responses['422'] ??= {description:'Evidencia inválida, no vinculable o con hash incorrecto'};
    }
  }
  return documento;
}
