
import type { Prisma } from '@prisma/client';

// ========================================
// SELECCION PUBLICA DE IDENTIDAD EMPRESARIAL
// KODELIA BRANDING
// ========================================

export const PUBLIC_BRANDING_SELECT = {
  id: true,
  slug: true,
  name: true,
  logoUrl: true,
  primaryColor: true,
  sloganEs: true,
  sloganEn: true,
  fallbackIcon: true,
} satisfies Prisma.OrganizationSelect;

// ========================================
// TIPO DE IDENTIDAD PUBLICA
// ========================================

export type PublicBranding =
  Prisma.OrganizationGetPayload<{
    select: typeof PUBLIC_BRANDING_SELECT;
  }>;
