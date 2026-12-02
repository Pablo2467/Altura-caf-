import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';

import { TableSessionsService } from './table-sessions.service.js';

import { CustomerRequestDto } from './dto/customer-request.dto.js';

@Controller('public/table')
export class CustomerController {
  constructor(private readonly sessions: TableSessionsService) {}

  @Get(':qrToken')
  @Header('Cache-Control', 'no-store')
  table(
    @Param('qrToken')
    qrToken: string,
  ) {
    return this.sessions.getPublicTable(qrToken);
  }

  @Get(':qrToken/order')
  @Header('Cache-Control', 'no-store')
  order(
    @Param('qrToken')
    qrToken: string,

    @Headers('authorization')
    authorization?: string,
  ) {
    return this.sessions.getCustomerOrder(qrToken, authorization);
  }

  @Post(':qrToken/request')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  request(
    @Param('qrToken')
    qrToken: string,

    @Headers('authorization')
    authorization: string | undefined,

    @Body()
    dto: CustomerRequestDto,
  ) {
    return this.sessions.requestService(qrToken, authorization, dto.type);
  }
}
