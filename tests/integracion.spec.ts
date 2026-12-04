import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { INestApplication } from '@nestjs/common';
import { iniciar } from '../src/main';
import { Padron } from '../src/padron/padron.module';
import { BaseDatos } from '../src/infra/db';
import { diaLima,sumarDias } from '../src/infra/calendario';

const ejecutar=promisify(execFile);
const integrar=process.env.JEST_INTEGRACION==='1'?describe:describe.skip;
integrar('SIFITUR con servicios de laboratorio',()=>{
  let app:INestApplication;
  let api:string;
  beforeAll(async()=>{
    process.env.PORT='0';
    app=await iniciar();
    api=await app.getUrl();
  },25_000);
  afterAll(async()=>{await app?.close();});

  it('recorre API, custodia, trabajador y correo con persistencia real',async()=>{
    const resultado=await ejecutar(process.execPath,['tests/integracion.mjs'],{
      env:{...process.env,API_URL:api},
    });
    expect(JSON.parse(resultado.stdout)).toMatchObject({estado:'aprobado'});
  },100_000);

  it('registra alertas idempotentes dentro del plazo y excluye el día 30',async()=>{
    const db=app.get(BaseDatos),padron=app.get(Padron);
    const siguiente=await db.una<{dia:string}>('SELECT (GREATEST(COALESCE(max(dia),$1::date),$1::date)+1)::text AS dia FROM revisiones',[diaLima()]);
    const dia=siguiente!.dia;
    const coord=await db.una<{id:string}>("SELECT id FROM usuarios WHERE activo AND rol='COORDINADOR' LIMIT 1");
    const local=await db.una<{id:string}>('SELECT id FROM prestadores ORDER BY actualizado DESC LIMIT 1');
    const lotes=await db.filas<{id:string}>(`
      INSERT INTO documentos(prestador_id,tipo,numero,vence)
      SELECT $1,'ITSE',gen_random_uuid()::text,v FROM unnest($2::date[]) AS f(v) RETURNING id
    `,[local!.id,[-1,0,29,30].map(d=>sumarDias(dia,d))]);
    await Promise.all([padron.revisar(dia),padron.revisar(dia)]);
    const avisos=await db.filas<{documento:string}>('SELECT documento FROM avisos WHERE destinatario=$1 AND documento=ANY($2::uuid[])',[coord!.id,lotes.map(l=>l.id)]);
    expect(avisos.map(a=>a.documento).sort()).toEqual([lotes[1].id,lotes[2].id].sort());
    expect((await db.una<{estado:string}>('SELECT estado FROM documentos WHERE id=$1',[lotes[0].id]))?.estado).toBe('VENCIDO');
  });
});
