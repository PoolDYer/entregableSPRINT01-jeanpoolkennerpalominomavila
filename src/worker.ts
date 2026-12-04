import 'reflect-metadata';
import amqp from 'amqplib';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { BaseDatos,InfraestructuraModule } from './infra/db';
import { Emision,EmisionModule } from './inspecciones/infraestructura/emision';

@Module({imports:[InfraestructuraModule,EmisionModule]})
class TrabajadorModule {}
const nombre='sifitur.trabajos';

async function iniciar() {
  const app=await NestFactory.createApplicationContext(TrabajadorModule);
  const db=app.get(BaseDatos),emision=app.get(Emision);
  const conexion=await amqp.connect(process.env.AMQP_URL??'amqp://guest:guest@127.0.0.1:55672');
  const canal=await conexion.createConfirmChannel();
  await canal.assertQueue(nombre,{durable:true});
  await canal.prefetch(1);
  await canal.consume(nombre,async m=>{
    if(!m)return;
    const id=m.content.toString();
    try {
      await emision.procesar(id);
      canal.ack(m);
    } catch(e) {
      try {
        await db.pool.query("UPDATE outbox SET intentos=intentos+1,publicada=NULL,proxima=now()+interval '5 seconds',error=$1,agota=CASE WHEN tipo='AVISAR' AND intentos+1>=3 THEN now() ELSE NULL END WHERE id=$2 AND procesada IS NULL",[String(e).slice(0,1000),id]);
        canal.ack(m);
      } catch { canal.nack(m,false,true); }
    }
  });
  let turno:Promise<unknown>|undefined;
  const reloj=setInterval(()=>{
    if(turno)return;
    turno=db.transaccion(async cx=>{
      const pendientes=await db.filas<{id:string}>("SELECT id FROM outbox WHERE procesada IS NULL AND agota IS NULL AND proxima<=now() AND(publicada IS NULL OR publicada<now()-interval '2 minutes') ORDER BY proxima LIMIT 30 FOR UPDATE SKIP LOCKED",[],cx);
      for(const item of pendientes) {
        canal.sendToQueue(nombre,Buffer.from(item.id),{persistent:true,messageId:item.id});
        await canal.waitForConfirms();
        await cx.query('UPDATE outbox SET publicada=now() WHERE id=$1',[item.id]);
      }
    }).catch(error=>console.error('Despacho pendiente',error.message)).finally(()=>{turno=undefined;});
  },500);
  const detener=async()=>{clearInterval(reloj);await turno;await canal.close();await conexion.close();await app.close();};
  process.once('SIGINT',()=>void detener());
  process.once('SIGTERM',()=>void detener());
  conexion.on('error',error=>console.error('Error de RabbitMQ',error.message));
  conexion.on('close',()=>{clearInterval(reloj);void app.close().finally(()=>{process.exitCode=1;});});
  console.log('Trabajador listo para emitir y notificar actas');
}
iniciar().catch(e=>{console.error('No se pudo iniciar el trabajador',e.message);process.exitCode=1;});
