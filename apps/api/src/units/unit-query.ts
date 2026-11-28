import { BadRequestException, ParseIntPipe, Query } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';

/** `?unitId=` obrigatório nas rotas de dados de uma unidade (acesso validado em UnitAccess). */
export const UnitIdQuery = () =>
  Query(
    'unitId',
    new ParseIntPipe({
      exceptionFactory: () => new BadRequestException('Informe a unidade (unitId).'),
    }),
  );

/** Documentação do `?unitId=` (somente OpenAPI; a validação fica em UnitIdQuery/DTOs). */
export const ApiUnitQuery = () =>
  ApiQuery({ name: 'unitId', required: true, type: Number, description: 'Unidade.' });
