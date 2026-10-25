import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

@Injectable()
export class CatalogValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'body') return value;

    const dto = metadata.metatype as typeof metadata.metatype & { schema?: z.ZodType };

    if (!dto?.schema) throw new Error('Corpo de catálogo sem DTO.');

    const result = dto.schema.safeParse(value);

    if (!result.success) {
      throw new BadRequestException('Dados inválidos. Confira os campos do catálogo.');
    }

    return result.data;
  }
}
