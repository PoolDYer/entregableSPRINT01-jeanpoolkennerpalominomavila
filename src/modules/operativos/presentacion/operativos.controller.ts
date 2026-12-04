import { Controller,Get,Param,Post,Req } from '@nestjs/common';
import { ApiBearerAuth,ApiTags } from '@nestjs/swagger';
import { contexto } from '../../auditoria/auditoria.module';
import { Roles,Solicitud } from '../../identidad/seguridad';
import { Entrada,uuid,Validar } from '../../../infra/http';
import { RepositorioOperativos } from '../infraestructura/repositorio-postgres';
import { Operativos } from '../aplicacion/operativos';
import { z } from 'zod';
import { instante,texto } from '../../../infra/http';

const punto = z.tuple([z.number().min(-180).max(180),z.number().min(-90).max(90)]);
const anillo = z.array(punto).min(4).refine(a=>a[0][0]===a.at(-1)![0]&&a[0][1]===a.at(-1)![1],'El anillo debe cerrarse');
const operativo = z.object({nombre:texto,inicio:instante,fin:instante,poligono:z.object({type:z.literal('Polygon'),coordinates:z.array(anillo).min(1)})}).strict().refine(o=>Date.parse(o.fin)>Date.parse(o.inicio),'El fin debe ser posterior al inicio');
const ruta = z.object({inspector:uuid,prestadores:z.array(uuid).min(1).max(500),version:z.number().int().min(0)}).strict();

@ApiTags('Operativos') @ApiBearerAuth()
@Controller()
export class OperativosController {
  constructor(private s:RepositorioOperativos,private consultas:Operativos) {}
  @Get('operativos') @Roles('COORDINADOR') listar(){return this.s.listar();}
  @Post('operativos') @Roles('COORDINADOR') crear(@Entrada(operativo) b:z.infer<typeof operativo>,@Req() r:Solicitud){return this.s.crear(b,contexto(r));}
  @Get('operativos/:id/rutas') @Roles('COORDINADOR') rutas(@Param('id',new Validar(uuid)) id:string){return this.s.rutas(id);}
  @Post('operativos/:id/rutas') @Roles('COORDINADOR') asignar(@Param('id',new Validar(uuid)) id:string,@Entrada(ruta) b:z.infer<typeof ruta>,@Req() r:Solicitud){return this.s.asignar(id,b,contexto(r));}
  @Get('rutas/mias') @Roles('INSPECTOR') propias(@Req() r:Solicitud){return this.consultas.propias(r.usuario.id);}
}
