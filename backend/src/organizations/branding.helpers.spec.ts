import { describe, expect, it } from 'vitest';

import {
  normalizeColor,
  normalizeLogo,
  parseBranding,
} from './branding.helpers.js';

import { BRAND_ICONS, normalizeFallbackIcon } from './branding.helpers.js';

const valid = {
  name: 'Altura Café',
  logoUrl: null,
  primaryColor: '#E5B577',
  sloganEs: 'Disfruta cada momento.',
  sloganEn: 'Enjoy every moment.',
};

describe('Kodelia Branding', () => {
  it('accepts valid branding', () => {
    expect(parseBranding(valid)).toEqual({
      ...valid,
      primaryColor: '#e5b577',
    });
  });

  it('trims the business name', () => {
    expect(
      parseBranding({
        ...valid,
        name: '  Altura Café  ',
      }).name,
    ).toBe('Altura Café');
  });

  it('rejects empty names', () => {
    expect(() =>
      parseBranding({
        ...valid,
        name: '',
      }),
    ).toThrow();
  });

  it.each(['red', '#fff', '#12345678', 'url(test)', '', null])(
    'rejects invalid colors: %s',
    (color) => {
      expect(() => normalizeColor(color)).toThrow();
    },
  );

  it('accepts a secure logo URL', () => {
    expect(normalizeLogo('https://example.com/logo.png')).toBe(
      'https://example.com/logo.png',
    );
  });

  it.each([
    'http://example.com/logo.png',
    'javascript:alert(1)',
    'data:text/html,test',
    'not-a-url',
    'https://user:password@example.com/logo.png',
  ])('rejects invalid logos: %s', (url) => {
    expect(() => normalizeLogo(url)).toThrow();
  });

  it('allows removing the logo', () => {
    expect(normalizeLogo(null)).toBeNull();
    expect(normalizeLogo('')).toBeNull();
  });

  it('converts empty slogans to null', () => {
    expect(
      parseBranding({
        ...valid,
        sloganEs: '',
      }).sloganEs,
    ).toBeNull();
  });

  it('rejects slogans longer than 160 characters', () => {
    expect(() =>
      parseBranding({
        ...valid,
        sloganEn: 'a'.repeat(161),
      }),
    ).toThrow();
  });

  it.each(['organizationId', 'slug', 'active', 'planId'])(
    'rejects unauthorized field: %s',
    (field) => {
      expect(() =>
        parseBranding({
          ...valid,
          [field]: 2,
        }),
      ).toThrow();
    },
  );

  it('rejects incomplete configuration', () => {
    expect(() =>
      parseBranding({
        name: 'Altura Café',
      }),
    ).toThrow();
  });
});

describe('Kodelia Branding - Business Icons', () => {
  it.each(BRAND_ICONS)('accepts the business icon: %s', (icon) => {
    expect(normalizeFallbackIcon(icon)).toBe(icon);
  });

  it.each(['unknown', 'javascript:alert(1)', '', null, 123])(
    'rejects invalid icons: %s',
    (icon) => {
      expect(() => normalizeFallbackIcon(icon)).toThrow();
    },
  );

  it('allows updating the business icon', () => {
    expect(
      parseBranding({
        ...valid,
        fallbackIcon: 'restaurant',
      }).fallbackIcon,
    ).toBe('restaurant');
  });

  it('preserves compatibility with previous requests', () => {
    expect(parseBranding(valid)).not.toHaveProperty('fallbackIcon');
  });
});
