import { BadRequestException, ConflictException, Controller, Get, Injectable, Module, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Auditoria, AuditoriaModule, Contexto, contexto } from '../auditoria/auditoria.module';
import { Identidad, IdentidadModule } from '../identidad/identidad.module';
import { Roles, Solicitud } from '../identidad/seguridad';
import { BaseDatos, Conexion } from '../infra/db';
import { Entrada, instante, texto, uuid, Validar } from '../infra/http';

const punto = z.tuple([z.number().min(-180).max(180),z.number().min(-90).max(90)]);
const anillo = z.array(punto).min(4).refine(a=>a[0][0]===a.at(-1)![0]&&a[0][1]===a.at(-1)![1],'El anillo debe cerrarse');
const operativo = z.object({nombre:texto,inicio:instante,fin:instante,poligono:z.object({type:z.literal('Polygon'),coordinates:z.array(anillo).min(1)})}).strict().refine(o=>Date.parse(o.fin)>Date.parse(o.inicio),'El fin debe ser posterior al inicio');
const ruta = z.object({inspector:uuid,prestadores:z.array(uuid).min(1).max(500),version:z.number().int().min(0)}).strict();

@Injectable()
export class Operativos {
  constructor(private db:BaseDatos,private identidad:Identidad,private audit:Auditoria) {}
  listar(){return this.db.filas('SELECT * FROM operativos ORDER BY inicio DESC LIMIT 200');}
  async crear(datos:z.infer<typeof operativo>, c:Contexto){
    return this.db.transaccion(async cx=>{
      const r=await this.db.una<{id:string}>('INSERT INTO operativos(nombre,inicio,fin,poligono) VALUES($1,$2,$3,$4) RETURNING *',[datos.nombre,datos.inicio,datos.fin,JSON.stringify(datos.poligono)],cx);
      await this.audit.registrar(cx,c,'OPERATIVO_CREADO',r!.id);
      return r;
    });
  }
  async asignar(id:string, datos:z.infer<typeof ruta>, c:Contexto){
    return this.db.transaccion(async cx=>{
      if(!await this.identidad.inspectorActivo(datos.inspector,cx)) throw new BadRequestException('El inspector debe estar activo');
      const argumentos=[id,datos.inspector,[...new Set(datos.prestadores)]];
      const resultado=datos.version===0
        ? await this.db.una<{id:string}>('INSERT INTO rutas(operativo_id,inspector_id,prestadores) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *',argumentos,cx)
        : await this.db.una<{id:string}>('UPDATE rutas SET prestadores=$3,version=version+1 WHERE operativo_id=$1 AND inspector_id=$2 AND version=$4 RETURNING *',[...argumentos,datos.version],cx);
      if(!resultado) throw new ConflictException('La versión de la ruta cambió');
      await this.audit.registrar(cx,c,'RUTA_ASIGNADA',resultado.id);
      return resultado;
    });
  }
  rutas(id:string){return this.db.filas('SELECT id,inspector_id,prestadores,version FROM rutas WHERE operativo_id=$1 ORDER BY id',[id]);}
  propias(id:string){
    return this.db.filas(`
      SELECT r.*,o.nombre,o.inicio,o.fin,o.poligono,
        (SELECT coalesce(json_agg(json_build_object('id',p.id,'nombre',p.nombre,
          'direccion',p.direccion,'distrito',p.distrito,'categoria',p.categoria,
          'latitud',p.latitud,'longitud',p.longitud) ORDER BY visita.orden),'[]'::json)
         FROM unnest(r.prestadores) WITH ORDINALITY AS visita(id,orden)
         JOIN prestadores p ON p.id=visita.id) AS visitas
      FROM rutas r JOIN operativos o ON o.id=r.operativo_id
      WHERE r.inspector_id=$1 ORDER BY o.inicio DESC
    `,[id]);
  }
  autorizada(inspector:string,prestador:string,ruta:string,version:number,cx:Conexion=this.db.pool){
    return this.db.una('SELECT r.id FROM rutas r JOIN operativos o ON o.id=r.operativo_id WHERE r.id=$1 AND r.inspector_id=$2 AND $3=ANY(r.prestadores) AND r.version=$4 AND now() BETWEEN o.inicio AND o.fin FOR SHARE OF r',[ruta,inspector,prestador,version],cx);
  }
  tienePrestador(inspector:string,prestador:string){
    return this.db.una('SELECT id FROM rutas WHERE inspector_id=$1 AND $2=ANY(prestadores)',[inspector,prestador]);
  }
}

@ApiTags('Operativos') @ApiBearerAuth()
@Controller()
class OperativosController {
  constructor(private s:Operativos) {}
  @Get('operativos') @Roles('COORDINADOR') listar(){return this.s.listar();}
  @Post('operativos') @Roles('COORDINADOR') crear(@Entrada(operativo) b:z.infer<typeof operativo>,@Req() r:Solicitud){return this.s.crear(b,contexto(r));}
  @Get('operativos/:id/rutas') @Roles('COORDINADOR') rutas(@Param('id',new Validar(uuid)) id:string){return this.s.rutas(id);}
  @Post('operativos/:id/rutas') @Roles('COORDINADOR') asignar(@Param('id',new Validar(uuid)) id:string,@Entrada(ruta) b:z.infer<typeof ruta>,@Req() r:Solicitud){return this.s.asignar(id,b,contexto(r));}
  @Get('rutas/mias') @Roles('INSPECTOR') propias(@Req() r:Solicitud){return this.s.propias(r.usuario.id);}
}
@Module({imports:[IdentidadModule,AuditoriaModule],providers:[Operativos],exports:[Operativos],controllers:[OperativosController]})
export class OperativosModule {}
