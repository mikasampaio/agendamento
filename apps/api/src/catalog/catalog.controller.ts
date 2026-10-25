import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { ManagerGuard } from '../auth/auth.controller';
import { AUTH_SCHEMES } from '../auth/http/session-cookies';
import { CatalogService } from './catalog.service';
import { EstablishmentDto, ProfessionalDto, ServiceDto } from './dto/catalog.dto';
import {
  CatalogBody,
  CatalogResponse,
  establishmentResponse,
  professionalResponse,
  publicProfessionalResponse,
  publicServiceResponse,
  selectionResponse,
  serviceResponse,
} from './http/catalog.openapi';
import { CatalogValidationPipe } from './http/catalog-validation.pipe';

@ApiTags('Catálogo público')
@ApiNotFoundResponse({ description: 'Registro indisponível.' })
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('establishment')
  @CatalogResponse(establishmentResponse)
  establishment() {
    return this.catalog.establishment();
  }

  @Get('services')
  @CatalogResponse(z.array(publicServiceResponse))
  services() {
    return this.catalog.services();
  }

  @Get('services/:id')
  @CatalogResponse(publicServiceResponse)
  service(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.service(id);
  }

  @Get('services/:id/professionals')
  @CatalogResponse(z.array(publicProfessionalResponse))
  professionals(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.professionals(id);
  }

  @Get('services/:id/professionals/:professionalId')
  @CatalogResponse(selectionResponse)
  selection(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
  ) {
    return this.catalog.selection(id, professionalId);
  }
}

@ApiTags('Gestão do catálogo')
@ApiCookieAuth(AUTH_SCHEMES.access)
@ApiBearerAuth(AUTH_SCHEMES.mobile)
@ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
@ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor ou origem não permitida.' })
@ApiBadRequestResponse({ description: 'Dados inválidos.' })
@ApiNotFoundResponse({ description: 'Registro não encontrado.' })
@Controller('management/catalog')
@UseGuards(ManagerGuard)
@UsePipes(CatalogValidationPipe)
export class CatalogManagementController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('establishment')
  @CatalogResponse(establishmentResponse)
  establishment() {
    return this.catalog.establishment();
  }

  @Patch('establishment')
  @CatalogBody(EstablishmentDto)
  @CatalogResponse(establishmentResponse)
  updateEstablishment(@Body() data: EstablishmentDto) {
    return this.catalog.updateEstablishment(data);
  }

  @Get('services')
  @CatalogResponse(z.array(serviceResponse))
  services() {
    return this.catalog.managedServices();
  }

  @Post('services')
  @CatalogBody(ServiceDto)
  @CatalogResponse(serviceResponse, true)
  createService(@Body() data: ServiceDto) {
    return this.catalog.createService(data);
  }

  @Patch('services/:id')
  @CatalogBody(ServiceDto)
  @CatalogResponse(serviceResponse)
  updateService(@Param('id', new ParseUUIDPipe()) id: string, @Body() data: ServiceDto) {
    return this.catalog.updateService(id, data);
  }

  @Get('professionals')
  @CatalogResponse(z.array(professionalResponse))
  professionals() {
    return this.catalog.managedProfessionals();
  }

  @Post('professionals')
  @CatalogBody(ProfessionalDto)
  @CatalogResponse(professionalResponse, true)
  createProfessional(@Body() data: ProfessionalDto) {
    return this.catalog.saveProfessional(data);
  }

  @Patch('professionals/:id')
  @CatalogBody(ProfessionalDto)
  @CatalogResponse(professionalResponse)
  updateProfessional(@Param('id', new ParseUUIDPipe()) id: string, @Body() data: ProfessionalDto) {
    return this.catalog.saveProfessional(data, id);
  }
}
