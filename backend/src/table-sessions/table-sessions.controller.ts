import {
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

import { RolesGuard } from '../auth/roles.guard.js';

import { Roles } from '../auth/roles.decorator.js';

import { TableSessionsService } from './table-sessions.service.js';

import type { QrStaff } from './table-sessions.service.js';

interface StaffRequest {
  user: QrStaff;
}

@Controller('qr/tables')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.WAITER)
export class TableSessionsController {
  constructor(private readonly sessions: TableSessionsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: StaffRequest) {
    return this.sessions.listTables(req.user);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  table(
    @Param('id', ParseIntPipe)
    id: number,

    @Req()
    req: StaffRequest,
  ) {
    return this.sessions.getTable(id, req.user);
  }

  @Post(':id/generate')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  generate(
    @Param('id', ParseIntPipe)
    id: number,

    @Req()
    req: StaffRequest,
  ) {
    return this.sessions.generateQr(id, req.user);
  }

  @Post(':id/regenerate')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  regenerate(
    @Param('id', ParseIntPipe)
    id: number,

    @Req()
    req: StaffRequest,
  ) {
    return this.sessions.regenerateQr(id, req.user);
  }

  @Post(':id/session')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  openSession(
    @Param('id', ParseIntPipe)
    id: number,

    @Req()
    req: StaffRequest,
  ) {
    return this.sessions.openSession(id, req.user);
  }

  @Post(':id/session/close')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  closeSession(
    @Param('id', ParseIntPipe)
    id: number,

    @Req()
    req: StaffRequest,
  ) {
    return this.sessions.closeSession(id, req.user);
  }
}
