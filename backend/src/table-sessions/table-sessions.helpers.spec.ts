import { describe, expect, it } from 'vitest';

import {
  generateSecureToken,
  isValidToken,
  hashSessionToken,
  getSessionExpiration,
  isSessionActive,
  extractCustomerToken,
  remainingCooldownSeconds,
  SESSION_DURATION_MS,
} from './table-sessions.helpers.js';

describe('Kodelia QR - Seguridad', () => {
  it('genera tokens seguros de 256 bits', () => {
    const token = generateSecureToken();

    expect(token).toHaveLength(43);

    expect(Buffer.from(token, 'base64url').length).toBe(32);

    expect(isValidToken(token)).toBe(true);
  });

  it('genera tokens diferentes', () => {
    const tokens = Array.from({ length: 100 }, () => generateSecureToken());

    expect(new Set(tokens).size).toBe(100);
  });

  it('rechaza tokens con formato incorrecto', () => {
    expect(isValidToken('123')).toBe(false);
    expect(isValidToken('')).toBe(false);
    expect(isValidToken(null)).toBe(false);
    expect(isValidToken(undefined)).toBe(false);

    expect(isValidToken('!'.repeat(43))).toBe(false);
  });

  it('genera hashes SHA-256', () => {
    const token = generateSecureToken();

    const hash = hashSessionToken(token);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);

    expect(hash).not.toBe(token);
  });

  it('genera el mismo hash para el mismo token', () => {
    const token = generateSecureToken();

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it('extrae correctamente el token Bearer', () => {
    const token = generateSecureToken();

    expect(extractCustomerToken(`Bearer ${token}`)).toBe(token);
  });

  it('rechaza una autorizacion incorrecta', () => {
    expect(extractCustomerToken()).toBeNull();

    expect(extractCustomerToken('Bearer 123')).toBeNull();

    expect(extractCustomerToken('Basic abc')).toBeNull();
  });

  it('no acepta un JWT de empleado como token de mesa', () => {
    expect(extractCustomerToken('Bearer header.payload.signature')).toBeNull();
  });
});

describe('Kodelia QR - Sesiones', () => {
  const now = new Date('2026-12-02T10:00:00Z').getTime();

  it('establece una duracion de cuatro horas', () => {
    const expiration = getSessionExpiration(now);

    expect(expiration.getTime() - now).toBe(SESSION_DURATION_MS);

    expect(expiration.getTime() - now).toBe(4 * 60 * 60 * 1000);
  });

  it('acepta sesiones vigentes', () => {
    expect(
      isSessionActive(
        {
          closedAt: null,
          expiresAt: new Date(now + 1000),
        },
        now,
      ),
    ).toBe(true);
  });

  it('rechaza sesiones expiradas', () => {
    expect(
      isSessionActive(
        {
          closedAt: null,
          expiresAt: new Date(now - 1000),
        },
        now,
      ),
    ).toBe(false);
  });

  it('rechaza una sesion en el instante de expiracion', () => {
    expect(
      isSessionActive(
        {
          closedAt: null,
          expiresAt: new Date(now),
        },
        now,
      ),
    ).toBe(false);
  });

  it('rechaza sesiones cerradas', () => {
    expect(
      isSessionActive(
        {
          closedAt: new Date(now - 1000),
          expiresAt: new Date(now + 100000),
        },
        now,
      ),
    ).toBe(false);
  });
});

describe('Kodelia QR - Control de solicitudes', () => {
  const now = new Date('2026-12-02T10:00:00Z').getTime();

  it('establece 60 segundos de espera', () => {
    expect(remainingCooldownSeconds(new Date(now), now)).toBe(60);
  });

  it('calcula el tiempo restante', () => {
    expect(remainingCooldownSeconds(new Date(now - 30000), now)).toBe(30);
  });

  it('permite nuevas solicitudes al terminar el intervalo', () => {
    expect(remainingCooldownSeconds(new Date(now - 60000), now)).toBe(0);
  });

  it('evita tiempos negativos', () => {
    expect(remainingCooldownSeconds(new Date(now - 120000), now)).toBe(0);
  });
});
