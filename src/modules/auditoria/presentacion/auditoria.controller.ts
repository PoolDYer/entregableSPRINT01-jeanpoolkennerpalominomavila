import { Controller,Get } from '@nestjs/common';
import { Roles } from '../../identidad/seguridad';
import { Auditoria } from '../aplicacion/auditoria';

@Controller('auditoria')
export class AuditoriaController {
  constructor(private readonly servicio: Auditoria) {}
  @Get() @Roles('ADMIN_TI') listar() { return this.servicio.listar(); }
}
