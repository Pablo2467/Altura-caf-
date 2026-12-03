import { Controller, Get, Header, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

import { OrganizationsService } from './organizations.service.js';

import type { OrganizationPrincipal } from './organizations.service.js';

interface OrganizationRequest {
  user: OrganizationPrincipal;
}

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get('current')
  @Header('Cache-Control', 'no-store')
  current(@Req() req: OrganizationRequest) {
    return this.organizations.current(req.user);
  }
}
