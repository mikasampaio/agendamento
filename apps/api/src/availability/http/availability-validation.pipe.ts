import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

@Injectable()
export class AvailabilityValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (!['body', 'query'].includes(metadata.type)) return value;

    const dto = metadata.metatype as typeof metadata.metatype & { schema?: z.ZodType };

    if (!dto?.schema) throw new Error('Entrada de disponibilidade sem DTO.');

    const result = dto.schema.safeParse(value);

    if (!result.success)
      throw new BadRequestException('Dados inválidos. Confira datas e intervalos.');

    return result.data;
  }
}
