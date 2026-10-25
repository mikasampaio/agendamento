import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  PipeTransform,
} from '@nestjs/common';

export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest().headers['idempotency-key'],
);

@Injectable()
export class IdempotencyKeyPipe implements PipeTransform {
  transform(value: unknown) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9._:-]{8,100}$/.test(value))
      throw new BadRequestException('Idempotency-Key deve ter entre 8 e 100 caracteres seguros.');

    return value;
  }
}
