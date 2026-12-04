import { randomUUID } from 'node:crypto';
import { diaLima,sumarDias } from '../src/infra/calendario';
import { riesgo } from '../src/modules/riesgo/dominio/riesgo';
import { estadoDocumento } from '../src/modules/padron/vigencia';
import { huellaFicha,sha256 } from '../src/modules/inspecciones/dominio/inspeccion';
import { RegistrarInspeccionCasoUso } from '../src/modules/inspecciones/aplicacion/registrar-inspeccion.caso-uso';
import { EvidenciaInvalida } from '../src/modules/inspecciones/dominio/errores';
import { TransaccionInspeccion } from '../src/modules/inspecciones/dominio/contratos';
import { archivoValido } from '../src/modules/inspecciones/dominio/evidencia';
import { VerificadorInstitucional } from '../src/modules/padron/verificador';

const ficha={operacion:randomUUID(),prestador_id:randomUUID(),ruta_id:randomUUID(),version:1,formulario:{altura:10,detalle:{b:2,a:1}},foto:randomUUID(),firma:randomUUID()};
const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
describe('Reglas de vigencia y riesgo',()=>{
  it('usa el corte operativo de Lima y respeta 0, 29 y 30 días',()=>{
    const hoy=diaLima(new Date('2030-02-01T02:00:00Z'));
    expect(hoy).toBe('2030-01-31');
    expect(estadoDocumento(sumarDias(hoy,-1),hoy)).toBe('VENCIDO');
    expect(estadoDocumento(hoy,hoy)).toBe('POR_VENCER');
    expect(estadoDocumento(sumarDias(hoy,29),hoy)).toBe('POR_VENCER');
    expect(estadoDocumento(sumarDias(hoy,30),hoy)).toBe('VIGENTE');
  });
  it('requiere versión y hechos completos para producir un nivel',()=>{
    const politica={version:'SIMULACION',autoridad:'Datos sintéticos',pesos:{vencidos:3,infracciones:5},limites:[5,10,20] as [number,number,number]};
    const fecha = new Date('2026-12-04T17:30:00.000Z');
    expect(riesgo({vencidos:2},undefined,fecha)).toMatchObject({nivel:'PENDIENTE',fecha_evaluacion:fecha.toISOString()});
    expect(riesgo({vencidos:2},politica).nivel).toBe('PENDIENTE');
    expect(riesgo({vencidos:2,infracciones:1},politica,fecha)).toMatchObject({nivel:'ALTO',puntaje:11,politica:'SIMULACION',fecha_evaluacion:fecha.toISOString()});
  });
  it('maneja la indisponibilidad del verificador sin declarar formalidad',async()=>{
    const anterior=process.env.VERIFICACION_URL;
    process.env.VERIFICACION_URL='http://127.0.0.1:1';
    try{await expect(new VerificadorInstitucional().estado('20000000000')).resolves.toBe('PENDIENTE');}
    finally{if(anterior===undefined)delete process.env.VERIFICACION_URL;else process.env.VERIFICACION_URL=anterior;}
  });
});
describe('Dominio de inspecciones y sustitución de almacenamiento',()=>{
  it('ignora el orden de las claves y detecta un cambio del contenido',()=>{
    expect(huellaFicha(ficha)).toBe(huellaFicha({...ficha,formulario:{detalle:{a:1,b:2},altura:10}}));
    expect(huellaFicha(ficha)).not.toBe(huellaFicha({...ficha,version:2}));
  });
  it('comprueba tamaño, categoría y firma binaria',()=>{
    expect(archivoValido('FIRMA','image/png',png)).toBe(true);
    expect(archivoValido('FIRMA','image/png',Buffer.from('falso'))).toBe(false);
    expect(archivoValido('FOTO','application/pdf',Buffer.from('%PDF-'))).toBe(false);
    expect(archivoValido('DESCARGO','application/pdf',Buffer.from('%PDF-'))).toBe(true);
    expect(archivoValido('FOTO','image/png',Buffer.alloc(5*1024*1024+1))).toBe(false);
  });
  const tx=():TransaccionInspeccion=>({
    operacion:jest.fn().mockResolvedValue({id:'id',estado:'BORRADOR',huella:'x'}),
    comprobarRuta:jest.fn().mockResolvedValue(undefined),
    vincular:jest.fn().mockResolvedValue([{id:'foto',tipo:'FOTO',objeto:'foto',sha256:sha256(png)}]),
    confirmar:jest.fn().mockResolvedValue({id:'id',estado:'RECIBIDA',huella:'x'}),
  });
  it('confirma con un almacenamiento sustituible y conserva la misma operación',async()=>{
    const t=tx(),caso=new RegistrarInspeccionCasoUso({obtener:async()=>png});
    expect(await caso.ejecutar(ficha,'a',t)).toMatchObject({estado:'RECIBIDA'});
    jest.mocked(t.operacion).mockResolvedValue({id:'id',estado:'RECIBIDA',huella:'x'});
    await caso.ejecutar(ficha,'a',t);
    expect(t.confirmar).toHaveBeenCalledTimes(1);
  });
  it('un objeto alterado impide confirmar',async()=>{
    const t=tx(),caso=new RegistrarInspeccionCasoUso({obtener:async()=>Buffer.from('alterado')});
    await expect(caso.ejecutar(ficha,'a',t)).rejects.toBeInstanceOf(EvidenciaInvalida);
    expect(t.confirmar).not.toHaveBeenCalled();
  });
});
