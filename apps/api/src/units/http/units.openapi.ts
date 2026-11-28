import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { AUTH_SCHEMES } from '../../auth/http/session-cookies';
import { UnitDto, UnitStatusDto } from '../../catalog/dto/catalog.dto';
import { CatalogBody, CatalogResponse } from '../../catalog/http/catalog.openapi';

const unitResponse = z.object({
  id: z.number().int(),
  name: z.string(),
  address: z.string().describe('Endereço formatado pela API.'),
  phone: z.string(),
  timezone: z.string(),
  active: z.boolean(),
});
const managerResponse = z.object({ id: z.uuid(), name: z.string(), email: z.email() });

export function ManagementUnitsApi() {
  return applyDecorators(
    ApiTags('Unidades da rede'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({
      description: 'Escrita exclusiva do dono da rede (OWNER) ou origem não permitida.',
    }),
    ApiBadRequestResponse({ description: 'Dados inválidos.' }),
    ApiNotFoundResponse({ description: 'Unidade ou conta não encontrada.' }),
  );
}

export function ListManagedUnitsApi() {
  return applyDecorators(
    CatalogResponse(
      z
        .array(unitResponse)
        .describe('Unidades acessíveis: todas para OWNER, atribuídas para MANAGER.'),
    ),
  );
}

export function CreateUnitApi() {
  return applyDecorators(CatalogBody(UnitDto), CatalogResponse(unitResponse, true));
}

export function UnitStatusApi() {
  return applyDecorators(CatalogBody(UnitStatusDto), CatalogResponse(unitResponse));
}

export function UnitManagersApi() {
  return applyDecorators(CatalogResponse(z.array(managerResponse)));
}

export function AssignManagerApi() {
  return applyDecorators(
    ApiNoContentResponse({ description: 'Gestor atribuído (idempotente).' }),
    ApiBadRequestResponse({ description: 'Somente contas MANAGER podem ser atribuídas.' }),
  );
}

export function UnassignManagerApi() {
  return applyDecorators(ApiNoContentResponse({ description: 'Atribuição removida.' }));
}

export function ManagerAccountsApi() {
  return applyDecorators(
    CatalogResponse(z.array(managerResponse).describe('Contas MANAGER (somente OWNER).')),
  );
}
