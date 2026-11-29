import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { CurrentManagerId, ManagerGuard } from '../auth/auth.controller';
import { UnitIdQuery } from '../units/unit-query';
import { CatalogService } from './catalog.service';
import {
  CategoryDto,
  EstablishmentDto,
  ProfessionalDto,
  PromotionDto,
  ServiceDto,
  TimezoneDto,
  TransferProfessionalDto,
} from './dto/catalog.dto';
import {
  CreateCategoryApi,
  CreateProfessionalApi,
  CreatePromotionApi,
  CreateServiceApi,
  DeletePromotionApi,
  ManagementCatalogApi,
  ManagementCategoriesApi,
  ManagementEstablishmentApi,
  ManagementProfessionalsApi,
  ManagementServicesApi,
  PublicCatalogApi,
  PublicCategoriesApi,
  PublicEstablishmentApi,
  PublicProfessionalApi,
  PublicProfessionalsApi,
  PublicSelectionApi,
  PublicServiceApi,
  PublicServiceProfessionalsApi,
  PublicServicesApi,
  PublicUnitsApi,
  TransferProfessionalApi,
  UpdateCategoryApi,
  UpdateEstablishmentApi,
  UpdateProfessionalApi,
  UpdateServiceApi,
  UpdateTimezoneApi,
} from './http/catalog.openapi';
import { CatalogValidationPipe } from './http/catalog-validation.pipe';

@PublicCatalogApi()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('units')
  @PublicUnitsApi()
  units() {
    return this.catalog.publicUnits();
  }

  @Get('establishment')
  @PublicEstablishmentApi()
  establishment(@UnitIdQuery() unitId: number) {
    return this.catalog.publicEstablishment(unitId);
  }

  @Get('categories')
  @PublicCategoriesApi()
  categories(@UnitIdQuery() unitId: number) {
    return this.catalog.publicCategories(unitId);
  }

  @Get('services')
  @PublicServicesApi()
  services(
    @UnitIdQuery() unitId: number,
    @Query('categoryId', new ParseUUIDPipe({ optional: true })) categoryId?: string,
  ) {
    return this.catalog.services(unitId, categoryId);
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

  @Get('professionals')
  @PublicProfessionalsApi()
  allProfessionals(@UnitIdQuery() unitId: number) {
    return this.catalog.publicProfessionals(unitId);
  }

  @Get('professionals/:id')
  @PublicProfessionalApi()
  professional(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.catalog.publicProfessional(id);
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
  establishment(@CurrentManagerId() managerId: string, @UnitIdQuery() unitId: number) {
    return this.catalog.establishment(managerId, unitId);
  }

  @Patch('establishment')
  @UpdateEstablishmentApi()
  updateEstablishment(
    @CurrentManagerId() managerId: string,
    @Body() data: EstablishmentDto,
    @UnitIdQuery() unitId: number,
  ) {
    return this.catalog.updateEstablishment(managerId, unitId, data);
  }

  @Patch('establishment/timezone')
  @UpdateTimezoneApi()
  updateTimezone(
    @CurrentManagerId() managerId: string,
    @Body() data: TimezoneDto,
    @UnitIdQuery() unitId: number,
  ) {
    return this.catalog.updateTimezone(managerId, unitId, data);
  }

  @Get('categories')
  @ManagementCategoriesApi()
  categories() {
    return this.catalog.managedCategories();
  }

  @Post('categories')
  @CreateCategoryApi()
  createCategory(@CurrentManagerId() managerId: string, @Body() data: CategoryDto) {
    return this.catalog.createCategory(managerId, data);
  }

  @Patch('categories/:id')
  @UpdateCategoryApi()
  updateCategory(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: CategoryDto,
  ) {
    return this.catalog.updateCategory(managerId, id, data);
  }

  @Get('services')
  @ManagementServicesApi()
  services(@CurrentManagerId() managerId: string, @UnitIdQuery() unitId: number) {
    return this.catalog.managedServices(managerId, unitId);
  }

  @Post('services')
  @CreateServiceApi()
  createService(
    @CurrentManagerId() managerId: string,
    @Body() data: ServiceDto,
    @UnitIdQuery() unitId: number,
  ) {
    return this.catalog.createService(managerId, unitId, data);
  }

  @Patch('services/:id')
  @UpdateServiceApi()
  updateService(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: ServiceDto,
  ) {
    return this.catalog.updateService(managerId, id, data);
  }

  @Post('services/:id/promotions')
  @CreatePromotionApi()
  createPromotion(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: PromotionDto,
  ) {
    return this.catalog.createPromotion(managerId, id, data);
  }

  @Delete('services/:id/promotions/:promotionId')
  @HttpCode(204)
  @DeletePromotionApi()
  deletePromotion(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('promotionId', new ParseUUIDPipe()) promotionId: string,
  ) {
    return this.catalog.deletePromotion(managerId, id, promotionId);
  }

  @Get('professionals')
  @ManagementProfessionalsApi()
  professionals(@CurrentManagerId() managerId: string, @UnitIdQuery() unitId: number) {
    return this.catalog.managedProfessionals(managerId, unitId);
  }

  @Post('professionals')
  @CreateProfessionalApi()
  createProfessional(
    @CurrentManagerId() managerId: string,
    @Body() data: ProfessionalDto,
    @UnitIdQuery() unitId: number,
  ) {
    return this.catalog.saveProfessional(managerId, data, { unitId });
  }

  @Patch('professionals/:id')
  @UpdateProfessionalApi()
  updateProfessional(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: ProfessionalDto,
  ) {
    return this.catalog.saveProfessional(managerId, data, { id });
  }

  @Patch('professionals/:id/unit')
  @TransferProfessionalApi()
  transferProfessional(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: TransferProfessionalDto,
  ) {
    return this.catalog.transferProfessional(managerId, id, data.unitId);
  }
}
