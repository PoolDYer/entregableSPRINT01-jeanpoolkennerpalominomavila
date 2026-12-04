/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';

const redirectMock = jest.fn((url: string) => {
  throw new Error('NEXT_REDIRECT:' + url);
});

jest.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}));

jest.mock('next/server', () => ({
  NextResponse: {
    redirect: (url: URL) => ({ status: 307, location: url.toString() }),
  },
}));

import { Busqueda, TarjetaPrestador, consultar } from '../publico/app/directorio.js';
import Layout from '../publico/app/layout.js';
import Inicio from '../publico/app/page.js';
import Directorio from '../publico/app/directorio/page.js';
import Verificar from '../publico/app/qr/[id]/page.js';
import { GET as verificarGet } from '../publico/app/verificar/route.js';

describe('Portal Público (publico/) — SSR, filtros, QR y privacidad', () => {
  const originalFetch = global.fetch;

  beforeAll(() => {
    if (!AbortSignal.timeout) {
      Object.defineProperty(AbortSignal, 'timeout', {
        value: () => new AbortController().signal,
        configurable: true,
      });
    }
  });

  beforeEach(() => {
    redirectMock.mockClear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('consultar() maneja respuestas exitosas y caídas de red devolviendo 503', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [{ id: '1', nombre: 'Hotel' }] } as Response)
      .mockRejectedValueOnce(new Error('ECONNREFUSED'));

    await expect(consultar('/directorio')).resolves.toEqual({ estado: 200, datos: [{ id: '1', nombre: 'Hotel' }] });
    await expect(consultar('/directorio')).resolves.toEqual({ estado: 503, datos: null });
  });

  it('TarjetaPrestador y Busqueda funcionan sin JS y omiten campos restringidos (RUC/correo)', () => {
    const fichaConCamposExtra = {
      id: 'loc-99',
      nombre: 'Hostal Plaza',
      categoria: 'Hospedaje',
      direccion: 'Jr. Lima 140',
      distrito: 'Ayacucho',
      fecha_actualizacion: '2026-12-04T12:00:00Z',
      ruc: '20492817461',
      correo: 'privado@hostal.pe',
    };
    const { container } = render(
      <>
        <Busqueda q="Plaza" categoria="Hospedaje" distrito="Ayacucho" />
        <TarjetaPrestador ficha={fichaConCamposExtra} />
      </>,
    );

    const form = container.querySelector('form');
    expect(form?.getAttribute('action')).toBe('/directorio');
    expect((screen.getByLabelText(/Buscar prestador/i) as HTMLInputElement).value).toBe('Plaza');
    expect((screen.getByLabelText(/Tipo de servicio/i) as HTMLSelectElement).value).toBe('Hospedaje');
    expect(screen.getByRole('link', { name: /Ver ficha pública/i }).getAttribute('href')).toBe('/qr/loc-99');
    expect(container.textContent).not.toContain('20492817461');
    expect(container.textContent).not.toContain('privado@hostal.pe');
  });

  it('Layout incluye enlace de salto accesible, navegación institucional y pie de página', () => {
    const el = Layout({ children: <div>Contenido</div> });
    const { container } = render(el.props.children.props.children);
    expect(screen.getByRole('link', { name: 'Ir al contenido' }).getAttribute('href')).toBe('#contenido');
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeTruthy();
    expect(container.textContent).toContain('Garantía DIRCETUR');
    expect(container.textContent).toContain('Ley N° 29408 y Ley N° 29733');
  });

  it('Inicio redirige a /directorio cuando recibe filtros y renderiza padrón cuando está vacío', async () => {
    await expect(Inicio({ searchParams: Promise.resolve({ q: 'Wari', distrito: 'Ayacucho' }) })).rejects.toThrow(
      'NEXT_REDIRECT:/directorio?q=Wari&distrito=Ayacucho',
    );

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        { id: '1', nombre: 'Hotel Real', categoria: 'Hospedaje', direccion: 'Portal 10', distrito: 'Ayacucho', fecha_actualizacion: '2026-12-04T00:00:00Z' },
      ],
    } as Response);

    const jsx = await Inicio({ searchParams: Promise.resolve({}) });
    render(jsx);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Consulta prestadores turísticos en Huamanga');
    expect(screen.getByText('Hotel Real')).toBeTruthy();
    expect(screen.getByLabelText('Código del establecimiento').closest('form')?.getAttribute('action')).toBe('/verificar');
  });

  it('Directorio muestra chips de filtro, estado vacío con POLTUR y alerta ante 503', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] } as Response)
      .mockRejectedValueOnce(new Error('timeout'));

    const vacio = await Directorio({ searchParams: Promise.resolve({ q: 'Clandestino', distrito: 'Carmen Alto' }) });
    render(vacio);
    expect(screen.getByText('Búsqueda: Clandestino')).toBeTruthy();
    expect(screen.getByText('Distrito: Carmen Alto')).toBeTruthy();
    expect(screen.getByText('No se encontraron coincidencias')).toBeTruthy();
    expect(screen.getByText(/POLTUR/i)).toBeTruthy();

    const caido = await Directorio({ searchParams: Promise.resolve({}) });
    render(caido);
    expect(screen.getByRole('alert').textContent).toContain('temporalmente indisponible');
  });

  it('Verificar QR distingue ficha vigente (200), código inválido (404) y caída del servicio (503)', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: 'qr-1',
          nombre: 'Hotel Huamanga Real',
          categoria: 'Hospedaje',
          direccion: 'Jr. 28 de Julio 142',
          distrito: 'Ayacucho',
          fecha_actualizacion: '2026-12-04T10:00:00Z',
        }),
      } as Response)
      .mockResolvedValueOnce({ ok: false, status: 404 } as Response)
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response);

    const valido = await Verificar({ params: Promise.resolve({ id: 'qr-1' }) });
    const { unmount } = render(valido);
    expect(screen.getByText('Formalidad vigente')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hotel Huamanga Real');
    expect(screen.getByText(/Ley N° 29733/i)).toBeTruthy();
    unmount();

    const invalido = await Verificar({ params: Promise.resolve({ id: 'bad' }) });
    const r2 = render(invalido);
    expect(screen.getByText('Este código no acredita formalidad vigente.')).toBeTruthy();
    r2.unmount();

    const fallo = await Verificar({ params: Promise.resolve({ id: 'qr-1' }) });
    render(fallo);
    expect(screen.getByRole('alert').textContent).toContain('No se pudo verificar en este momento');
  });

  it('GET /verificar redirige al endpoint /qr/:id codificando el código', () => {
    const req = { nextUrl: new URL('http://localhost:3200/verificar?codigo=abc+1'), url: 'http://localhost:3200/verificar?codigo=abc+1' };
    const res = verificarGet(req) as unknown as { status: number; location: string };
    expect(res.status).toBe(307);
    expect(res.location).toBe('http://localhost:3200/qr/abc%201');
  });
});
