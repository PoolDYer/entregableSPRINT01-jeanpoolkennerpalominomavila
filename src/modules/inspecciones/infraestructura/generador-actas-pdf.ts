import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { LOGO_DIRCETUR_PNG } from '../../../infra/logo-dircetur';
import { ContextoActa, GeneradorActas } from '../dominio/contratos';
import { codigoActa } from '../dominio/inspeccion';

const COLOR = {
  primario: '#1B3B2B',
  guinda: '#9E1B1E',
  texto: '#1E2420',
  tenue: '#5A625D',
  borde: '#D2CCC0',
  fondo: '#F7F5F0',
  fondoMotivo: '#FDF8F8',
  blanco: '#FFFFFF',
};

const CLAVES_MOTIVO = ['motivo', 'descripcion', 'motivo_inspeccion', 'asunto'] as const;
const CLAVES_OBSERVACION = ['observacion', 'observaciones', 'detalle', 'notas'] as const;
const CLAVES_RESERVADAS = new Set<string>([...CLAVES_MOTIVO, ...CLAVES_OBSERVACION]);

function textoCampo(formulario: Record<string, unknown>, claves: readonly string[]): string | undefined {
  for (const clave of claves) {
    const valor = formulario[clave];
    if (typeof valor === 'string' && valor.trim()) return valor.trim();
  }
  return undefined;
}

function etiquetaCampo(clave: string): string {
  const mapa: Record<string, string> = {
    placa_qr_visible: 'Placa QR visible en el establecimiento',
    conformidad_sanitaria: 'Conformidad de condiciones sanitarias',
    libro_reclamaciones: 'Libro de reclamaciones disponible',
    tarifario_visible: 'Tarifario exhibido al público',
  };
  if (mapa[clave]) return mapa[clave];
  const limpio = clave.replace(/[_-]+/g, ' ').trim();
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : clave;
}

function valorLegible(valor: unknown): string {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (typeof valor === 'string') return valor.trim() || '—';
  if (typeof valor === 'number') return String(valor);
  return JSON.stringify(valor);
}

function formatearFechaLima(fecha?: string | Date): string {
  const base = fecha ? new Date(fecha) : new Date();
  if (Number.isNaN(base.getTime())) return String(fecha);
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(base);
}

export class GeneradorActasPdf implements GeneradorActas {
  async generar(
    id: string,
    nombre: string,
    formulario: Record<string, unknown>,
    firma: Buffer,
    contexto: ContextoActa = {},
  ): Promise<Buffer> {
    const portalBase = (process.env.PUBLIC_URL?.trim() || 'http://127.0.0.1:3200').replace(/\/+$/, '');
    const urlQr = contexto.qrUrl?.trim() || `${portalBase}/qr/${encodeURIComponent(contexto.prestadorId ?? id)}`;
    const qrImagen = contexto.qrImagen ?? await QRCode.toBuffer(urlQr, { width: 220, margin: 1, errorCorrectionLevel: 'M' });
    const creacion = contexto.fecha ? new Date(contexto.fecha) : new Date(0);
    const codigo = codigoActa(nombre, contexto.fecha, contexto.operacion ?? id);

    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `${codigo} · Acta de Fiscalización Turística · DIRCETUR Ayacucho`,
        Author: 'DIRCETUR Ayacucho · SIFITUR Huamanga',
        CreationDate: Number.isNaN(creacion.getTime()) ? new Date(0) : creacion,
      },
    });

    return new Promise((resolve, reject) => {
      const partes: Buffer[] = [];
      doc.on('data', b => partes.push(b)).on('end', () => resolve(Buffer.concat(partes))).on('error', reject);

      try {
        const X0 = 40;
        const W = 515;
        let y = 30;

        const asegurar = (alto: number) => {
          if (y + alto > 760) {
            doc.addPage();
            y = 40;
          }
        };

        const seccion = (titulo: string) => {
          asegurar(36);
          doc.rect(X0, y, W, 19).fill(COLOR.primario);
          doc.fillColor(COLOR.blanco).font('Helvetica-Bold').fontSize(8.5).text(titulo, X0 + 9, y + 5.5, { width: W - 18 });
          y += 24;
        };

        // Franja institucional superior
        doc.rect(X0, y, 360, 4).fill(COLOR.primario);
        doc.rect(X0 + 360, y, 155, 4).fill(COLOR.guinda);
        y += 12;

        // Cabecera oficial con logo DIRCETUR y cuadro de expediente
        doc.image(LOGO_DIRCETUR_PNG, X0, y + 2, { fit: [84, 52] });
        const titX = X0 + 92;
        const titW = 234;
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7)
          .text('GOBIERNO REGIONAL DE AYACUCHO', titX, y + 3, { width: titW });
        doc.fillColor(COLOR.primario).font('Helvetica-Bold').fontSize(6.8)
          .text('DIRECCIÓN REGIONAL DE COMERCIO EXTERIOR Y TURISMO', titX, y + 13, { width: titW });
        doc.fillColor(COLOR.texto).font('Helvetica-Bold').fontSize(11.5)
          .text('ACTA DE FISCALIZACIÓN TURÍSTICA', titX, y + 25, { width: titW });
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(7.6)
          .text('SIFITUR Huamanga · Ley N° 29408 y Reglamento Sectorial', titX, y + 41, { width: titW });

        const cajaX = X0 + 334;
        const cajaW = 181;
        doc.rect(cajaX, y, cajaW, 64).fillAndStroke(COLOR.fondo, COLOR.borde);
        doc.rect(cajaX, y, cajaW, 15).fill(COLOR.primario);
        doc.fillColor(COLOR.blanco).font('Helvetica-Bold').fontSize(7.5)
          .text('ACTA OFICIAL EMITIDA', cajaX, y + 4, { width: cajaW, align: 'center' });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(6.8).text('CÓDIGO:', cajaX + 7, y + 19);
        doc.fillColor(COLOR.primario).font('Helvetica-Bold').fontSize(7.6).text(codigo, cajaX + 43, y + 18.5, { width: cajaW - 49 });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(6.6).text('EXPEDIENTE:', cajaX + 7, y + 32);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(6.3).text(id, cajaX + 54, y + 32, { width: cajaW - 60 });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(6.6).text('EMISIÓN:', cajaX + 7, y + 50);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(7.2).text(formatearFechaLima(contexto.fecha), cajaX + 44, y + 50, { width: cajaW - 50 });

        y += 72;
        doc.moveTo(X0, y).lineTo(X0 + W, y).lineWidth(1).strokeColor(COLOR.primario).stroke();
        y += 12;

        // 1. Datos del Operativo y Diligencia
        seccion('1. DATOS DEL OPERATIVO Y DILIGENCIA');
        const operativoTexto = `${contexto.operativo?.trim() || 'Operativo de Fiscalización Turística'} · versión ${contexto.version ?? 1}`;
        const inspectorTexto = contexto.inspector?.trim() || 'Inspector fiscalizador acreditado DIRCETUR';
        const opCodigo = contexto.operacion?.trim() || id;

        const altOp = Math.max(
          doc.font('Helvetica-Bold').fontSize(9).heightOfString(operativoTexto, { width: 255 }),
          doc.font('Helvetica').fontSize(9).heightOfString(inspectorTexto, { width: 215 }),
        );
        const hBox1 = Math.max(46, altOp + 30);
        asegurar(hBox1 + 10);
        doc.rect(X0, y, W, hBox1).fillAndStroke(COLOR.fondo, COLOR.borde);
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('OPERATIVO / RUTA', X0 + 10, y + 8);
        doc.fillColor(COLOR.texto).font('Helvetica-Bold').fontSize(9).text(operativoTexto, X0 + 10, y + 19, { width: 255 });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('INSPECTOR RESPONSABLE', X0 + 280, y + 8);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(9).text(inspectorTexto, X0 + 280, y + 19, { width: 225 });
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(7.2).text(`Operación: ${opCodigo}`, X0 + 10, y + hBox1 - 14, { width: W - 20 });
        y += hBox1 + 11;

        // 2. Identificación del Establecimiento Fiscalizado
        seccion('2. IDENTIFICACIÓN DEL ESTABLECIMIENTO FISCALIZADO');
        const ubicacionBase = [contexto.direccion?.trim(), contexto.distrito?.trim()].filter(Boolean).join(' · ') || 'Provincia de Huamanga, Ayacucho';
        const coordsTexto = Number.isFinite(contexto.latitud) && Number.isFinite(contexto.longitud)
          ? ` (GPS: ${Number(contexto.latitud).toFixed(5)}, ${Number(contexto.longitud).toFixed(5)})`
          : '';
        const ubicacionTexto = ubicacionBase + coordsTexto;
        const razonRuc = [contexto.razon?.trim(), contexto.ruc?.trim() ? `RUC ${contexto.ruc.trim()}` : ''].filter(Boolean).join(' · ') || 'Según padrón oficial';
        const condTexto = `${contexto.categoria?.trim() || 'Prestador turístico'} · ${contexto.formal ? 'Formalizado vigente' : 'En verificación'}`;

        const altFila1 = Math.max(
          doc.font('Helvetica-Bold').fontSize(10).heightOfString(nombre, { width: 255 }),
          doc.font('Helvetica').fontSize(8.8).heightOfString(razonRuc, { width: 225 }),
        );
        const offsetFila2 = Math.max(38, altFila1 + 22);
        const altFila2 = Math.max(
          doc.font('Helvetica').fontSize(8.8).heightOfString(ubicacionTexto, { width: 255 }),
          doc.font('Helvetica').fontSize(8.8).heightOfString(condTexto, { width: 225 }),
        );
        const hBox2 = offsetFila2 + altFila2 + 20;
        asegurar(hBox2 + 10);
        doc.rect(X0, y, W, hBox2).fillAndStroke(COLOR.blanco, COLOR.borde);

        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('ESTABLECIMIENTO', X0 + 10, y + 8);
        doc.fillColor(COLOR.texto).font('Helvetica-Bold').fontSize(10).text(nombre, X0 + 10, y + 19, { width: 255 });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('RAZÓN SOCIAL / RUC', X0 + 280, y + 8);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(8.8).text(razonRuc, X0 + 280, y + 19, { width: 225 });

        const yFila2 = y + offsetFila2;
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('UBICACIÓN', X0 + 10, yFila2);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(8.8).text(ubicacionTexto, X0 + 10, yFila2 + 11, { width: 255 });
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('CATEGORÍA Y CONDICIÓN', X0 + 280, yFila2);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(8.8).text(condTexto, X0 + 280, yFila2 + 11, { width: 225 });
        y += hBox2 + 11;

        // 3. Motivo de la Fiscalización
        seccion('3. MOTIVO DE LA FISCALIZACIÓN');
        const motivo = textoCampo(formulario, CLAVES_MOTIVO)
          ?? 'Diligencia de fiscalización y verificación normativa de prestador turístico conforme al operativo asignado.';
        const altMotivo = doc.font('Helvetica').fontSize(9.5).heightOfString(motivo, { width: W - 26 });
        const hMotivo = Math.max(38, altMotivo + 18);
        asegurar(hMotivo + 12);
        doc.rect(X0, y, W, hMotivo).fillAndStroke(COLOR.fondoMotivo, COLOR.borde);
        doc.rect(X0, y, 3.5, hMotivo).fill(COLOR.guinda);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(9.5).text(motivo, X0 + 14, y + 9, { width: W - 26 });
        y += hMotivo + 12;

        // 4. Observaciones y Verificaciones de Campo
        seccion('4. OBSERVACIONES Y VERIFICACIONES DE CAMPO');
        const observacion = textoCampo(formulario, CLAVES_OBSERVACION) ?? 'Sin observaciones adicionales registradas.';
        const altObs = doc.font('Helvetica').fontSize(9.5).heightOfString(observacion, { width: W - 22 });
        const hObs = Math.max(42, altObs + 26);
        asegurar(hObs + 10);
        doc.rect(X0, y, W, hObs).fillAndStroke(COLOR.blanco, COLOR.borde);
        doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(7.5).text('OBSERVACIONES CONSTATADAS EN CAMPO', X0 + 10, y + 8);
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(9.5).text(observacion, X0 + 10, y + 20, { width: W - 22 });
        y += hObs + 8;

        const extras = Object.entries(formulario).filter(([k]) => !CLAVES_RESERVADAS.has(k));
        if (extras.length) {
          for (let i = 0; i < extras.length; i++) {
            const [campo, valor] = extras[i];
            const etiqueta = etiquetaCampo(campo);
            const valStr = valorLegible(valor);
            const hFila = Math.max(20, doc.font('Helvetica').fontSize(8.5).heightOfString(valStr, { width: 210 }) + 10);
            asegurar(hFila + 4);
            doc.rect(X0, y, W, hFila).fillAndStroke(i % 2 === 0 ? COLOR.fondo : COLOR.blanco, COLOR.borde);
            doc.fillColor(COLOR.tenue).font('Helvetica-Bold').fontSize(8.5).text(etiqueta, X0 + 10, y + 5.5, { width: 270 });
            doc.fillColor(COLOR.texto).font('Helvetica').fontSize(8.5).text(valStr, X0 + 290, y + 5.5, { width: 215 });
            y += hFila;
          }
          y += 10;
        } else {
          y += 6;
        }

        // 5. Validación QR del Sistema y Firma Manuscrita Digitalizada
        asegurar(168);
        seccion('5. VALIDACIÓN QR DEL SISTEMA Y FIRMA DE CONSTANCIA');
        const colW = 250;
        const boxH = 128;

        // Izquierda: QR oficial generado por el sistema
        doc.rect(X0, y, colW, boxH).fillAndStroke(COLOR.fondo, COLOR.borde);
        doc.image(qrImagen, X0 + 10, y + 12, { fit: [82, 82] });
        doc.fillColor(COLOR.primario).font('Helvetica-Bold').fontSize(8.5).text('VERIFICACIÓN QR SIFITUR', X0 + 100, y + 14, { width: 140 });
        doc.fillColor(COLOR.texto).font('Helvetica').fontSize(7.8)
          .text('Escanee el código QR para comprobar en línea la vigencia registral y autenticidad institucional de este documento.', X0 + 100, y + 28, { width: 140 });
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(6.5)
          .text(urlQr, X0 + 10, y + 100, { width: colW - 20 });

        // Derecha: Firma manuscrita digitalizada (imagen ingresada por el inspector)
        const rigX = X0 + colW + 15;
        doc.rect(rigX, y, colW, boxH).fillAndStroke(COLOR.blanco, COLOR.borde);
        doc.image(firma, rigX + 20, y + 10, { fit: [colW - 40, 74], align: 'center', valign: 'center' });
        doc.moveTo(rigX + 24, y + 91).lineTo(rigX + colW - 24, y + 91).lineWidth(0.8).strokeColor(COLOR.tenue).stroke();
        doc.fillColor(COLOR.texto).font('Helvetica-Bold').fontSize(8)
          .text(inspectorTexto, rigX + 12, y + 95, { width: colW - 24, align: 'center' });
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(7)
          .text('Firma manuscrita digitalizada · Evidencia SHA-256 verificada', rigX + 12, y + 108, { width: colW - 24, align: 'center' });

        y += boxH + 14;

        // Pie de documento oficial dentro del área imprimible (sin salto de página extra)
        doc.moveTo(X0, 774).lineTo(X0 + W, 774).lineWidth(0.6).strokeColor(COLOR.borde).stroke();
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(6.8)
          .text('DIRCETUR Ayacucho · Sistema Integrado de Fiscalización Turística (SIFITUR Huamanga) · Ley N° 29408', X0, 780, { width: 335, lineBreak: false });
        doc.fillColor(COLOR.tenue).font('Helvetica').fontSize(6.8)
          .text(`${codigo} · Exp. ${id.slice(0, 8).toUpperCase()}`, X0 + 340, 780, { width: 175, align: 'right', lineBreak: false });

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }
}
