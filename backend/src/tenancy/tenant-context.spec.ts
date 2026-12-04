import { describe, expect, it } from 'vitest';

import { TenantContext } from './tenant-context.js';

describe('Kodelia Cloud - Tenant Context', () => {
  it('obtiene la organizacion actual', () => {
    const tenant = new TenantContext();

    const result = tenant.run(1, () => tenant.getOrganizationId());

    expect(result).toBe(1);
  });

  it('rechaza operaciones sin contexto', () => {
    const tenant = new TenantContext();

    expect(() => tenant.getOrganizationId()).toThrow();
  });

  it('detecta un contexto activo', () => {
    const tenant = new TenantContext();

    expect(tenant.hasContext()).toBe(false);

    tenant.run(1, () => {
      expect(tenant.hasContext()).toBe(true);
    });

    expect(tenant.hasContext()).toBe(false);
  });

  it.each([0, -1, 1.5, NaN, Infinity, 2147483648])(
    'rechaza una organizacion invalida: %s',
    (organizationId) => {
      const tenant = new TenantContext();

      expect(() => tenant.run(organizationId, () => true)).toThrow();
    },
  );

  it('conserva el contexto en operaciones asincronas', async () => {
    const tenant = new TenantContext();

    const result = await tenant.run(1, async () => {
      await Promise.resolve();

      return tenant.getOrganizationId();
    });

    expect(result).toBe(1);
  });

  it('separa dos organizaciones concurrentes', async () => {
    const tenant = new TenantContext();

    const results = await Promise.all([
      tenant.run(1, async () => {
        await Promise.resolve();

        return tenant.getOrganizationId();
      }),

      tenant.run(2, async () => {
        await Promise.resolve();

        return tenant.getOrganizationId();
      }),
    ]);

    expect(results).toEqual([1, 2]);

    expect(tenant.hasContext()).toBe(false);
  });

  it('permite operaciones anidadas de la misma empresa', () => {
    const tenant = new TenantContext();

    const result = tenant.run(1, () =>
      tenant.run(1, () => tenant.getOrganizationId()),
    );

    expect(result).toBe(1);
  });

  it('impide cambiar de empresa en una operacion activa', () => {
    const tenant = new TenantContext();

    expect(() => tenant.run(1, () => tenant.run(2, () => true))).toThrow();
  });

  it('no conserva el contexto despues de un error', () => {
    const tenant = new TenantContext();

    expect(() =>
      tenant.run(1, () => {
        throw new Error('Test error');
      }),
    ).toThrow();

    expect(tenant.hasContext()).toBe(false);
  });

  it('no conserva el contexto tras un rechazo asincrono', async () => {
    const tenant = new TenantContext();

    await expect(
      tenant.run(1, async () => {
        await Promise.resolve();

        throw new Error('Async test error');
      }),
    ).rejects.toThrow();

    expect(tenant.hasContext()).toBe(false);
  });
});
