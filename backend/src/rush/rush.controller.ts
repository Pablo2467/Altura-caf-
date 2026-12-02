import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';

import type { StaffUser } from '../orders/orders.service.js';

import { RequestTaskDto } from './dto/request-task.dto.js';
import { RushService } from './rush.service.js';

type AuthRequest = {
  user: StaffUser;
};

@Controller('rush')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.WAITER, Role.ADMIN)
export class RushController {
  constructor(
    private readonly rush: RushService,
  ) {}

  @Get('tasks')
  list(@Req() req: AuthRequest) {
    return this.rush.list(req.user);
  }

  @Post('tables/:id/request')
  request(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequestTaskDto,
    @Req() req: AuthRequest,
  ) {
    return this.rush.request(id, dto, req.user);
  }

  @Patch('tasks/:id/claim')
  claim(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    return this.rush.claim(id, req.user);
  }

  @Patch('tasks/:id/release')
  release(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    return this.rush.release(id, req.user);
  }

  @Patch('tasks/:id/complete')
  complete(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    return this.rush.complete(id, req.user);
  }
}