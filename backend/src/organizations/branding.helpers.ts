import { BadRequestException } from '@nestjs/common';

// ========================================
// ICONOS EMPRESARIALES PERMITIDOS
// ========================================

export const BRAND_ICONS = [
  'store',
  'coffee',
  'restaurant',
  'burger',
  'pizza',
  'bakery',
  'icecream',
  'bar',
] as const;

export type BrandIcon = (typeof BRAND_ICONS)[number];

export interface BrandingInput {
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  sloganEs: string | null;
  sloganEn: string | null;
  fallbackIcon?: BrandIcon;
}

function requiredText(
  value: unknown,
  field: string,
  min: number,
  max: number,
): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string`);
  }

  const text = value.trim();

  if (text.length < min || text.length > max) {
    throw new BadRequestException(
      `${field} must contain ${min}-${max} characters`,
    );
  }

  return text;
}

function optionalText(
  value: unknown,
  field: string,
  max: number,
): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string or null`);
  }

  const text = value.trim();

  if (!text) {
    return null;
  }

  if (text.length > max) {
    throw new BadRequestException(`${field} exceeds ${max} characters`);
  }

  return text;
}

export function normalizeColor(value: unknown): string {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new BadRequestException('Invalid hexadecimal color');
  }

  return value.toLowerCase();
}

export function normalizeLogo(value: unknown): string | null {
  const text = optionalText(value, 'logoUrl', 2048);

  if (text === null) {
    return null;
  }

  let url: URL;

  try {
    url = new URL(text);
  } catch {
    throw new BadRequestException('Invalid logo URL');
  }

  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new BadRequestException('The logo must use a valid HTTPS URL');
  }

  if (url.href.length > 2048) {
    throw new BadRequestException('Logo URL is too long');
  }

  return url.href;
}


export function normalizeFallbackIcon(value: unknown): BrandIcon {
  if (
    typeof value !== 'string' ||
    !BRAND_ICONS.some((icon) => icon === value)
  ) {
    throw new BadRequestException('Invalid business icon');
  }

  return value as BrandIcon;
}


export function parseBranding(body: unknown): BrandingInput {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid branding configuration');
  }

  const data = body as Record<string, unknown>;


  const allowed = new Set([
    'name',
    'logoUrl',
    'primaryColor',
    'sloganEs',
    'sloganEn',
    'fallbackIcon',
  ]);


  for (const key of Object.keys(data)) {
    if (!allowed.has(key)) {
      throw new BadRequestException(`Unknown branding field: ${key}`);
    }
  }


  return {
    name: requiredText(data.name, 'name', 2, 80),

    primaryColor: normalizeColor(data.primaryColor),

    logoUrl: normalizeLogo(data.logoUrl),

    sloganEs: optionalText(data.sloganEs, 'sloganEs', 160),

    sloganEn: optionalText(data.sloganEn, 'sloganEn', 160),

    ...(data.fallbackIcon !== undefined && {
      fallbackIcon: normalizeFallbackIcon(data.fallbackIcon),
    }),
  };
}
