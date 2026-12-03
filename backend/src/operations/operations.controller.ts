import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';

import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

import { RolesGuard } from '../auth/roles.guard.js';

import { Roles } from '../auth/roles.decorator.js';

import type { StaffUser } from '../orders/orders.service.js';

import { OperationsService } from './operations.service.js';

import { parseBranchId, parseDays } from './operations.helpers.js';

interface StaffRequest {
  user: StaffUser;
}

@Controller('operations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Get('branches')
  @Header('Cache-Control', 'no-store')
  branches(@Req() req: StaffRequest) {
    return this.operations.branches(req.user);
  }

  @Get('pulse')
  @Header('Cache-Control', 'no-store')
  pulse(
    @Req() req: StaffRequest,
    @Query('branchId') branchId?: string,
    @Query('days') days?: string,
  ) {
    return this.operations.pulse(
      req.user,
      parseBranchId(branchId),
      parseDays(days),
    );
  }

  @Get('flow')
  @Header('Cache-Control', 'no-store')
  flow(@Req() req: StaffRequest, @Query('branchId') branchId?: string) {
    return this.operations.flow(req.user, parseBranchId(branchId));
  }
}
