import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { Configuration } from '../config/configuration';

@Injectable()
export class Mail {
  private readonly config: Configuration['mail'];
  private readonly transport: ReturnType<typeof nodemailer.createTransport>;

  constructor(configService: ConfigService<Configuration, true>) {
    this.config = configService.getOrThrow('mail', { infer: true });

    this.transport = nodemailer.createTransport({
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      auth: this.config.user ? { user: this.config.user, pass: this.config.password } : undefined,
      requireTLS: this.config.requireTls,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
  }

  async reset(email: string, resetToken: string) {
    const url = new URL(this.config.passwordResetUrl);

    // Fragment avoids sending the token in HTTP request URLs and access logs.
    url.hash = `token=${resetToken}`;

    try {
      await this.transport.sendMail({
        from: this.config.from,
        to: email,
        subject: 'Redefinir senha — Barbearia',
        text: `Use este link em até 15 minutos. Ele funciona uma única vez.
${url}
Código para o app: ${resetToken}
Se não solicitou, ignore esta mensagem.`,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Não foi possível processar a recuperação agora. Tente novamente mais tarde.',
      );
    }
  }
}
