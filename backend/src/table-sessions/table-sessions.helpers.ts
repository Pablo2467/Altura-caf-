import { createHash, randomBytes } from 'node:crypto';

export const SESSION_DURATION_MS = 4 * 60 * 60 * 1000;

export const REQUEST_COOLDOWN_MS = 60 * 1000;

export function generateSecureToken(): string {
  return randomBytes(32).toString('base64url');
}

export function isValidToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function getSessionExpiration(now = Date.now()): Date {
  return new Date(now + SESSION_DURATION_MS);
}

export function isSessionActive(
  session: {
    expiresAt: Date;
    closedAt: Date | null;
  },
  now = Date.now(),
): boolean {
  return session.closedAt === null && session.expiresAt.getTime() > now;
}

export function extractCustomerToken(authorization?: string): string | null {
  if (!authorization) {
    return null;
  }

  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization);

  return match?.[1] ?? null;
}

export function remainingCooldownSeconds(
  lastRequestAt: Date,
  now = Date.now(),
): number {
  const remaining = lastRequestAt.getTime() + REQUEST_COOLDOWN_MS - now;

  return Math.max(0, Math.ceil(remaining / 1000));
}
