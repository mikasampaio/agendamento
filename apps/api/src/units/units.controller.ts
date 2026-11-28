import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { CurrentManagerId, ManagerGuard } from '../auth/auth.controller';
import { UnitDto, UnitStatusDto } from '../catalog/dto/catalog.dto';
import { CatalogValidationPipe } from '../catalog/http/catalog-validation.pipe';
import {
  AssignManagerApi,
  CreateUnitApi,
  ListManagedUnitsApi,
  ManagementUnitsApi,
  ManagerAccountsApi,
  UnassignManagerApi,
  UnitManagersApi,
  UnitStatusApi,
} from './http/units.openapi';
import { UnitsService } from './units.service';

@ManagementUnitsApi()
@Controller('management/units')
@UseGuards(ManagerGuard)
@UsePipes(CatalogValidationPipe)
export class UnitsController {
  constructor(private readonly units: UnitsService) {}

  @Get()
  @ListManagedUnitsApi()
  list(@CurrentManagerId() managerId: string) {
    return this.units.list(managerId);
  }

  @Post()
  @CreateUnitApi()
  create(@CurrentManagerId() ownerId: string, @Body() data: UnitDto) {
    return this.units.create(ownerId, data);
  }

  @Patch(':id/active')
  @UnitStatusApi()
  setActive(
    @CurrentManagerId() ownerId: string,
    @Param('id', ParseIntPipe) unitId: number,
    @Body() data: UnitStatusDto,
  ) {
    return this.units.setActive(ownerId, unitId, data.active);
  }

  @Get(':id/managers')
  @UnitManagersApi()
  managers(@CurrentManagerId() ownerId: string, @Param('id', ParseIntPipe) unitId: number) {
    return this.units.managers(ownerId, unitId);
  }

  @Put(':id/managers/:userId')
  @HttpCode(204)
  @AssignManagerApi()
  assign(
    @CurrentManagerId() ownerId: string,
    @Param('id', ParseIntPipe) unitId: number,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    return this.units.assign(ownerId, unitId, userId);
  }

  @Delete(':id/managers/:userId')
  @HttpCode(204)
  @UnassignManagerApi()
  unassign(
    @CurrentManagerId() ownerId: string,
    @Param('id', ParseIntPipe) unitId: number,
    @Param('userId', new ParseUUIDPipe()) userId: string,
  ) {
    return this.units.unassign(ownerId, unitId, userId);
  }
}

@ManagementUnitsApi()
@Controller('management/managers')
@UseGuards(ManagerGuard)
export class ManagerAccountsController {
  constructor(private readonly units: UnitsService) {}

  @Get()
  @ManagerAccountsApi()
  list(@CurrentManagerId() ownerId: string) {
    return this.units.managerAccounts(ownerId);
  }
}
