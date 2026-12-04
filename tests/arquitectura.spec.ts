import { readdirSync,readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Operativos } from '../src/modules/operativos/aplicacion/operativos';

const modulos=join(process.cwd(),'src','modules');
const inspecciones=join(modulos,'inspecciones');
const archivos=(base:string)=>readdirSync(base,{recursive:true,withFileTypes:true})
  .filter(entrada=>entrada.isFile())
  .map(entrada=>join(entrada.parentPath,entrada.name).slice(base.length+1).replaceAll('\\','/'))
  .sort();

describe('Arquitectura documentada en Sprint 01',()=>{
  it('reproduce el árbol de Inspecciones',()=>{
    expect(archivos(inspecciones)).toEqual([
      'aplicacion/procesar-acta.caso-uso.ts','aplicacion/registrar-inspeccion.caso-uso.ts',
      'dominio/contratos.ts','dominio/errores.ts','dominio/evidencia.ts','dominio/inspeccion.ts',
      'index.ts','infraestructura/almacen-s3.ts','infraestructura/generador-actas-pdf.ts',
      'infraestructura/notificador-institucional.ts','infraestructura/repositorio-postgres.ts',
      'inspecciones.module.ts','presentacion/inspection.controller.ts',
    ].sort());
  });
  for(const capa of ['dominio','aplicacion']){
    it('mantiene '+capa+' de Inspecciones independiente de adaptadores',()=>{
      for(const archivo of archivos(join(inspecciones,capa))){
        const fuente=readFileSync(join(inspecciones,capa,archivo),'utf8');
        expect(fuente).not.toMatch(/from ['"](?:@nestjs|@aws-sdk|pg['"]|redis['"]|amqplib['"]|pdfkit['"]|nodemailer['"]|.*(?:infraestructura|presentacion))/);
        if(capa==='dominio')expect(fuente).not.toMatch(/from ['"].*aplicacion/);
      }
    });
  }
  it('reserva las raíces de módulo para composición',()=>{
    for(const modulo of readdirSync(modulos)){
      const fuente=readFileSync(join(modulos,modulo,modulo+'.module.ts'),'utf8');
      expect(fuente).not.toMatch(/\b(?:SELECT|INSERT|UPDATE|DELETE)\b|@(Get|Post|Controller)\(/);
    }
  });
  it('mantiene la presentación y las API públicas libres de adaptadores concretos',()=>{
    for(const modulo of readdirSync(modulos)){
      const base=join(modulos,modulo);
      for(const archivo of archivos(base)){
        const fuente=readFileSync(join(base,archivo),'utf8');
        if(archivo.startsWith('presentacion/')||archivo==='index.ts'){
          expect(fuente).not.toMatch(/from ['"][^'"]*\/infraestructura\//);
        }
        expect(fuente).not.toMatch(/from ['"]\.\.\/(?:\.\.\/)*[^/'"]+\/infraestructura\//);
        if(archivo.endsWith('.module.ts')){
          expect(fuente).not.toMatch(/export\s*\{[^}]+\}\s*from\s*['"][^'"]*\/infraestructura\//);
        }
      }
    }
  });
  it('mantiene SQL y repositorios concretos fuera de los casos de uso',()=>{
    for(const modulo of readdirSync(modulos)){
      const aplicacion=join(modulos,modulo,'aplicacion');
      for(const archivo of archivos(aplicacion)){
        const fuente=readFileSync(join(aplicacion,archivo),'utf8');
        expect(fuente).not.toMatch(/\b(?:SELECT|INSERT INTO|UPDATE\s+\w+\s+SET|DELETE FROM)\b|from ['"].*repositorio-postgres/);
      }
    }
  });
  it('limita Operativos a sus tablas y reconstruye visitas en el orden asignado',async ()=>{
    const carpeta=join(modulos,'operativos');
    for(const archivo of archivos(carpeta)){
      const fuente=readFileSync(join(carpeta,archivo),'utf8');
      expect(fuente).not.toMatch(/\b(?:FROM|JOIN|UPDATE|INTO)\s+prestadores\b/i);
    }

    const visita=(id:string)=>({id,nombre:id,direccion:'Dirección',distrito:'Ayacucho',categoria:'Hospedaje',latitud:0,longitud:0});
    const consultas={propias:jest.fn(async (inspector:string)=>inspector==='propietario'?[{prestadores:['b','a','ausente']}]:[])};
    const padron={visitas:jest.fn(async ()=>[visita('a'),visita('b')])};
    const servicio=new Operativos(consultas,padron);

    expect(await servicio.propias('propietario')).toEqual([{prestadores:['b','a','ausente'],visitas:[visita('b'),visita('a')]}]);
    expect(await servicio.propias('otro')).toEqual([]);
    expect(padron.visitas).toHaveBeenCalledTimes(1);
    expect(padron.visitas).toHaveBeenCalledWith(['b','a','ausente']);
  });
});
