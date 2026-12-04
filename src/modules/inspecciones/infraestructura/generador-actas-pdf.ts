import PDFDocument from 'pdfkit';
import { GeneradorActas } from '../dominio/contratos';

export class GeneradorActasPdf implements GeneradorActas {
  async generar(id:string, nombre:string, formulario:Record<string,unknown>, firma:Buffer):Promise<Buffer> {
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
}
