import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateProductDto } from './dto/create-product.dto.js';

import { UpdateProductDto } from './dto/update-product.dto.js';

import { TenantContext } from '../tenancy/tenant-context.js';

const WITH_CATEGORY = {
  category: {
    select: {
      id: true,
      nameEs: true,
      nameEn: true,
    },
  },
};

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  list() {
    const organizationId = this.tenant.getOrganizationId();

    return this.prisma.product.findMany({
      where: {
        organizationId,
      },

      orderBy: [{ categoryId: 'asc' }, { id: 'asc' }],

      include: WITH_CATEGORY,
    });
  }

  categories() {
    const organizationId = this.tenant.getOrganizationId();

    return this.prisma.category.findMany({
      where: {
        organizationId,
      },

      orderBy: {
        sortOrder: 'asc',
      },

      select: {
        id: true,
        nameEs: true,
        nameEn: true,
        sortOrder: true,
      },
    });
  }

  private async ensureCategory(id: number, organizationId: number) {
    const category = await this.prisma.category.findFirst({
      where: {
        id,
        organizationId,
      },

      select: {
        id: true,
      },
    });

    if (!category) {
      throw new NotFoundException('Categoría no encontrada');
    }
  }

  private async ensureProduct(id: number, organizationId: number) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        organizationId,
      },

      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }
  }

  async create(dto: CreateProductDto) {
    const organizationId = this.tenant.getOrganizationId();

    await this.ensureCategory(dto.categoryId, organizationId);

    return this.prisma.product.create({
      data: {
        organizationId,

        nameEs: dto.nameEs,
        nameEn: dto.nameEn,

        descriptionEs: dto.descriptionEs,
        descriptionEn: dto.descriptionEn,

        price: dto.price,

        categoryId: dto.categoryId,

        imageUrl: dto.imageUrl?.trim() || null,

        ...(dto.available !== undefined && {
          available: dto.available,
        }),
      },

      include: WITH_CATEGORY,
    });
  }

  async update(id: number, dto: UpdateProductDto) {
    const organizationId = this.tenant.getOrganizationId();

    await this.ensureProduct(id, organizationId);

    if (dto.categoryId !== undefined) {
      await this.ensureCategory(dto.categoryId, organizationId);
    }

    return this.prisma.product.update({
      where: {
        id,
        organizationId,
      },

      data: {
        ...(dto.nameEs !== undefined && {
          nameEs: dto.nameEs,
        }),

        ...(dto.nameEn !== undefined && {
          nameEn: dto.nameEn,
        }),

        ...(dto.descriptionEs !== undefined && {
          descriptionEs: dto.descriptionEs,
        }),

        ...(dto.descriptionEn !== undefined && {
          descriptionEn: dto.descriptionEn,
        }),

        ...(dto.price !== undefined && {
          price: dto.price,
        }),

        ...(dto.categoryId !== undefined && {
          categoryId: dto.categoryId,
        }),

        ...(dto.available !== undefined && {
          available: dto.available,
        }),

        ...(dto.imageUrl !== undefined && {
          imageUrl: dto.imageUrl?.trim() || null,
        }),
      },

      include: WITH_CATEGORY,
    });
  }


  async remove(id: number) {
    const organizationId = this.tenant.getOrganizationId();

    await this.ensureProduct(id, organizationId);

    // Verificar si el producto tiene
    // ventas o pedidos registrados.

    const sold = await this.prisma.orderItem.count({
      where: {
        productId: id,
      },
    });

    if (sold > 0) {
      throw new ConflictException(
        'Este producto tiene ventas registradas. Ocúltalo en lugar de eliminarlo.',
      );
    }

    return this.prisma.product.delete({
      where: {
        id,
        organizationId,
      },
    });
  }
}
