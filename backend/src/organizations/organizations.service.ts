import { ForbiddenException, Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { parseBranding } from './branding.helpers.js';

export interface OrganizationPrincipal {
  id: number;
  organizationId: number;
}

export interface BrandingPrincipal extends OrganizationPrincipal {
  role: string;
  canManageAllBranches: boolean;
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}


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
        sloganEs: true,
        sloganEn: true,
        fallbackIcon: true,
      },
    });

    if (!organization) {
      throw new ForbiddenException('No tienes acceso a esta empresa');
    }

    return organization;
  }



  async updateBranding(principal: BrandingPrincipal, body: unknown) {

    if (principal.role !== 'ADMIN' || principal.canManageAllBranches !== true) {
      throw new ForbiddenException(
        'Only the organization administrator can edit branding',
      );
    }


    const data = parseBranding(body);

    const result = await this.prisma.organization.updateMany({
      where: {
        id: principal.organizationId,
        active: true,

        users: {
          some: {
            id: principal.id,
            role: 'ADMIN',
            active: true,
            archivedAt: null,
            canManageAllBranches: true,
          },
        },
      },

      data,
    });

    if (result.count !== 1) {
      throw new ForbiddenException('You cannot modify this organization');
    }

    return this.current(principal);
  }
}
