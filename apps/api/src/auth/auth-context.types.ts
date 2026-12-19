export type EffectiveRole = {
  id: string;
  code: string;
  name: string;
};

export type TenantContext = {
  membershipId: string;
  tenant: { id: string; slug: string; name: string };
  branchId: string | null;
  roles: EffectiveRole[];
  permissions: string[];
};

export type AuthContext = {
  sessionId: string;
  user: { id: string; username: string; displayName: string };
  memberships: Array<{
    id: string;
    tenantId: string;
    tenantName: string;
    defaultBranchId: string | null;
    defaultBranchName: string | null;
  }>;
  tenantContext?: TenantContext;
};
