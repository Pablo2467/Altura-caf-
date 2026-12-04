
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

export type BrandIcon =
  (typeof BRAND_ICONS)[number];

export interface Branding {
  id: number;
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  sloganEs: string | null;
  sloganEn: string | null;
  fallbackIcon: BrandIcon;
}

export type BrandingInput = Pick<
  Branding,
  | 'name'
  | 'logoUrl'
  | 'primaryColor'
  | 'sloganEs'
  | 'sloganEn'
  | 'fallbackIcon'
>;

export interface BrandIdentity {
  name: string;
  logoUrl: string | null;
  fallbackIcon?: BrandIcon;
}
