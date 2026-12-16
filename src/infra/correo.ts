import { Injectable, Module } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class Correo {
  async enviar(destino: string, asunto: string, texto: string, archivo?: Buffer, identificador?: string, nombreArchivo = 'acta.pdf') {
    if (process.env.SIFITUR_DEMO_SINK === 'true') {
      console.log('Correo simulado en modo demo; no se envió a un proveedor externo');
      return { messageId: identificador ?? 'demo-sink' };
    }
    const remitente = process.env.EMAIL_FROM?.trim() || 'SIFITUR <avisos@sifitur.local>';
    const resendKey = process.env.RESEND_API_KEY?.trim();

    if (resendKey) {
      const endpoint = (process.env.RESEND_API_URL?.trim() || 'https://api.resend.com/emails');
      const cuerpo = {
        from: remitente,
        to: [destino],
        subject: asunto,
        text: texto,
        ...(identificador && { headers: { 'X-Entity-Ref-ID': identificador } }),
        ...(archivo && { attachments: [{ filename: nombreArchivo, content: archivo.toString('base64') }] }),
      };
      const respuesta = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(8000),
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.text().catch(() => '');
        throw new Error(`Resend HTTP ${respuesta.status}${detalle ? ': ' + detalle.slice(0, 180) : ''}`);
      }
      const dato = (await respuesta.json().catch(() => ({}))) as { id?: string };
      return { messageId: dato.id ?? identificador ?? 'resend-ok' };
    }

    const port = Number(process.env.SMTP_PORT ?? 51025);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? '127.0.0.1',
      port,
      secure,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });

    return transporte.sendMail({
      from: remitente,
      to: destino,
      subject: asunto,
      text: texto,
      ...(identificador && { messageId: '<' + identificador + '@sifitur.local>' }),
      ...(archivo && { attachments: [{ filename: nombreArchivo, content: archivo }] }),
    });
  }
}

@Module({ providers: [Correo], exports: [Correo] })
export class CorreoModule {}
