import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { CurrentManagerId, ManagerGuard } from '../auth/auth.controller';
import { ClientsService } from './clients.service';
import {
  ClientListQueryDto,
  CreateClientDto,
  CreatePaymentDto,
  UpdateClientDto,
} from './dto/client.dto';
import { ClientValidationPipe } from './http/client-validation.pipe';
import {
  ClientDetailApi,
  ClientListApi,
  ClientsApi,
  CreateClientApi,
  CreatePaymentApi,
  DeletePaymentApi,
  UpdateClientApi,
} from './http/clients.openapi';

@ClientsApi()
@Controller('management/clients')
@UseGuards(ManagerGuard)
@UsePipes(ClientValidationPipe)
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ClientListApi()
  list(@Query() query: ClientListQueryDto) {
    return this.clients.list(query);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @CreateClientApi()
  create(@Body() body: CreateClientDto) {
    return this.clients.create(body);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ClientDetailApi()
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.clients.detail(id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  @UpdateClientApi()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: UpdateClientDto) {
    return this.clients.update(id, body);
  }

  @Post(':id/payments')
  @Header('Cache-Control', 'no-store')
  @CreatePaymentApi()
  createPayment(
    @CurrentManagerId() managerId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CreatePaymentDto,
  ) {
    return this.clients.createPayment(id, managerId, body);
  }

  @Delete(':id/payments/:paymentId')
  @Header('Cache-Control', 'no-store')
  @DeletePaymentApi()
  deletePayment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
  ) {
    return this.clients.deletePayment(id, paymentId);
  }
}
