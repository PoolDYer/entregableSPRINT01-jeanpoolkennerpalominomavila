import 'reflect-metadata';
import amqp from 'amqplib';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { InfraestructuraModule } from './infra/db';
import { DespachoInspecciones,InspeccionesModule,ProcesarActaCasoUso } from './modules/inspecciones';

@Module({imports:[InfraestructuraModule,InspeccionesModule]})
class TrabajadorModule {}
const nombre='sifitur.trabajos';

function urlRabbit():string {
  if(process.env.AMQP_URL)return process.env.AMQP_URL;
  const host=process.env.RABBITMQ_HOST??'127.0.0.1:55672';
  const puerto=process.env.RABBITMQ_PORT;
  const destino=puerto&&!host.includes(':')?`${host}:${puerto}`:host;
  const usuario=encodeURIComponent(process.env.RABBITMQ_DEFAULT_USER??'guest');
  const clave=encodeURIComponent(process.env.RABBITMQ_DEFAULT_PASS??'guest');
  return `amqp://${usuario}:${clave}@${destino}`;
}

export async function iniciar() {
  const app=await NestFactory.createApplicationContext(TrabajadorModule);
  const inspecciones=app.get(DespachoInspecciones),emision=app.get(ProcesarActaCasoUso);
  const conexion=await amqp.connect(urlRabbit());
  const canal=await conexion.createConfirmChannel();
  const colaQuorum=process.env.RABBITMQ_QUORUM==='true';
  await canal.assertQueue(nombre,colaQuorum?{durable:true,arguments:{'x-queue-type':'quorum'}}:{durable:true});
  await canal.prefetch(1);
  await canal.consume(nombre,async m=>{
    if(!m)return;
    const id=m.content.toString();
    try {
      await emision.procesar(id);
      canal.ack(m);
    } catch(e) {
      try {
        await inspecciones.reintentarTrabajo(id,e);
        canal.ack(m);
      } catch { canal.nack(m,false,true); }
    }
  });
  let turno:Promise<unknown>|undefined;
  const reloj=setInterval(()=>{
    if(turno)return;
    turno=inspecciones.despacharTrabajos(async id=>{
      canal.sendToQueue(nombre,Buffer.from(id),{persistent:true,messageId:id});
      await canal.waitForConfirms();
    }).catch(error=>console.error('Despacho pendiente',error.message)).finally(()=>{turno=undefined;});
  },500);
  const detener=async()=>{clearInterval(reloj);await turno;await canal.close();await conexion.close();await app.close();};
  process.once('SIGINT',()=>void detener());
  process.once('SIGTERM',()=>void detener());
  conexion.on('error',error=>console.error('Error de RabbitMQ',error.message));
  conexion.on('close',()=>{clearInterval(reloj);void app.close().finally(()=>{process.exitCode=1;});});
  console.log('Trabajador listo para emitir y notificar actas');
}
/* istanbul ignore next: exercised by the executable entrypoint, not by module-level tests. */
if(require.main===module) iniciar().catch(e=>{console.error('No se pudo iniciar el trabajador',e.message);process.exitCode=1;});
