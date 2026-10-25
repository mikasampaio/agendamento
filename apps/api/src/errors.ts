import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class SafeErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (error instanceof HttpException) {
      if (error.getStatus() === 429) {
        // Named Nest throttlers suffix their headers; also expose the standard HTTP retry hint.
        const waits = ['ip', 'email']
          .map((name) => Number(response.getHeader(`Retry-After-${name}`)))
          .filter((value) => Number.isFinite(value) && value > 0);
        if (waits.length) response.setHeader('Retry-After', Math.max(...waits));
      }
      const body = error.getResponse();
      response.status(error.getStatus()).json(typeof body === 'string' ? { message: body } : body);
      return;
    }

    // Avoid printing Prisma arguments, submitted bodies, passwords or URL tokens.
    console.error('Falha interna da API.');
    response.status(500).json({ message: 'Erro interno. Tente novamente mais tarde.' });
  }
}
