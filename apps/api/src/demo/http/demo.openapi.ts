import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

export function DemoStatusApi() {
  return applyDecorators(
    ApiTags('Demonstração'),
    ApiOperation({
      summary: 'Indica se a instalação é uma demonstração somente leitura',
      description:
        'Público. Em DEMO_MODE, escritas retornam 403 DEMO_READ_ONLY, exceto login, refresh e logout. Autorização das consultas continua obrigatória.',
    }),
    ApiOkResponse({
      schema: {
        type: 'object',
        required: ['readOnly'],
        properties: { readOnly: { type: 'boolean' } },
      },
    }),
  );
}
