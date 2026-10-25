import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

@Injectable()
export class AppointmentValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (!['body', 'query'].includes(metadata.type)) return value;

    const dto = metadata.metatype as typeof metadata.metatype & { schema?: z.ZodType };

    if (!dto?.schema) throw new Error('Entrada de agendamento sem DTO.');

    const result = dto.schema.safeParse(value);

    if (!result.success)
      throw new BadRequestException('Dados inválidos. Confira o agendamento enviado.');

    return result.data;
  }
}
