import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Writable } from 'node:stream';

type Resumen={total:number;visitados:number;informales:number;cobertura:number;corte:string};

export async function exportarExcel(d:Resumen){
      const libro=new ExcelJS.Workbook(),hoja=libro.addWorksheet('Indicadores');
      hoja.addRows([['Total','Inspeccionados','Informales','Cobertura (%)','Corte'],[d.total,d.visitados,d.informales,d.cobertura,d.corte]]);
  return Buffer.from(await libro.xlsx.writeBuffer());
}

export function exportarPdf(d:Resumen,destino:Writable){
      const pdf=new PDFDocument();
      pdf.pipe(destino);
      pdf.fontSize(19).text('Indicadores de fiscalización');
      pdf.fontSize(12).text('Establecimientos: '+d.total).text('Inspeccionados: '+d.visitados).text('Informales: '+d.informales).text('Cobertura: '+d.cobertura.toFixed(2)+' %').text('Corte: '+d.corte);
      pdf.end();
}
