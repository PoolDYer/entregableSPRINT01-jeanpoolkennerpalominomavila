import { Body,ConflictException,Controller,Get,Param,Post,Req,Res,UploadedFile,UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth,ApiBody,ApiConsumes,ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { z } from 'zod';
import { contexto } from '../../auditoria/auditoria.module';
import { Roles,Solicitud } from '../../identidad/seguridad';
import { Entrada,instante,texto,uuid,Validar } from '../../../infra/http';
import { Ficha } from '../dominio/inspeccion';
import { Inspecciones } from '../dominio/contratos';

export const esquemaFicha=z.object({operacion:uuid,prestador_id:uuid,ruta_id:uuid,version:z.number().int().positive(),formulario:z.record(z.unknown()),foto:uuid,firma:uuid}).strict().refine(x=>x.foto!==x.firma);
const carga=z.object({prestador_id:uuid,tipo:z.enum(['FOTO','FIRMA','DESCARGO']),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
type Archivo={mimetype:string;buffer:Buffer};

@ApiTags('Inspecciones') @ApiBearerAuth()
@Controller()
export class InspeccionesController {
  constructor(private s:Inspecciones) {}
  @Post('evidencias') @Roles('INSPECTOR','PRESTADOR')
  // Multer interrumpe la transferencia al alcanzar el límite. Se admiten 5 MiB exactos.
  @UseInterceptors(FileInterceptor('archivo',{limits:{fileSize:5*1024*1024+1}}))
  @ApiConsumes('multipart/form-data')
  @ApiBody({schema:{type:'object',required:['archivo','prestador_id','tipo','sha256'],properties:{archivo:{type:'string',format:'binary'},prestador_id:{type:'string',format:'uuid'},tipo:{type:'string'},sha256:{type:'string'}}}})
  subir(@UploadedFile() f:Archivo,@Body(new Validar(carga)) b:z.infer<typeof carga>,@Req() r:Solicitud){return this.s.subir(f,b,r.usuario);}
  @Post('inspecciones') @Roles('INSPECTOR')
  guardar(@Entrada(esquemaFicha) f:Ficha,@Req() r:Solicitud){return this.s.borrador(f,r.usuario.id);}
  @Post('inspecciones/:operacion/confirmar') @Roles('INSPECTOR')
  confirmar(@Param('operacion',new Validar(uuid)) id:string,@Entrada(esquemaFicha) f:Ficha,@Req() r:Solicitud){
    if(id!==f.operacion)throw new ConflictException('El identificador de operación no coincide');
    return this.s.confirmar(f,r.usuario.id,contexto(r));
  }
  @Get('inspecciones') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  listar(@Req() r:Solicitud){return this.s.listar(r.usuario);}
  @Get('inspecciones/:operacion') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  recuperar(@Param('operacion',new Validar(uuid)) id:string,@Req() r:Solicitud){return this.s.propia(id,r.usuario);}
  @Get('inspecciones/:operacion/acta') @Roles('COORDINADOR','ADMIN_TI','INSPECTOR','PRESTADOR')
  async pdf(@Param('operacion',new Validar(uuid)) id:string,@Req() r:Solicitud,@Res() respuesta:Response){
    const descarga=this.s.descargarPdf
      ? await this.s.descargarPdf(id,r.usuario)
      : {contenido:await this.s.pdf(id,r.usuario),archivo:undefined};
    if(descarga.archivo && typeof respuesta.setHeader==='function'){
      respuesta.setHeader('Content-Disposition',`attachment; filename="${descarga.archivo}"`);
    }
    respuesta.type('application/pdf').send(descarga.contenido);
  }
  @Post('inspecciones/:operacion/plazo') @Roles('COORDINADOR')
  plazo(@Param('operacion',new Validar(uuid)) id:string,@Entrada(z.object({plazo:instante}).strict()) b:{plazo:string},@Req() r:Solicitud){return this.s.actualizar(id,contexto(r),b);}
  @Post('inspecciones/:operacion/anular') @Roles('COORDINADOR')
  anular(@Param('operacion',new Validar(uuid)) id:string,@Entrada(z.object({motivo:texto}).strict()) b:{motivo:string},@Req() r:Solicitud){return this.s.actualizar(id,contexto(r),b);}
}
