import { BadRequestException, Controller, Get, Injectable, Module, Param, Query, Res } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Response } from 'express';
import { Roles } from '../identidad/seguridad';
import { Inspecciones,InspeccionesModule } from '../inspecciones/inspecciones.module';
import { Padron,PadronModule } from '../padron/padron.module';

@Injectable()
class Indicadores {
  constructor(private padron:Padron,private inspecciones:Inspecciones){}
  async datos(q:{distrito?:string;desde?:string;hasta?:string}){
    const desde=q.desde??'2000-01-01',hasta=q.hasta??new Date().toISOString();
    if(!Number.isFinite(Date.parse(desde))||!Number.isFinite(Date.parse(hasta))||Date.parse(desde)>Date.parse(hasta))throw new BadRequestException('Periodo inválido');
    const [locales,cuentas]=await Promise.all([this.padron.marcas(q.distrito),this.inspecciones.metricas(desde,hasta)]);
    const inspecciones=new Map(cuentas.map(c=>[c.prestador_id,c.total]));
    const visitados=locales.filter(l=>inspecciones.has(l.id)).length;
    const informales=locales.filter(l=>!l.formal).length;
    const geojson={type:'FeatureCollection',features:locales.map(l=>({type:'Feature',geometry:{type:'Point',coordinates:[l.longitud,l.latitud]},properties:{distrito:l.distrito,formal:l.formal,inspecciones:inspecciones.get(l.id)??0}}))};
    return {total:locales.length,visitados,informales,cobertura:locales.length?visitados/locales.length*100:0,corte:hasta,geojson};
  }
}
@ApiTags('Indicadores') @ApiBearerAuth() @Roles('COORDINADOR','ADMIN_TI')
@Controller('indicadores')
class IndicadoresController {
  constructor(private s:Indicadores){}
  @Get() resumen(@Query() q:{distrito?:string;desde?:string;hasta?:string}){return this.s.datos(q);}
  @Get('exportar/:formato')
  async exportar(@Param('formato') formato:string,@Query() q:{distrito?:string;desde?:string;hasta?:string},@Res() res:Response){
    const d=await this.s.datos(q);
    if(formato==='geojson'){res.type('application/geo+json').send(d.geojson);return;}
    if(formato==='xlsx'){
      const libro=new ExcelJS.Workbook(),hoja=libro.addWorksheet('Indicadores');
      hoja.addRows([['Total','Inspeccionados','Informales','Cobertura (%)','Corte'],[d.total,d.visitados,d.informales,d.cobertura,d.corte]]);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(Buffer.from(await libro.xlsx.writeBuffer()));return;
    }
    if(formato==='pdf'){
      const pdf=new PDFDocument();
      res.type('application/pdf');
      pdf.pipe(res);
      pdf.fontSize(19).text('Indicadores de fiscalización');
      pdf.fontSize(12).text('Establecimientos: '+d.total).text('Inspeccionados: '+d.visitados).text('Informales: '+d.informales).text('Cobertura: '+d.cobertura.toFixed(2)+' %').text('Corte: '+d.corte);
      pdf.end();return;
    }
    throw new BadRequestException('Formato de exportación inválido');
  }
}
@Module({imports:[PadronModule,InspeccionesModule],providers:[Indicadores],controllers:[IndicadoresController]})
export class IndicadoresModule {}
