import { Injectable, Module } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { Auditoria, AuditoriaModule, interno } from '../../auditoria/auditoria.module';
import { Correo, CorreoModule } from '../../infra/correo';
import { BaseDatos } from '../../infra/db';
import { Padron, PadronModule } from '../../padron/padron.module';
import { sha256 } from '../dominio/inspeccion';
import { Objetos, ObjetosModule } from './objetos';

export type Trabajo={id:string;tipo:'EMITIR'|'AVISAR';recurso:string};
type Acta={id:string;prestador_id:string;estado:string;firma:string;formulario:Record<string,unknown>;acta_objeto:string|null};

async function generar(id:string, nombre:string, formulario:Record<string,unknown>, firma:Buffer):Promise<Buffer> {
  const doc=new PDFDocument({info:{Title:'Acta de fiscalización de SIFITUR',CreationDate:new Date(0)}});
  return new Promise((resolve,reject)=>{
    const partes:Buffer[]=[];
    doc.on('data',b=>partes.push(b)).on('end',()=>resolve(Buffer.concat(partes))).on('error',reject);
    try {
      doc.fontSize(20).text('Acta de fiscalización · SIFITUR');
      doc.moveDown().fontSize(11).text('Expediente: '+id).text('Establecimiento: '+nombre);
      for(const [campo,valor] of Object.entries(formulario)) doc.text(campo+': '+(typeof valor==='string'?valor:JSON.stringify(valor)));
      doc.moveDown().text('Firma manuscrita digitalizada').image(firma,{fit:[200,100]});
      doc.end();
    } catch(error) { reject(error); }
  });
}

@Injectable()
export class Emision {
  constructor(private db:BaseDatos,private objetos:Objetos,private correo:Correo,private audit:Auditoria,private padron:Padron) {}
  async procesar(id:string) {
    return this.db.transaccion(async cx=>{
      const tarea=await this.db.una<Trabajo>('SELECT id,tipo,recurso FROM outbox WHERE id=$1 AND procesada IS NULL AND agota IS NULL FOR UPDATE',[id],cx);
      if(!tarea) return;
      const acta=await this.db.una<Acta>('SELECT * FROM inspecciones WHERE id=$1 FOR UPDATE',[tarea.recurso],cx);
      if(!acta)throw new Error('Inspección no registrada');
      const p=await this.padron.uno(acta.prestador_id,cx);
      const contexto={...interno,correlacion:tarea.id};
      if(tarea.tipo==='EMITIR'&&acta.estado==='RECIBIDA') {
        const firma=await this.db.una<{objeto:string;sha256:string}>("SELECT objeto,sha256 FROM evidencias WHERE id=$1 AND inspeccion_id=$2 AND tipo='FIRMA'",[acta.firma,acta.id],cx);
        if(!firma)throw new Error('Firma no encontrada');
        const original=await this.objetos.obtener(firma.objeto);
        if(sha256(original)!==firma.sha256)throw new Error('Firma no íntegra');
        const contenido=await generar(acta.id,p.nombre,acta.formulario,original);
        const hash=sha256(contenido),objeto='actas/'+acta.id+'/'+hash+'.pdf';
        await this.objetos.guardar(objeto,contenido,'application/pdf');
        await cx.query("UPDATE inspecciones SET estado='EMITIDA',acta_objeto=$1,acta_hash=$2 WHERE id=$3",[objeto,hash,acta.id]);
        await this.audit.registrar(cx,contexto,'ACTA_EMITIDA',acta.id,{hash});
        await cx.query("INSERT INTO outbox(tipo,recurso,datos) VALUES('AVISAR',$1,'{}') ON CONFLICT DO NOTHING",[acta.id]);
      }
      if(tarea.tipo==='AVISAR'&&acta.estado==='EMITIDA'&&acta.acta_objeto) {
        await this.correo.enviar(p.correo,'Acta de fiscalización SIFITUR','Adjuntamos el acta del expediente '+acta.id,await this.objetos.obtener(acta.acta_objeto),tarea.id);
        await this.audit.registrar(cx,contexto,'ACTA_NOTIFICADA',acta.id);
      }
      await cx.query('UPDATE outbox SET procesada=now(),error=NULL WHERE id=$1',[id]);
    });
  }
}
@Module({imports:[ObjetosModule,CorreoModule,AuditoriaModule,PadronModule],providers:[Emision],exports:[Emision]})
export class EmisionModule {}
