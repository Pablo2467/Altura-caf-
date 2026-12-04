
export interface OrganizationSessionAccount {
  id: number;
  role: string;
  active: boolean;
  archivedAt: Date | null;

  organizationId: number;
  branchId: number | null;

  canManageAllBranches: boolean;

  organization: {
    id: number;
    active: boolean;
  };

  branch: {
    id: number;
    organizationId: number;
    active: boolean;
  } | null;
}


export function canAccessOrganization(
  user: OrganizationSessionAccount,
): boolean {
  if (
    !user.active ||
    user.archivedAt !== null ||
    !user.organization.active ||
    user.organization.id !== user.organizationId
  ) {
    return false;
  }

  
  if (user.branchId === null) {
    return (
      user.branch === null &&
      user.role === 'ADMIN' &&
      user.canManageAllBranches === true
    );
  }

  if (
    !user.branch ||
    !user.branch.active ||
    user.branch.id !== user.branchId ||
    user.branch.organizationId !==
      user.organizationId
  ) {
    return false;
  }

  return true;
}
