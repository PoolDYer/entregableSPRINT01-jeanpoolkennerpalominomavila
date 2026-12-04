import { PUERTO_AUDITORIA } from './dominio/persistencia';
import { RepositorioAuditoria } from './infraestructura/repositorio-postgres';
import { Module } from '@nestjs/common';
import { Auditoria } from './aplicacion/auditoria';
import { AuditoriaController } from './presentacion/auditoria.controller';
export { Auditoria, Contexto, contexto, interno } from './aplicacion/auditoria';


@Module({ providers: [RepositorioAuditoria,{provide:PUERTO_AUDITORIA,useExisting:RepositorioAuditoria},Auditoria], controllers: [AuditoriaController], exports: [Auditoria] })
export class AuditoriaModule {}
