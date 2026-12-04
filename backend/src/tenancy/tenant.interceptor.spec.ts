import { describe, expect, it } from 'vitest';

import type { ExecutionContext } from '@nestjs/common';

import { UnauthorizedException } from '@nestjs/common';

import { defer, firstValueFrom, of } from 'rxjs';

import { TenantContext } from './tenant-context.js';

import { TenantInterceptor } from './tenant.interceptor.js';

function httpContext(user?: {
  id: number;
  organizationId: number;
}): ExecutionContext {
  return {
    getType: () => 'http',

    switchToHttp: () => ({
      getRequest: () => ({
        user,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('Kodelia Cloud - Tenant Interceptor', () => {
  it('establece el contexto del usuario autenticado', async () => {
    const tenant = new TenantContext();

    const interceptor = new TenantInterceptor(tenant);

    const result = await firstValueFrom(
      interceptor.intercept(
        httpContext({
          id: 1,
          organizationId: 1,
        }),

        {
          handle: () => defer(() => of(tenant.getOrganizationId())),
        },
      ),
    );

    expect(result).toBe(1);
  });

  it('permite rutas publicas sin asignar una empresa por defecto', async () => {
    const tenant = new TenantContext();

    const interceptor = new TenantInterceptor(tenant);

    const result = await firstValueFrom(
      interceptor.intercept(
        httpContext(),

        {
          handle: () => defer(() => of(tenant.hasContext())),
        },
      ),
    );

    expect(result).toBe(false);
  });

  it('rechaza identificadores empresariales invalidos', () => {
    const tenant = new TenantContext();

    const interceptor = new TenantInterceptor(tenant);

    expect(() =>
      interceptor.intercept(
        httpContext({
          id: 1,
          organizationId: 0,
        }),

        {
          handle: () => of(true),
        },
      ),
    ).toThrow(UnauthorizedException);
  });

  it('separa peticiones concurrentes de distintas empresas', async () => {
    const tenant = new TenantContext();

    const interceptor = new TenantInterceptor(tenant);

    const request = (organizationId: number) =>
      firstValueFrom(
        interceptor.intercept(
          httpContext({
            id: organizationId,
            organizationId,
          }),

          {
            handle: () =>
              defer(async () => {
                await Promise.resolve();

                return tenant.getOrganizationId();
              }),
          },
        ),
      );

    const results = await Promise.all([request(1), request(2), request(3)]);

    expect(results).toEqual([1, 2, 3]);
  });

  it('no conserva el contexto fuera de la peticion', async () => {
    const tenant = new TenantContext();

    const interceptor = new TenantInterceptor(tenant);

    await firstValueFrom(
      interceptor.intercept(
        httpContext({
          id: 1,
          organizationId: 1,
        }),

        {
          handle: () => of(true),
        },
      ),
    );

    expect(tenant.hasContext()).toBe(false);
  });
});
