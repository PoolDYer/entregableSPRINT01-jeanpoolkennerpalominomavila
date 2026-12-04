import { ConsultaPublica } from '../src/modules/consulta/aplicacion/consulta';
import { ConsultaModule } from '../src/modules/consulta/consulta.module';

describe('consulta pública y fábrica del módulo', () => {
  it('normaliza filtros, deriva consultas a réplica y usa primaria como respaldo', async () => {
    const proveedor = (Reflect.getMetadata('providers', ConsultaModule) as any[]).find(x => x.provide === ConsultaPublica);
    const padron = { revision: jest.fn(async () => ({ revision: '12' })), publico: jest.fn(async () => [{ origen: 'primaria' }]) };
    const replica = { leer: jest.fn(async (_revision: string, consulta: (pool: any) => Promise<unknown[]>) => consulta({ replica: true })) };
    const cache = { leer: jest.fn(async (_clave: string, cargar: () => Promise<unknown[]>) => ({ datos: await cargar(), cache: 'FALLO' })) };
    const servicio: ConsultaPublica = proveedor.useFactory(padron, replica, cache);

    await expect(servicio.consulta('12345678901')).resolves.toMatchObject({ datos: [{ origen: 'primaria' }] });
    expect(padron.publico).toHaveBeenCalledWith('12345678901', undefined, { replica: true }, { categoria: '', distrito: '' });
    replica.leer.mockResolvedValueOnce(undefined as never);
    await expect(servicio.consulta('hotel', undefined, { categoria: 'hotel', distrito: 'Huamanga' })).resolves.toMatchObject({ datos: [{ origen: 'primaria' }] });
    expect(cache.leer.mock.calls[1][0]).toContain('"hotel"');
    const sinReplica = { leer: jest.fn(async () => undefined) };
    const respaldo: ConsultaPublica = proveedor.useFactory(padron, sinReplica, cache);
    await respaldo.consulta('hotel');
    expect(padron.publico).toHaveBeenLastCalledWith('hotel', undefined, undefined, { categoria: '', distrito: '' });
  });
});
