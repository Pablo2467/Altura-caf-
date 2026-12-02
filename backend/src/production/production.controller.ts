import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

import { RolesGuard } from '../auth/roles.guard.js';

import { Roles } from '../auth/roles.decorator.js';

import type { StaffUser } from '../orders/orders.service.js';

import { ProductionService } from './production.service.js';

import {
  AssignMemberDto,
  AssignProductDto,
  CreateStationDto,
} from './dto/production.dto.js';

interface StaffRequest {
  user: StaffUser;
}

@Controller('production')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.BARISTA)
export class ProductionController {
  constructor(private readonly production: ProductionService) {}

  @Get('config')
  @Roles(Role.ADMIN)
  @Header('Cache-Control', 'no-store')
  configuration(@Req() req: StaffRequest) {
    return this.production.configuration(req.user);
  }

  @Post('enable')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  enable(@Req() req: StaffRequest) {
    return this.production.enable(req.user);
  }

  @Post('stations')
  @Roles(Role.ADMIN)
  createStation(@Body() dto: CreateStationDto, @Req() req: StaffRequest) {
    return this.production.createStation(dto, req.user);
  }

  @Patch('routes')
  @Roles(Role.ADMIN)
  assignProduct(@Body() dto: AssignProductDto, @Req() req: StaffRequest) {
    return this.production.assignProduct(dto, req.user);
  }

  @Patch('members')
  @Roles(Role.ADMIN)
  assignMember(@Body() dto: AssignMemberDto, @Req() req: StaffRequest) {
    return this.production.assignMember(dto, req.user);
  }

  @Get('board')
  @Header('Cache-Control', 'no-store')
  board(@Req() req: StaffRequest) {
    return this.production.board(req.user);
  }

  @Patch('items/:id/start')
  start(@Param('id', ParseIntPipe) id: number, @Req() req: StaffRequest) {
    return this.production.moveItem(id, 'start', req.user);
  }

  @Patch('items/:id/ready')
  ready(@Param('id', ParseIntPipe) id: number, @Req() req: StaffRequest) {
    return this.production.moveItem(id, 'ready', req.user);
  }
}
