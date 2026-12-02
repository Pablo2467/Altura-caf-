import {
  Body,
  Controller,
  Delete,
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

import { UsersService } from './users.service.js';
import type { StaffAdmin } from './users.service.js';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

interface StaffRequest {
  user: StaffAdmin;
}

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class UsersController {
  constructor(private users: UsersService) {}

  // ========================================
  // LISTAR SEDES
  // ========================================

  @Get('branches')
  branches(@Req() req: StaffRequest) {
    return this.users.listBranches(req.user);
  }

  // ========================================
  // LISTAR PERSONAL
  // ========================================

  @Get()
  list(@Req() req: StaffRequest) {
    return this.users.list(req.user);
  }

  // ========================================
  // CREAR EMPLEADO
  // ========================================

  @Post()
  create(@Body() dto: CreateUserDto, @Req() req: StaffRequest) {
    return this.users.create(dto, req.user);
  }

  // ========================================
  // EDITAR EMPLEADO
  // ========================================

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @Req() req: StaffRequest,
  ) {
    return this.users.update(id, dto, req.user);
  }

  // ========================================
  // RESTABLECER CONTRASENA
  // ========================================

  @Patch(':id/password')
  resetPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
    @Req() req: StaffRequest,
  ) {
    return this.users.resetPassword(id, dto, req.user);
  }

  // ========================================
  // ARCHIVAR EMPLEADO
  // ========================================

  @Patch(':id/archive')
  archive(@Param('id', ParseIntPipe) id: number, @Req() req: StaffRequest) {
    return this.users.archive(id, req.user);
  }

  // ========================================
  // RESTAURAR EMPLEADO
  // ========================================

  @Patch(':id/restore')
  restore(@Param('id', ParseIntPipe) id: number, @Req() req: StaffRequest) {
    return this.users.restore(id, req.user);
  }

  // ========================================
  // ELIMINAR DEFINITIVAMENTE
  // ========================================

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: StaffRequest) {
    return this.users.remove(id, req.user);
  }
}
