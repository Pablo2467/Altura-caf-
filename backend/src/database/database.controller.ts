import {
  Controller,
  DefaultValuePipe,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';

import { DatabaseService } from './database.service.js';

interface DatabaseRequest {
  user: {
    id: number;
    role: Role;
    canManageAllBranches?: boolean;
  };
}

@Controller('admin/database')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class DatabaseController {
  constructor(private database: DatabaseService) {}

  private assertGlobalAdmin(req: DatabaseRequest): void {
    if (
      req.user.role !== Role.ADMIN ||
      req.user.canManageAllBranches !== true
    ) {
      throw new ForbiddenException(
        'Solo el administrador global puede consultar la base de datos',
      );
    }
  }

  @Get()
  overview(@Req() req: DatabaseRequest) {
    this.assertGlobalAdmin(req);

    return this.database.overview();
  }

  @Get(':table')
  table(
    @Param('table')
    table: string,

    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page: number,

    @Req()
    req: DatabaseRequest,
  ) {
    this.assertGlobalAdmin(req);

    return this.database.table(table, page);
  }
}
