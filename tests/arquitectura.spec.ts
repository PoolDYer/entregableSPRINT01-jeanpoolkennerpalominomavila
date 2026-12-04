import { readdirSync,readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Límites de Clean Architecture en Inspecciones',()=>{
  const base=join(process.cwd(),'src','inspecciones');
  for(const capa of ['dominio','aplicacion']){
    it('mantiene la capa '+capa+' independiente de adaptadores técnicos',()=>{
      const archivos=readdirSync(join(base,capa)).filter(a=>a.endsWith('.ts'));
      expect(archivos.length).toBeGreaterThan(0);
      for(const archivo of archivos){
        const fuente=readFileSync(join(base,capa,archivo),'utf8');
        expect(fuente).not.toMatch(/from ['"](?:@nestjs|@aws-sdk|pg['"]|redis['"]|amqplib['"]|.*(?:infraestructura|presentacion))/);
      }
    });
  }
  it('mantiene el módulo como raíz de composición sin lógica SQL o HTTP',()=>{
    const mod=readFileSync(join(base,'inspecciones.module.ts'),'utf8');
    expect(mod).not.toMatch(/\b(?:SELECT|INSERT|UPDATE|DELETE)\b|@(Get|Post|Controller)\(/);
    expect(mod).toContain('InspeccionesController');
  });
});
