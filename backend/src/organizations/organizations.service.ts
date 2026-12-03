import { ForbiddenException, Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

export interface OrganizationPrincipal {
  id: number;
  organizationId: number;
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  // ========================================
  // INFORMACION DE LA EMPRESA ACTUAL
  // ========================================

  async current(principal: OrganizationPrincipal) {
    const organization = await this.prisma.organization.findFirst({
      where: {
        id: principal.organizationId,
        active: true,

        users: {
          some: {
            id: principal.id,
            active: true,
            archivedAt: null,
          },
        },
      },

      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        primaryColor: true,
      },
    });

    if (!organization) {
      throw new ForbiddenException('No tienes acceso a esta empresa');
    }

    return organization;
  }
}
