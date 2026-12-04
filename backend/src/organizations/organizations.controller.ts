import {
  Body,
  Controller,
  Get,
  Header,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

import { OrganizationsService } from './organizations.service.js';

import type {
  OrganizationPrincipal,
  BrandingPrincipal,
} from './organizations.service.js';

interface OrganizationRequest {
  user: OrganizationPrincipal;
}

interface BrandingRequest {
  user: BrandingPrincipal;
}

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  // ========================================
  // CONSULTAR ORGANIZACION ACTUAL
  // ========================================

  @Get('current')
  @Header('Cache-Control', 'no-store')
  current(@Req() req: OrganizationRequest) {
    return this.organizations.current(req.user);
  }

  // ========================================
  // ACTUALIZAR IDENTIDAD EMPRESARIAL
  // ========================================

  @Patch('current/branding')
  @Header('Cache-Control', 'no-store')
  updateBranding(@Req() req: BrandingRequest, @Body() body: unknown) {
    return this.organizations.updateBranding(req.user, body);
  }
}
