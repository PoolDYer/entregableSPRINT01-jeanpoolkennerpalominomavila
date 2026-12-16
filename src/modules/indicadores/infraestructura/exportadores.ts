import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Writable } from 'node:stream';
import { LOGO_DIRCETUR_PNG } from '../../../infra/logo-dircetur';

type Resumen={total:number;visitados:number;informales:number;cobertura:number;corte:string};

export async function exportarExcel(d:Resumen){
  const libro=new ExcelJS.Workbook(),hoja=libro.addWorksheet('Indicadores');
  hoja.addRows([['Total','Inspeccionados','Informales','Cobertura (%)','Corte'],[d.total,d.visitados,d.informales,d.cobertura,d.corte]]);
  return Buffer.from(await libro.xlsx.writeBuffer());
}

export function exportarPdf(d:Resumen,destino:Writable){
  const pdf=new PDFDocument({size:'A4',margin:40,info:{Title:'Indicadores de fiscalización · DIRCETUR Ayacucho',CreationDate:new Date(0)}});
  pdf.pipe(destino);
  pdf.rect(40,32,515,4).fill('#1B3B2B');
  pdf.image(LOGO_DIRCETUR_PNG,40,44,{fit:[82,50]});
  pdf.fillColor('#5A625D').font('Helvetica-Bold').fontSize(8).text('GOBIERNO REGIONAL DE AYACUCHO · DIRCETUR',134,46);
  pdf.fillColor('#1B3B2B').font('Helvetica-Bold').fontSize(17).text('Indicadores de fiscalización',134,58);
  pdf.fillColor('#5A625D').font('Helvetica').fontSize(8.5).text('SIFITUR Huamanga · Reporte Territorial Oficial',134,80);
  pdf.moveTo(40,104).lineTo(555,104).lineWidth(1).strokeColor('#1B3B2B').stroke();

  const filas:[string,string][]=[
    ['Establecimientos',String(d.total)],
    ['Inspeccionados',String(d.visitados)],
    ['Informales',String(d.informales)],
    ['Cobertura',d.cobertura.toFixed(2)+' %'],
    ['Corte',d.corte],
  ];
  let y=120;
  for(let i=0;i<filas.length;i++){
    const [etiqueta,valor]=filas[i];
    pdf.rect(40,y,515,24).fillAndStroke(i%2===0?'#F7F5F0':'#FFFFFF','#D2CCC0');
    pdf.fillColor('#5A625D').font('Helvetica-Bold').fontSize(10).text(etiqueta+': '+valor,52,y+7);
    y+=24;
  }
  pdf.end();
}
