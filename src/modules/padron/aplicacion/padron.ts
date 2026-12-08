import { LocalGuardado,PUERTO_PADRON,PersistenciaPadron } from '../dominio/persistencia';
import { BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,NotFoundException,OnApplicationBootstrap,OnModuleDestroy } from '@nestjs/common';
import { z } from 'zod';
import { Auditoria,Contexto } from '../../auditoria/auditoria.module';
import { Identidad } from '../../identidad/identidad.module';
import { Usuario } from '../../identidad/seguridad';
import { diaLima,sumarDias } from '../../../infra/calendario';
import { Conexion } from '../../../infra/db';
import { fecha,texto } from '../../../infra/http';
import { estadoDocumento } from '../vigencia';
import { Geocodificador } from '../geocodificador';
import { ValidacionPadron } from '../validacion';



export const local = z.object({ ruc: z.string().regex(/^\d{11}$/), razon: texto, nombre: texto, correo: z.string().email(), categoria: texto,
  direccion: texto, distrito: texto, latitud: z.number().min(-90).max(90).optional(), longitud: z.number().min(-180).max(180).optional() })
  .strict()
  .refine(x => (x.latitud === undefined) === (x.longitud === undefined), 'Indica latitud y longitud juntas o déjalas vacías para geocodificar');
export const documento = z.object({ tipo: z.enum(['LICENCIA','ITSE','REGISTRO']), numero: texto, vence: fecha }).strict();
export type Local = z.infer<typeof local>;
const columnas = 'ruc,razon,nombre,correo,categoria,direccion,distrito,latitud,longitud';




@Injectable()
export class Padron implements OnApplicationBootstrap, OnModuleDestroy {
  private reloj?: ReturnType<typeof setInterval>;
  private diaRevisado?: string;
  private ejecutando?: Promise<void>;
  constructor(@Inject(PUERTO_PADRON) private repo:PersistenciaPadron, private identidad: Identidad, private audit: Auditoria, private validacion: ValidacionPadron, private geocodificador?: Geocodificador) {}

  onApplicationBootstrap() {
    this.reloj = setInterval(() => this.comprobar(), 60_000);
    this.reloj.unref();
    this.comprobar();
  }
  async onModuleDestroy() {
    clearInterval(this.reloj);
    await this.ejecutando;
  }
  private comprobar() {
    const dia = diaLima();
    if (this.ejecutando || dia === this.diaRevisado) return;
    this.ejecutando = this.revisar(dia).then(() => { this.diaRevisado = dia; })
      .catch(e => { console.error('Revisión de vigencias pendiente', e.message); })
      .finally(() => { this.ejecutando = undefined; });
  }
  async revisar(dia: string) {
    const limite = sumarDias(dia,30);
    return this.repo.transaccion(async cx => {
      if (!(await this.repo.iniciarRevision(dia,cx)).rowCount) return;
      await this.repo.revisarDocumentos(dia,limite,cx);
      const usuarios = await this.identidad.coordinadores(cx);
      await this.repo.crearAvisos(usuarios.map(x=>x.id),dia,limite,cx);
    });
  }
  revision() { return this.repo.revision(); }
  private cambiarRevision(cx: Conexion) { return this.repo.cambiarRevision(cx); }
  listar() { return this.repo.listar(); }
  marcas(distrito?:string) { return this.repo.marcas(distrito); }
  async uno(id:string,cx?:Conexion) {
    const resultado = await this.repo.uno(id,cx);
    if (!resultado) throw new NotFoundException('Establecimiento inexistente');
    return resultado;
  }
  async detalle(id:string, actor:Usuario) {
    if (actor.rol==='PRESTADOR' && actor.prestador_id!==id) throw new ForbiddenException('Expediente ajeno');
    const datos = await this.uno(id);
    const docs = await this.repo.documentos(id);
    return { ...datos, documentos: docs.map(doc=>({ ...doc, estado: estadoDocumento(doc.vence,diaLima()) })) };
  }
  async geocodificar(direccion: string, distrito = '') {
    const dir = direccion.trim();
    if (!dir) throw new BadRequestException('Ingresa una dirección para ubicar en el mapa');
    const ubicada = await this.geocodificador?.ubicar(dir, distrito);
    if (!ubicada) throw new NotFoundException('No se encontraron coordenadas para esa dirección en el mapa');
    return ubicada;
  }
  async guardar(datos:Local,c:Contexto,id?:string) {
    const verificacion = 'PENDIENTE';
    let { latitud, longitud } = datos;
    if (latitud === undefined || longitud === undefined) {
      const ubicada = await this.geocodificador?.ubicar(datos.direccion, datos.distrito);
      if (!ubicada) throw new BadRequestException('No se pudo ubicar la dirección en el mapa; ingresa latitud y longitud');
      latitud = ubicada.latitud;
      longitud = ubicada.longitud;
    }
    const completo = { ...datos, latitud, longitud };
    const valores = columnas.split(',').map(campo=>completo[campo as keyof typeof completo]);
    return this.repo.transaccion(async cx=>{
      let fila: LocalGuardado | undefined;
      if (id) {
        const anterior = await this.repo.bloquear(id,cx);
        if (!anterior) throw new NotFoundException('Establecimiento inexistente');
        await this.repo.guardarHistorial(id,anterior,cx);
        fila = await this.repo.actualizarPrestador(valores,verificacion,id,cx);
      } else {
        fila = await this.repo.crearPrestador(valores,verificacion,cx);
      }
      await this.validacion.encolar(cx,fila!);
      await this.audit.registrar(cx,c,id ? 'PADRON_ACTUALIZADO' : 'PADRON_CREADO',fila!.id);
      await this.cambiarRevision(cx);
      return fila;
    }).catch(e=>{ if(e.code==='23505') throw new ConflictException('Ya existe ese local para el RUC'); throw e; });
  }
  async guardarDocumento(id:string,b:z.infer<typeof documento>,c:Contexto) {
    return this.repo.transaccion(async cx=>{
      await this.uno(id,cx);
      const d = await this.repo.guardarDocumento(id,b.tipo,b.numero,b.vence,estadoDocumento(b.vence,diaLima()),cx);
      await this.audit.registrar(cx,c,'DOCUMENTO_REGISTRADO',d!.id);
      await this.cambiarRevision(cx);
      return d;
    });
  }
  async formalidad(id:string,formal:boolean,c:Contexto) {
    return this.repo.transaccion(async cx=>{
      await this.uno(id,cx);
      if(formal) {
        const docs=await this.repo.documentosFormalidad(id,cx);
        if(new Set(docs.filter(x=>x.vence >= diaLima()).map(x=>x.tipo)).size<3) throw new BadRequestException('Se requieren licencia, ITSE y registro vigentes');
        await this.repo.verificarFormalidad(id,cx);
      }
      const r=await this.repo.formalidad(id,formal,cx);
      await this.cambiarRevision(cx);
      await this.audit.registrar(cx,c,'FORMALIDAD',id,{formal});
      return r;
    });
  }
  avisos(usuario:string) {
    return this.repo.avisos(usuario,diaLima());
  }
  async hechosRiesgo(id:string) {
    await this.uno(id);
    const d=await this.repo.vencidos(id,diaLima());
    const registro=await this.repo.antecedentes(id);
    return { ...registro?.antecedentes, vencidos:d?.vencidos ?? 0 };
  }
  antecedentes(id:string,datos:Record<string,number>,c:Contexto) {
    return this.repo.transaccion(async cx=>{
      await this.uno(id,cx);
      await this.repo.actualizarAntecedentes(id,datos,cx);
      await this.audit.registrar(cx,c,'ANTECEDENTES_ACTUALIZADOS',id);
      return { actualizado:true };
    });
  }
  visitas(ids:string[]) {
    return this.repo.visitas(ids);
  }
  publico(q:string,id?:string,cx?:Conexion,filtros={categoria:'',distrito:''}) {
    return this.repo.publico(q,id,diaLima(),filtros,cx);
  }
}
