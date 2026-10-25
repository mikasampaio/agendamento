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
import { ManagerGuard } from '../auth/auth.controller';
import { CatalogService } from './catalog.service';
import { EstablishmentDto, ProfessionalDto, ServiceDto } from './dto/catalog.dto';
import {
  CreateProfessionalApi,
  CreateServiceApi,
  ManagementCatalogApi,
  ManagementEstablishmentApi,
  ManagementProfessionalsApi,
  ManagementServicesApi,
  PublicCatalogApi,
  PublicEstablishmentApi,
  PublicSelectionApi,
  PublicServiceApi,
  PublicServiceProfessionalsApi,
  PublicServicesApi,
  UpdateEstablishmentApi,
  UpdateProfessionalApi,
  UpdateServiceApi,
} from './http/catalog.openapi';
import { CatalogValidationPipe } from './http/catalog-validation.pipe';

@PublicCatalogApi()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('establishment')
  @PublicEstablishmentApi()
  establishment() {
    return this.catalog.establishment();
  }

  @Get('services')
  @PublicServicesApi()
  services() {
    return this.catalog.services();
  }

  @Get('services/:id')
  @PublicServiceApi()
  service(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.service(id);
  }

  @Get('services/:id/professionals')
  @PublicServiceProfessionalsApi()
  professionals(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.professionals(id);
  }

  @Get('services/:id/professionals/:professionalId')
  @PublicSelectionApi()
  selection(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
  ) {
    return this.catalog.selection(id, professionalId);
  }
}

@ManagementCatalogApi()
@Controller('management/catalog')
@UseGuards(ManagerGuard)
@UsePipes(CatalogValidationPipe)
export class CatalogManagementController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('establishment')
  @ManagementEstablishmentApi()
  establishment() {
    return this.catalog.establishment();
  }

  @Patch('establishment')
  @UpdateEstablishmentApi()
  updateEstablishment(@Body() data: EstablishmentDto) {
    return this.catalog.updateEstablishment(data);
  }

  @Get('services')
  @ManagementServicesApi()
  services() {
    return this.catalog.managedServices();
  }

  @Post('services')
  @CreateServiceApi()
  createService(@Body() data: ServiceDto) {
    return this.catalog.createService(data);
  }

  @Patch('services/:id')
  @UpdateServiceApi()
  updateService(@Param('id', new ParseUUIDPipe()) id: string, @Body() data: ServiceDto) {
    return this.catalog.updateService(id, data);
  }

  @Get('professionals')
  @ManagementProfessionalsApi()
  professionals() {
    return this.catalog.managedProfessionals();
  }

  @Post('professionals')
  @CreateProfessionalApi()
  createProfessional(@Body() data: ProfessionalDto) {
    return this.catalog.saveProfessional(data);
  }

  @Patch('professionals/:id')
  @UpdateProfessionalApi()
  updateProfessional(@Param('id', new ParseUUIDPipe()) id: string, @Body() data: ProfessionalDto) {
    return this.catalog.saveProfessional(data, id);
  }
}
