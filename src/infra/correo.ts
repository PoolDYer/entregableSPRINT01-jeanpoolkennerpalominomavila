import { Injectable, Module } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class Correo {
  private readonly transporte = nodemailer.createTransport({ host: process.env.SMTP_HOST ?? '127.0.0.1', port: Number(process.env.SMTP_PORT ?? 51025) });

  enviar(destino: string, asunto: string, texto: string, archivo?: Buffer, identificador?: string) {
    return this.transporte.sendMail({ from: 'SIFITUR <avisos@sifitur.local>', to: destino, subject: asunto, text: texto,
      ...(identificador && { messageId: '<' + identificador + '@sifitur.local>' }),
      ...(archivo && { attachments: [{ filename: 'acta.pdf', content: archivo }] }),
    });
  }
}

@Module({ providers: [Correo], exports: [Correo] })
export class CorreoModule {}
