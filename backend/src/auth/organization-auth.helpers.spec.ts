import { describe, expect, it } from 'vitest';

import { canAccessOrganization } from './organization-auth.helpers.js';

import type { OrganizationSessionAccount } from './organization-auth.helpers.js';

function account(
  overrides: Partial<OrganizationSessionAccount> = {},
): OrganizationSessionAccount {
  return {
    id: 1,
    role: 'ADMIN',
    active: true,
    archivedAt: null,

    organizationId: 1,
    branchId: 1,

    canManageAllBranches: true,

    organization: {
      id: 1,
      active: true,
    },

    branch: {
      id: 1,
      organizationId: 1,
      active: true,
    },

    ...overrides,
  };
}

describe('Kodelia Cloud - Autenticacion empresarial', () => {
  it('permite un administrador valido', () => {
    expect(canAccessOrganization(account())).toBe(true);
  });

  it('permite un mesero de su empresa', () => {
    expect(
      canAccessOrganization(
        account({
          role: 'WAITER',
          canManageAllBranches: false,
        }),
      ),
    ).toBe(true);
  });

  it('rechaza usuarios desactivados', () => {
    expect(
      canAccessOrganization(
        account({
          active: false,
        }),
      ),
    ).toBe(false);
  });

  it('rechaza usuarios archivados', () => {
    expect(
      canAccessOrganization(
        account({
          archivedAt: new Date(),
        }),
      ),
    ).toBe(false);
  });

  it('rechaza empresas desactivadas', () => {
    expect(
      canAccessOrganization(
        account({
          organization: {
            id: 1,
            active: false,
          },
        }),
      ),
    ).toBe(false);
  });

  it('rechaza una organizacion inconsistente', () => {
    expect(
      canAccessOrganization(
        account({
          organization: {
            id: 2,
            active: true,
          },
        }),
      ),
    ).toBe(false);
  });

  it('rechaza una sede de otra empresa', () => {
    expect(
      canAccessOrganization(
        account({
          branch: {
            id: 1,
            organizationId: 2,
            active: true,
          },
        }),
      ),
    ).toBe(false);
  });

  it('rechaza una sede inactiva', () => {
    expect(
      canAccessOrganization(
        account({
          branch: {
            id: 1,
            organizationId: 1,
            active: false,
          },
        }),
      ),
    ).toBe(false);
  });

  it('rechaza una sede inconsistente', () => {
    expect(
      canAccessOrganization(
        account({
          branchId: 1,

          branch: {
            id: 2,
            organizationId: 1,
            active: true,
          },
        }),
      ),
    ).toBe(false);
  });

  it('permite administrador global sin sede', () => {
    expect(
      canAccessOrganization(
        account({
          branchId: null,
          branch: null,
        }),
      ),
    ).toBe(true);
  });

  it('rechaza mesero sin sede', () => {
    expect(
      canAccessOrganization(
        account({
          role: 'WAITER',
          branchId: null,
          branch: null,
          canManageAllBranches: false,
        }),
      ),
    ).toBe(false);
  });

  it('rechaza administrador local sin sede', () => {
    expect(
      canAccessOrganization(
        account({
          branchId: null,
          branch: null,
          canManageAllBranches: false,
        }),
      ),
    ).toBe(false);
  });
});
