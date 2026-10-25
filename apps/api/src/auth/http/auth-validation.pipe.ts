import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new BadRequestException(
      'Dados inválidos. Confira os campos; senha nova deve ter de 12 a 128 caracteres.',
    );
  return result.data;
}

@Injectable()
export class AuthValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;
    const dto = metadata.metatype as typeof metadata.metatype & { schema?: z.ZodType };
    if (!dto?.schema)
      throw new Error('Todo corpo de autenticação deve declarar um DTO com schema.');
    return parse(dto.schema, value);
  }
}
