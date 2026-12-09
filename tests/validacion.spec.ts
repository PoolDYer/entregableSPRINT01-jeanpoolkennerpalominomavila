import { createServer } from 'node:http';
import { BaseDatos } from '../src/infra/db';
import { ValidacionPadron } from '../src/modules/padron/validacion';
import { VerificadorInstitucional } from '../src/modules/padron/verificador';

describe('Validación institucional asincrónica',()=>{
  const verificador=new VerificadorInstitucional();
  const tarea={id:'tarea',prestador_id:'local',generacion:'actual',ruc:'20123456789',intentos:0};
  function preparar(intentos:number,resultado:string,generacion='actual'){
    const query=jest.fn().mockResolvedValue({});
    const db={
      una:jest.fn().mockResolvedValueOnce({...tarea,intentos}).mockResolvedValueOnce({generacion_verificacion:generacion}),
      transaccion:jest.fn(async f=>f({query})),
    } as unknown as BaseDatos;
    const servicio=new ValidacionPadron(db,{estado:jest.fn().mockResolvedValue(resultado)} as unknown as VerificadorInstitucional);
    return {servicio,query};
  }

  it('cierra el tercero como revisión y conserva la evidencia de intentos',async()=>{
    const {servicio,query}=preparar(2,'PENDIENTE');
    await expect(servicio.procesar()).resolves.toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE prestadores'),['REVISION','local']);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE validaciones_padron'),['REVISION',3,'tarea']);
  });
  it('aplica recuperación y descarta una respuesta a un expediente actualizado',async()=>{
    const recuperado=preparar(1,'VERIFICADO');
    await recuperado.servicio.procesar();
    expect(recuperado.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE prestadores'),['VERIFICADO','local']);
    const obsoleto=preparar(1,'VERIFICADO','nueva');
    await obsoleto.servicio.procesar();
    expect(obsoleto.query).toHaveBeenCalledTimes(1);
    expect(obsoleto.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE validaciones_padron'),['OBSOLETO',2,'tarea']);
  });
  it('mantiene pendiente una validación vigente que aún no llega al tercer intento',async()=>{
    const {servicio,query}=preparar(0,'PENDIENTE');
    await expect(servicio.procesar()).resolves.toBe(true);
    expect(query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE prestadores'),expect.anything());
    expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE validaciones_padron'),['PENDIENTE',1,'tarea']);
  });
  it('limita la espera del verificador remoto y acepta la respuesta al recuperarse',async()=>{
    let responder=false;
    const servidor=createServer((_req,res)=>{
      if(responder)res.writeHead(200,{'Content-Type':'application/json'}).end('{"verificado":true}');
    });
    const previa=process.env.VERIFICACION_URL;
    await new Promise<void>(resolve=>servidor.listen(0,'127.0.0.1',resolve));
    const direccion=servidor.address();
    if(!direccion||typeof direccion==='string')throw Error('No hay puerto de laboratorio');
    process.env.VERIFICACION_URL='http://127.0.0.1:'+direccion.port;
    try{
      const inicio=performance.now();
      await expect(verificador.estado(tarea.ruc)).resolves.toBe('PENDIENTE');
      expect(performance.now()-inicio).toBeLessThan(4500);
      responder=true;
      await expect(verificador.estado(tarea.ruc)).resolves.toBe('VERIFICADO');
    }finally{
      servidor.closeAllConnections();
      await new Promise<void>(resolve=>servidor.close(()=>resolve()));
      if(previa===undefined)delete process.env.VERIFICACION_URL;else process.env.VERIFICACION_URL=previa;
    }
  },8000);
});
