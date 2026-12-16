/** @jest-environment jsdom */
/// <reference path="./types.d.ts" />
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { webcrypto } from 'node:crypto';
import QRCode from 'qrcode';
import { App } from '../web/src/App.jsx';
import { calcularEscena, construirUrlTile, desproyectarPunto, proyectarMercator } from '../web/src/gis.js';
import { MapaGis } from '../web/src/MapaGis.jsx';
import { Administracion, Coordinacion, Expediente, InspeccionGuiada, MisRutas } from '../web/src/vistas.jsx';
import { CredencialesQR, ExpedientesSanciones, HistorialActas, SoportePoltur } from '../web/src/vistas_extra.jsx';

jest.mock('qrcode', () => ({
  __esModule: true,
  default: { toDataURL: jest.fn(async (url: string) => 'data:image/png;base64,QR_' + encodeURIComponent(url)) },
}));

beforeAll(() => {
  if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  }
  if (!File.prototype.arrayBuffer) {
    File.prototype.arrayBuffer = function () {
      return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.readAsArrayBuffer(this);
      });
    };
  }
});

const jsonResp = (data: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => data }) as Response;

afterEach(() => {
  sessionStorage.clear();
  jest.restoreAllMocks();
});

describe('App (Acceso split-screen, refresh 401 y enrutamiento por rol)', () => {
  it('alterna perfiles, envía recuperación, inicia sesión y cierra sesión limpiando sessionStorage', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/auth/recuperar')) {
        return jsonResp({ mensaje: 'Si la cuenta existe, se enviará un enlace.' }, 201);
      }
      if (url.endsWith('/auth/login')) {
        return jsonResp(
          { acceso: 'jwt-1', renovacion: 'ref-1', usuario: { id: 'u1', nombre: 'Elena Coord', rol: 'COORDINADOR', prestador_id: null } },
          201,
        );
      }
      return jsonResp([], 200);
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    render(<App base="http://api.local/api/v1" portal="http://pub.local" />);

    fireEvent.click(screen.getByRole('button', { name: 'Prestador Turístico' }));
    expect(screen.getByText(/expediente y presentar subsanaciones/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '¿Olvidaste tu acceso?' }));
    const recForm = screen.getByRole('heading', { name: 'Recuperar acceso' }).closest('section')!;
    fireEvent.change(within(recForm).getByLabelText('Correo'), { target: { value: 'coord@sifitur.test' } });
    fireEvent.submit(within(recForm).getByRole('button', { name: 'Enviar enlace' }).closest('form')!);
    await waitFor(() => expect(screen.getByText('Operación completada.')).toBeTruthy());

    const loginSec = screen.getByRole('heading', { name: 'Ingresar' }).closest('section')!;
    fireEvent.change(within(loginSec).getByLabelText('Correo'), { target: { value: 'coord@sifitur.test' } });
    fireEvent.change(within(loginSec).getByLabelText('Contraseña'), { target: { value: 'ClaveSegura123' } });
    fireEvent.submit(within(loginSec).getByRole('button', { name: 'Iniciar sesión' }).closest('form')!);

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Coordinación Operativa de Fiscalización' })).toBeTruthy());
    expect(JSON.parse(sessionStorage.getItem('sifitur')!).usuario.rol).toBe('COORDINADOR');

    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(sessionStorage.getItem('sifitur')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Iniciar sesión en SIFITUR' })).toBeTruthy();
  });

  it('renueva automáticamente el token ante HTTP 401 usando /auth/refresh', async () => {
    sessionStorage.setItem(
      'sifitur',
      JSON.stringify({ acceso: 'viejo', renovacion: 'ref-old', usuario: { id: 'u2', nombre: 'Insp', rol: 'INSPECTOR', prestador_id: null } }),
    );
    let llamadasRutas = 0;
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/rutas/mias')) {
        llamadasRutas++;
        if (llamadasRutas === 1) return jsonResp({ message: 'Caducado' }, 401);
        expect((init?.headers as Headers).get('Authorization')).toBe('Bearer nuevo-jwt');
        return jsonResp([], 200);
      }
      if (url.endsWith('/auth/refresh')) {
        return jsonResp(
          { acceso: 'nuevo-jwt', renovacion: 'ref-new', usuario: { id: 'u2', nombre: 'Insp', rol: 'INSPECTOR', prestador_id: null } },
          201,
        );
      }
      return jsonResp([], 200);
    }) as unknown as typeof fetch;

    render(<App base="http://api.local/api/v1" portal="http://pub.local" />);
    await waitFor(() => expect(screen.getByText('Aún no tienes rutas asignadas.')).toBeTruthy());
    expect(JSON.parse(sessionStorage.getItem('sifitur')!).acceso).toBe('nuevo-jwt');
  });

  it('reanuda la carga de firma sin volver a subir la foto tras una renovación rechazada', async () => {
    const inspector = { id: 'inspector', nombre: 'Inspector QA', rol: 'INSPECTOR' };
    sessionStorage.setItem('sifitur', JSON.stringify({ acceso: 'anterior', renovacion: 'revocada', usuario: inspector }));
    const ruta = {
      id: 'ruta', nombre: 'Ruta QA', version: 1,
      inicio: new Date(Date.now() - 60000).toISOString(), fin: new Date(Date.now() + 3600000).toISOString(),
      visitas: [{ id: 'local', nombre: 'Local QA', direccion: 'Ayacucho', latitud: -13.16, longitud: -74.22 }],
    };
    const intentos: string[] = [];
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/rutas/mias')) return jsonResp([ruta]);
      if (url.endsWith('/auth/refresh')) return jsonResp({ message: 'Renovación inválida' }, 401);
      if (url.endsWith('/auth/login')) return jsonResp({ acceso: 'nuevo', renovacion: 'vigente', usuario: inspector }, 201);
      if (url.endsWith('/evidencias')) {
        const form = init?.body as FormData;
        const tipo = String(form.get('tipo'));
        intentos.push(tipo);
        if (tipo === 'FIRMA' && (init?.headers as Headers).get('Authorization') === 'Bearer anterior') {
          return jsonResp({ message: 'Acceso caducado' }, 401);
        }
        return jsonResp({ id: tipo, sha256: form.get('sha256'), bytes: (form.get('archivo') as File).size }, 201);
      }
      throw Error('Ruta inesperada');
    }) as unknown as typeof fetch;
    render(<App base="http://api.local/api/v1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar inspección' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.change(screen.getByLabelText('Motivo / descripción de la inspección'), { target: { value: 'Control operativo QA' } });
    fireEvent.change(screen.getByLabelText('Observación de la visita'), { target: { value: 'Visita QA' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    const user = userEvent.setup();
    await user.upload(screen.getByLabelText('Fotografía'), new File(['foto'], 'foto.png', { type: 'image/png' }));
    await user.upload(screen.getByLabelText('Firma manuscrita digitalizada'), new File(['firma'], 'firma.png', { type: 'image/png' }));
    const cargar = () => fireEvent.submit(screen.getByRole('button', { name: 'Cargar evidencias y continuar' }).closest('form')!);
    cargar();
    await screen.findByRole('heading', { name: 'Vuelve a iniciar sesión' });
    expect(screen.getByText(/Fotografía: foto\.png/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Correo de la cuenta'), { target: { value: 'qa@sifitur.test' } });
    fireEvent.change(screen.getByLabelText('Contraseña de la cuenta'), { target: { value: 'clave-prueba' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Restablecer sesión' }).closest('form')!);
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Vuelve a iniciar sesión' })).toBeNull());
    cargar();
    await screen.findByRole('button', { name: 'Confirmar inspección' });
    expect(intentos).toEqual(['FOTO', 'FIRMA', 'FIRMA']);
  });

  it('comparte una única renovación cuando el expediente recibe tres HTTP 401 a la vez', async () => {
    const usuario = { id: 'prestador', nombre: 'Prestador QA', rol: 'PRESTADOR', prestador_id: 'local' };
    sessionStorage.setItem('sifitur', JSON.stringify({ acceso: 'anterior', renovacion: 'reinicio', usuario }));
    let renovaciones = 0;
    let solicitudesCaducadas = 0;
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        renovaciones++;
        return jsonResp({ acceso: 'nuevo', renovacion: 'vigente', usuario }, 201);
      }
      if ((init?.headers as Headers).get('Authorization') === 'Bearer anterior') {
        solicitudesCaducadas++;
        return jsonResp({}, 401);
      }
      if (url.endsWith('/prestadores/local')) return jsonResp({ id: 'local', nombre: 'Local QA' });
      return jsonResp([]);
    }) as unknown as typeof fetch;
    render(<App base="http://api.local/api/v1" />);
    await screen.findByRole('heading', { name: 'Local QA' });
    expect(solicitudesCaducadas).toBe(3);
    expect(renovaciones).toBe(1);
  });
});

describe('Vistas del Coordinador (Coordinacion, ExpedientesSanciones, CredencialesQR)', () => {
  it('conserva el establecimiento al guardar un documento y muestra por qué el riesgo queda pendiente', async () => {
    const local = { id: 'p-1', nombre: 'Hotel de prueba', formal: true };
    let documentos: object[] = [];
    const json = jest.fn(async (ruta: string, metodo = 'GET', datos?: object) => {
      if (ruta === '/prestadores') return [local];
      if (ruta === '/prestadores/p-1') return { ...local, documentos };
      if (ruta === '/prestadores/p-1/documentos' && metodo === 'POST') {
        const doc = { id: 'd-1', ...datos, estado: 'VIGENTE' };
        documentos = [doc];
        return doc;
      }
      if (ruta === '/prestadores/p-1/riesgo') return { nivel: 'PENDIENTE', politica: null };
      throw new Error('Ruta inesperada');
    });
    render(<CredencialesQR json={json} portal="https://portal.test" localCampos={[]} />);
    await screen.findByRole('img', { name: 'Código QR de Hotel de prueba' });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar documento' }));
    fireEvent.change(screen.getByLabelText('Número'), { target: { value: 'L-123' } });
    fireEvent.change(screen.getByLabelText('Vencimiento'), { target: { value: '2030-01-01' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar documento' }).closest('form')!);
    expect(await screen.findByText(/LICENCIA · L-123/)).toBeTruthy();
    expect(await screen.findByRole('img', { name: 'Código QR de Hotel de prueba' })).toBeTruthy();
    expect(json).not.toHaveBeenCalledWith('/prestadores/d-1');
    fireEvent.click(screen.getByRole('button', { name: 'Evaluar riesgo' }));
    expect(await screen.findByText(/No hay una política de riesgo configurada/)).toBeTruthy();
  });

  it('Coordinacion valida polígono mínimo de 3 vértices, crea operativo y guarda ruta versionada', async () => {
    const json = jest.fn(async (ruta: string, metodo = 'GET', datos?: unknown) => {
      if (ruta === '/operativos' && metodo === 'GET') return [];
      if (ruta === '/usuarios/inspectores') return [{ id: 'insp-1', nombre: 'Carlos Mendoza' }];
      if (ruta === '/prestadores') return [
        { id: 'p-1', nombre: 'Hotel Santa Clara', ruc: '20452899120', latitud: -13.1604, longitud: -74.2257 },
        { id: 'p-2', nombre: 'Hostal Mirador', ruc: '20452899121' },
      ];
      if (ruta === '/prestadores/p-2') return { id: 'p-2', nombre: 'Hostal Mirador', latitud: -13.1640, longitud: -74.2230 };
      if (ruta === '/operativos' && metodo === 'POST') return { id: 'op-1', nombre: (datos as { nombre: string }).nombre, poligono: { coordinates: [[[-74.23, -13.15], [-74.22, -13.15], [-74.22, -13.17]]] } };
      if (ruta === '/operativos/op-1/rutas' && metodo === 'GET') return [];
      if (ruta === '/operativos/op-1/rutas' && metodo === 'POST') {
        const body = datos as { inspector: string; prestadores: string[]; version: number };
        return { id: 'r-1', inspector_id: body.inspector, prestadores: body.prestadores, version: body.version + 1 };
      }
      return [];
    });

    render(<Coordinacion json={json} />);
    await waitFor(() => expect(screen.getByLabelText('Operativo')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo operativo' }));
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Semana Santa' } });
    fireEvent.change(screen.getByLabelText('Inicio'), { target: { value: '2026-12-04T08:00' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '2026-12-04T18:00' } });
    fireEvent.change(screen.getByLabelText(/Vértices del sector/i), { target: { value: '-74.23, -13.15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Programar operativo' }));

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('al menos tres pares'));

    fireEvent.change(screen.getByLabelText(/Vértices del sector/i), { target: { value: '-74.23, -13.15\n-74.22, -13.15\n-74.22, -13.17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Programar operativo' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Asignar o actualizar ruta' })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Inspector'), { target: { value: 'insp-1' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hotel Santa Clara' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ruta' }));

    await waitFor(() => expect(screen.getByText('Ruta guardada y disponible para el inspector.')).toBeTruthy());
    expect(json).toHaveBeenCalledWith('/operativos/op-1/rutas', 'POST', { inspector: 'insp-1', prestadores: ['p-1'], version: 0 });

    fireEvent.click(screen.getByRole('button', { name: 'Editar ruta' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hostal Mirador' }));
    fireEvent.click(screen.getByRole('button', { name: 'Subir Hostal Mirador' }));
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar ruta a v2' }));

    await waitFor(() => expect(json).toHaveBeenCalledWith('/operativos/op-1/rutas', 'POST', { inspector: 'insp-1', prestadores: ['p-2', 'p-1'], version: 1 }));
  });

  it('ExpedientesSanciones permite fijar plazo y evaluar descargos, y CredencialesQR aplica RBAC', async () => {
    const json = jest.fn(async (ruta: string) => {
      if (ruta === '/inspecciones') return [{ id: 'i1', operacion: 'op-uuid-1', estado: 'EMITIDA', fecha: '2026-12-04T10:00:00Z', formulario: { observacion: 'Falta cartel' } }];
      if (ruta === '/subsanaciones') return [{ id: 'sub-1', texto: 'Ya se colocó el cartel', decision: null }];
      if (ruta === '/prestadores') return [{ id: 'p-1', nombre: 'Hotel Plaza', ruc: '20492817461', categoria: 'Hospedaje', distrito: 'Ayacucho', formal: false }];
      if (ruta === '/prestadores/p-1/formalidad') return { id: 'p-1', nombre: 'Hotel Plaza', ruc: '20492817461', categoria: 'Hospedaje', distrito: 'Ayacucho', formal: true };
      return {};
    });

    const exp = render(<ExpedientesSanciones json={json} descargar={jest.fn()} />);
    await waitFor(() => expect(screen.getByText('op-uuid-1')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Subsanaciones \(1\)/i }));
    fireEvent.change(screen.getByLabelText('Motivo o sustento'), { target: { value: 'Aprobado con foto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Evaluar descargo' }));
    await waitFor(() => expect(json).toHaveBeenCalledWith('/subsanaciones/sub-1/evaluar', 'POST', { decision: 'SUBSANADO', motivo: 'Aprobado con foto' }));
    exp.unmount();

    const qrAdmin = render(<CredencialesQR json={json} portal="http://pub.local" localCampos={[]} rol="ADMIN_TI" />);
    await waitFor(() => expect(screen.getAllByText('Hotel Plaza').length).toBeGreaterThanOrEqual(1));
    expect(screen.queryByRole('button', { name: /Publicar QR/i })).toBeNull();
    qrAdmin.unmount();

    render(<CredencialesQR json={json} portal="http://pub.local" localCampos={[]} rol="COORDINADOR" />);
    await waitFor(() => expect(QRCode.toDataURL).toHaveBeenCalledWith('http://pub.local/qr/p-1', expect.any(Object)));
    fireEvent.click(screen.getByRole('button', { name: /Publicar QR/i }));
    await waitFor(() => expect(json).toHaveBeenCalledWith('/prestadores/p-1/formalidad', 'POST', { formal: true }));
  });
});

describe('Vistas del Inspector, Prestador y Administración', () => {
  it('MisRutas deshabilita visitas fuera de ventana y conmuta Lista/Mapa GPS; InspeccionGuiada completa 4 pasos con SHA-256 real', async () => {
    const ahora = Date.now();
    const rutaActiva = { id: 'r1', nombre: 'Ruta Centro', version: 2, inicio: new Date(ahora - 60_000).toISOString(), fin: new Date(ahora + 3600_000).toISOString(), visitas: [{ id: 'v1', nombre: 'Hotel Sol', direccion: 'Jr. Lima 10', distrito: 'Ayacucho', latitud: -13.16, longitud: -74.22 }] };
    const rutaVencida = { ...rutaActiva, id: 'r2', nombre: 'Ruta Pasada', inicio: '2020-01-01T00:00:00Z', fin: '2020-01-02T00:00:00Z' };
    const empezar = jest.fn();

    const r = render(<MisRutas json={jest.fn(async () => [rutaActiva, rutaVencida])} empezar={empezar} />);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Iniciar inspección/i })).toHaveLength(2));
    const btns = screen.getAllByRole('button', { name: /Iniciar inspección/i }) as HTMLButtonElement[];
    expect(btns[0].disabled).toBe(false);
    expect(btns[1].disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Mapa GPS' }));
    expect(screen.getAllByRole('img', { name: /Esquema geográfico/i })).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Lista Visitas' }));
    fireEvent.click(screen.getAllByRole('button', { name: /Iniciar inspección/i })[0]);
    expect(empezar).toHaveBeenCalledWith(rutaActiva, rutaActiva.visitas[0]);
    r.unmount();

    const json = jest.fn(async (url: string) => {
      if (url.endsWith('/confirmar')) return { estado: 'RECIBIDA' };
      return { ok: true };
    });
    const cargar = jest.fn(async ({ tipo }) => ({ id: 'ev-' + tipo }));

    render(<InspeccionGuiada contexto={{ ruta: rutaActiva, visita: rutaActiva.visitas[0] }} json={json} cargar={cargar} volver={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.change(screen.getByLabelText('Motivo / descripción de la inspección'), { target: { value: 'Inspección nocturna de rutina' } });
    fireEvent.change(screen.getByLabelText('Observación de la visita'), { target: { value: 'Sin observaciones' } });
    fireEvent.click(screen.getByLabelText('Placa QR visible en el establecimiento'));
    fireEvent.click(screen.getByLabelText('Conformidad de condiciones sanitarias'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    const user = userEvent.setup();
    const foto = screen.getByLabelText('Fotografía') as HTMLInputElement;
    const firma = screen.getByLabelText('Firma manuscrita digitalizada') as HTMLInputElement;
    expect(foto.accept).toBe('image/png,image/jpeg');
    expect(firma.accept).toBe('image/png');
    const archivoFoto = new File(['foto-bytes'], 'foto.png', { type: 'image/png' });
    const archivoFirma = new File(['firma-bytes'], 'firma.png', { type: 'image/png' });
    await user.upload(foto, archivoFoto);
    await userEvent.setup({ applyAccept: false }).upload(firma, new File(['jpeg'], 'firma.jpg', { type: 'image/jpeg' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Cargar evidencias y continuar' }).closest('form')!);
    expect(await screen.findByText('La firma debe ser PNG.')).toBeTruthy();
    expect(cargar).not.toHaveBeenCalled();
    await user.upload(firma, archivoFirma);
    fireEvent.submit(screen.getByRole('button', { name: 'Cargar evidencias y continuar' }).closest('form')!);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmar inspección' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar inspección' }));
    await waitFor(() => expect(screen.getByText('Estado recibido: RECIBIDA')).toBeTruthy());
    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it('HistorialActas filtra por estado y SoportePoltur activa protocolo', async () => {
    const descargar = jest.fn();
    const h = render(
      <HistorialActas
        json={jest.fn(async () => [
          { id: '1', operacion: 'op-1', estado: 'EMITIDA', fecha: '2026-12-04T10:00:00Z', formulario: { observacion: 'Acta Emitida' } },
          { id: '2', operacion: 'op-2', estado: 'BORRADOR', fecha: '2026-12-04T11:00:00Z', formulario: { observacion: 'Acta Borrador' } },
        ])}
        descargar={descargar}
      />,
    );
    await waitFor(() => expect(screen.getByText('Acta Emitida')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Borradores \(1\)/i }));
    expect(screen.queryByText('Acta Emitida')).toBeNull();
    expect(screen.getByText('Acta Borrador')).toBeTruthy();
    h.unmount();

    render(<SoportePoltur />);
    fireEvent.click(screen.getByRole('button', { name: /Solicitar Apoyo POLTUR Inmediato/i }));
    expect(screen.getByRole('status').textContent).toContain('(066) 31-2480');
  });

  it('Expediente conserva archivos subidos si falla el envío de subsanación y permite reintentar', async () => {
    let intento = 0;
    const json = jest.fn(async (ruta: string, metodo = 'GET') => {
      if (ruta === '/prestadores/loc-1') return { id: 'loc-1', nombre: 'El Portal', ruc: '20549218201', categoria: 'Restaurante', direccion: 'Portal Unión 34', distrito: 'Ayacucho', formal: true };
      if (ruta === '/inspecciones') return [{ id: 'i1', operacion: 'op-e1', estado: 'EMITIDA', fecha: '2026-12-01T10:00:00Z', plazo: '2030-01-01T23:59:00Z', formulario: { observacion: 'Exhibir certificado' } }];
      if (ruta === '/subsanaciones' && metodo === 'GET') return [];
      if (ruta === '/subsanaciones' && metodo === 'POST') {
        intento++;
        if (intento === 1) throw new Error('Fallo temporal de red');
        return { id: 'sub-ok' };
      }
      return [];
    });
    const cargar = jest.fn(async () => ({ id: 'ev-desc-1' }));

    render(<Expediente usuario={{ prestador_id: 'loc-1' }} json={json} cargar={cargar} descargar={jest.fn()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Presentar descargo' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Presentar descargo' }));

    const user = userEvent.setup();
    fireEvent.change(screen.getByLabelText('Descargo'), { target: { value: 'Certificado exhibido' } });
    await user.upload(screen.getByLabelText('Archivos de prueba') as HTMLInputElement, new File(['pdf'], 'prueba.pdf', { type: 'application/pdf' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Enviar descargo' }).closest('form')!);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Fallo temporal de red'));
    expect(screen.getByText(/Archivos conservados \(1\).*prueba.pdf/i)).toBeTruthy();

    fireEvent.submit(screen.getByRole('button', { name: 'Enviar descargo' }).closest('form')!);
    await waitFor(() => expect(screen.getByText(/Descargo recibido/i)).toBeTruthy());
    expect(cargar).toHaveBeenCalledTimes(1);
    expect(json).toHaveBeenCalledWith('/subsanaciones', 'POST', { operacion: 'op-e1', texto: 'Certificado exhibido', pruebas: ['ev-desc-1'] });
  });

  it('Administracion filtra usuarios, exige establecimiento al rol PRESTADOR y cambia a Bitácora', async () => {
    const ir = jest.fn();
    const json = jest.fn(async (ruta: string) => {
      if (ruta === '/usuarios') return [{ id: 'u1', nombre: 'Carlos Mendoza', email: 'c@sifitur.test', rol: 'INSPECTOR', activo: true, prestador_id: null }];
      if (ruta === '/prestadores') return [{ id: 'p-1', nombre: 'Hotel Plaza' }];
      return [];
    });

    render(<Administracion json={json} vista="usuarios" ir={ir} />);
    await waitFor(() => expect(screen.getByText('Carlos Mendoza')).toBeTruthy());

    fireEvent.change(screen.getByLabelText('Buscar usuario'), { target: { value: 'inexistente' } });
    expect(screen.getByText('Sin coincidencias.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Buscar usuario'), { target: { value: '' } });

    fireEvent.click(screen.getByRole('button', { name: '+ Crear usuario' }));
    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: 'PRESTADOR' } });
    expect(screen.getByLabelText('Establecimiento')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver bitácora' }));
    expect(ir).toHaveBeenCalledWith('auditoria');
  });
});

describe('Adaptador GIS configurable (EPSG:3857, API key, zoom y fallback SVG)', () => {
  it('construye URLs XYZ con placeholders, subdominios y parámetro de clave API y proyecta Huamanga', () => {
    expect(construirUrlTile('', 'secret', 14, 1, 2)).toBeNull();
    expect(
      construirUrlTile('https://{s}.tiles.local/{z}/{x}/{y}.png?apiKey={key}', 'mi-clave 1', 15, 10, 20),
    ).toBe('https://a.tiles.local/15/10/20.png?apiKey=mi-clave%201');
    expect(
      construirUrlTile('https://tiles.local/v1/{z}/{x}/{y}.png', 'tok-99', 14, 5, 6),
    ).toBe('https://tiles.local/v1/14/5/6.png?key=tok-99');
    expect(
      construirUrlTile('https://api.maptiler.com/maps/openstreetmap/style.json?key=k1', 'k1', 15, 10, 20),
    ).toBe('https://api.maptiler.com/maps/openstreetmap/256/15/10/20.png?key=k1');

    const m = proyectarMercator(-74.2236, -13.1631, 15);
    expect(m.tx).toBeGreaterThan(9600);
    expect(m.tx).toBeLessThan(9640);
    expect(m.ty).toBeGreaterThan(17500);
    expect(m.ty).toBeLessThan(17700);

    const escena = calcularEscena([[-74.23, -13.15], [-74.22, -13.17]], 14, 340, 170);
    expect(escena.tiles.length).toBeGreaterThanOrEqual(4);
    expect(escena.proyectar([-74.225, -13.16])[0]).toBeCloseTo(170, 0);

    const centro = desproyectarPunto(280, 120, [[-74.2257, -13.1605]], 15, 560, 240);
    expect(centro.latitud).toBeCloseTo(-13.1605, 4);
    expect(centro.longitud).toBeCloseTo(-74.2257, 4);
  });

  it('permite seleccionar ubicación en MapaGis y geocodificar al registrar o editar establecimientos', async () => {
    const seleccionado = jest.fn();
    const { unmount } = render(
      <MapaGis
        gis={{ url: '', apiKey: '', atribucion: '' }}
        modo="selector"
        puntos={[[-74.2257, -13.1605]]}
        ancho={560}
        alto={240}
        ariaLabel="Selector prueba"
        onSeleccionar={seleccionado}
      />,
    );
    const svg = screen.getByRole('img', { name: 'Selector prueba' });
    fireEvent.click(svg, { clientX: 100, clientY: 100 });
    expect(seleccionado).toHaveBeenCalledWith(expect.objectContaining({ latitud: expect.any(Number), longitud: expect.any(Number) }));
    unmount();

    const campos = [
      { id: 'ruc', etiqueta: 'RUC', tipo: 'text' },
      { id: 'razon', etiqueta: 'Razón social', tipo: 'text' },
      { id: 'nombre', etiqueta: 'Nombre comercial', tipo: 'text' },
      { id: 'correo', etiqueta: 'Correo', tipo: 'email' },
      { id: 'categoria', etiqueta: 'Categoría', tipo: 'text' },
      { id: 'direccion', etiqueta: 'Dirección', tipo: 'text' },
      { id: 'distrito', etiqueta: 'Distrito', tipo: 'text' },
      { id: 'latitud', etiqueta: 'Latitud', tipo: 'number', opcional: true },
      { id: 'longitud', etiqueta: 'Longitud', tipo: 'number', opcional: true },
    ];
    const json = jest.fn(async (ruta: string, metodo = 'GET', datos?: unknown) => {
      if (ruta === '/prestadores' && metodo === 'GET') {
        return [{ id: 'p-1', nombre: 'Hotel Santa Rosa', ruc: '20494512301', categoria: 'Hospedaje', distrito: 'Ayacucho', formal: true }];
      }
      if (ruta === '/prestadores/p-1') {
        return {
          id: 'p-1', ruc: '20494512301', razon: 'Santa Rosa SAC', nombre: 'Hotel Santa Rosa', correo: 'h@sr.pe',
          categoria: 'Hospedaje', direccion: 'Jr. Lima 166', distrito: 'Ayacucho', latitud: -13.160489, longitud: -74.227042,
        };
      }
      if (ruta.startsWith('/prestadores/geocodificar?')) {
        return { latitud: -13.159962, longitud: -74.226338, etiqueta: 'Portal Constitución 18, Ayacucho' };
      }
      if (ruta === '/prestadores' && metodo === 'POST') return { id: 'p-2', ...(datos as object) };
      if (ruta === '/prestadores/p-1' && metodo === 'PATCH') return { id: 'p-1', ...(datos as object) };
      return {};
    });

    render(<CredencialesQR json={json} portal="http://pub.local" localCampos={campos} rol="COORDINADOR" />);
    await waitFor(() => expect(screen.getByText(/Jr\. Lima 166/)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Registrar establecimiento/i }));
    fireEvent.change(screen.getByLabelText('RUC'), { target: { value: '20534821904' } });
    fireEvent.change(screen.getByLabelText('Razón social'), { target: { value: 'Sukre EIRL' } });
    fireEvent.change(screen.getByLabelText('Nombre comercial'), { target: { value: 'Restaurante Sukre' } });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'c@sukre.pe' } });
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'Restaurante' } });
    fireEvent.change(screen.getByLabelText('Dirección'), { target: { value: 'Portal Constitución 18' } });
    fireEvent.click(screen.getByRole('button', { name: /Ubicar dirección en el mapa/i }));

    await waitFor(() => expect((screen.getByLabelText('Latitud') as HTMLInputElement).value).toBe('-13.159962'));
    expect((screen.getByLabelText('Longitud') as HTMLInputElement).value).toBe('-74.226338');

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar establecimiento' }).closest('form')!);
    await waitFor(() => expect(json).toHaveBeenCalledWith('/prestadores', 'POST', expect.objectContaining({
      direccion: 'Portal Constitución 18',
      latitud: -13.159962,
      longitud: -74.226338,
    })));
  });

  it('renderiza tiles GIS reales en MisRutas con zoom/atribución y degrada a SVG si falla la carga', async () => {
    const ahora = Date.now();
    const rutaActiva = {
      id: 'r1',
      nombre: 'Ruta GIS',
      version: 1,
      inicio: new Date(ahora - 60_000).toISOString(),
      fin: new Date(ahora + 3600_000).toISOString(),
      visitas: [
        { id: 'v1', nombre: 'Hotel Plaza', direccion: 'Jr. 28 de Julio', distrito: 'Ayacucho', latitud: -13.1605, longitud: -74.2256 },
        { id: 'v2', nombre: 'Hostal Wari', direccion: 'Jr. Lima', distrito: 'Ayacucho', latitud: -13.162, longitud: -74.223 },
      ],
    };
    const gis = {
      url: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key={key}',
      apiKey: 'clave-gis-test',
      atribucion: '© MapTiler © OpenStreetMap',
    };

    const { container } = render(<MisRutas json={jest.fn(async () => [rutaActiva])} empezar={jest.fn()} gis={gis} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mapa GPS' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Mapa GPS' }));

    const visor = screen.getByTestId('mapa-gis');
    expect(visor.textContent).toContain('© MapTiler © OpenStreetMap');
    const imgs = container.querySelectorAll('.gis-capa-tiles img');
    expect(imgs.length).toBeGreaterThan(0);
    expect((imgs[0] as HTMLImageElement).src).toContain('key=clave-gis-test');

    fireEvent.click(screen.getByRole('button', { name: 'Acercar mapa' }));
    expect(visor.textContent).toMatch(/Zoom 1[6-8]/);

    const imgActiva = container.querySelector('.gis-capa-tiles img');
    expect(imgActiva).toBeTruthy();
    fireEvent.error(imgActiva!);
    expect(screen.queryByTestId('mapa-gis')).toBeNull();
    expect(screen.getByText(/Cartografía externa no disponible; mostrando esquema SVG local/)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Esquema geográfico de las coordenadas asignadas' })).toBeTruthy();
  });

  it('ajusta rutas y perímetros de sector a las calles reales de OpenStreetMap vía OSRM y muestra vías/distancia', async () => {
    const fetchMock = jest.fn(async () =>
      jsonResp({
        code: 'Ok',
        routes: [
          {
            distance: 1350,
            duration: 240,
            geometry: {
              coordinates: [
                [-74.227, -13.1605],
                [-74.2263, -13.16],
                [-74.2267, -13.162],
                [-74.227, -13.1605],
              ],
            },
            legs: [
              {
                steps: [
                  { name: 'Jirón Lima' },
                  { name: 'Jirón Lima' },
                  { name: 'Jirón 28 de Julio' },
                  { name: 'Portal Constitución' },
                ],
              },
            ],
          },
        ],
      }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const gis = {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      apiKey: '',
      atribucion: '© OpenStreetMap contributors',
      routingUrl: 'https://router.project-osrm.org/route/v1/driving',
    };

    const { rerender } = render(
      <MapaGis
        gis={gis}
        modo="ruta"
        puntos={[[-74.227, -13.1605], [-74.2267, -13.162]]}
        etiquetas={['#1 Hotel Santa Rosa', '#2 Wari Tours']}
        ariaLabel="Ruta vial"
      />,
    );

    await waitFor(() => expect(screen.getByText(/Recorrido vial OSM/)).toBeTruthy());
    expect(screen.getByText(/1\.35 km/)).toBeTruthy();
    expect(screen.getByText(/Jirón Lima → Jirón 28 de Julio → Portal Constitución/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('steps=true'), expect.anything());
    expect(screen.getAllByTestId('pin-ubicacion')).toHaveLength(2);
    expect(screen.getByRole('list', { name: 'Puntos de llegada' }).textContent).toContain('Hotel Santa Rosa');
    expect(screen.getByRole('list', { name: 'Puntos de llegada' }).textContent).toContain('Wari Tours');

    rerender(
      <MapaGis
        gis={gis}
        modo="poligono"
        puntos={[[-74.23, -13.15], [-74.22, -13.15], [-74.22, -13.17]]}
        marcadores={[
          { punto: [-74.227, -13.1605], etiqueta: '#1 Hotel Santa Rosa' },
          { punto: [-74.2267, -13.162], etiqueta: '#2 Wari Tours' },
        ]}
        ariaLabel="Perímetro vial"
      />,
    );

    await waitFor(() => expect(screen.getByText(/Perímetro vial OSM/)).toBeTruthy());
    expect(screen.getByText(/OSM · Perímetro vial/)).toBeTruthy();
    expect(screen.getAllByTestId('pin-ubicacion')).toHaveLength(2);

    rerender(
      <MapaGis
        gis={gis}
        modo="selector"
        puntos={[[-74.227, -13.1605]]}
        etiquetas={['Ubicación elegida']}
        ariaLabel="Selector GIS"
      />,
    );
    expect(screen.getAllByTestId('pin-ubicacion')).toHaveLength(1);
  });
});
