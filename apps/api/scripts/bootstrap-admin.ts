import * as argon2 from "argon2";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const permissionKeys = [
  "core.users.read", "core.users.create", "core.users.update", "core.users.disable",
  "core.memberships.read", "core.memberships.create", "core.memberships.update", "core.memberships.revoke",
  "core.branches.read", "core.branches.assign", "core.groups.read", "core.groups.manage",
  "core.roles.read", "core.roles.manage", "core.permissions.read", "core.sessions.read", "core.sessions.revoke",
];

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function main() {
  const username = required("BOOTSTRAP_ADMIN_USERNAME");
  const displayName = required("BOOTSTRAP_ADMIN_DISPLAY_NAME");
  const password = required("BOOTSTRAP_ADMIN_PASSWORD");
  const tenantSlug = required("BOOTSTRAP_TENANT_SLUG").toLowerCase();
  const tenantName = required("BOOTSTRAP_TENANT_NAME");
  const branchCode = process.env.BOOTSTRAP_BRANCH_CODE?.trim().toUpperCase() || "MAIN";
  const branchName = process.env.BOOTSTRAP_BRANCH_NAME?.trim() || "Main Branch";
  const normalizedUsername = username.normalize("NFKC").trim().toLocaleLowerCase("en-US");

  if (username.length < 3 || username.length > 128) throw new Error("Admin username must be 3-128 characters");
  if (password.length < 14 || password.length > 256) throw new Error("Bootstrap password must be 14-256 characters");
  if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(tenantSlug)) throw new Error("Tenant slug must be 2-63 lowercase letters, numbers, or hyphens");
  if (branchCode.length < 1 || branchCode.length > 32) throw new Error("Branch code must be 1-32 characters");

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const created = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.coreUser.findUnique({ where: { usernameNormalized: normalizedUsername }, select: { id: true } });
    if (existingUser) throw new Error("This username already exists; bootstrap will not elevate an existing identity");

    const tenant = await tx.coreTenant.upsert({
      where: { slug: tenantSlug },
      update: {},
      create: { slug: tenantSlug, name: tenantName },
      select: { id: true },
    });

    const existingBranch = await tx.coreBranch.findUnique({
      where: { tenantId_code: { tenantId: tenant.id, code: branchCode } },
      select: { id: true, isActive: true },
    });
    if (existingBranch && !existingBranch.isActive) throw new Error("The bootstrap branch exists but is inactive");
    const branch = existingBranch ?? await tx.coreBranch.create({
      data: { tenantId: tenant.id, code: branchCode, name: branchName },
      select: { id: true, isActive: true },
    });

    const existingRole = await tx.coreRole.findUnique({
      where: { tenantId_code: { tenantId: tenant.id, code: "TENANT_ADMIN" } },
      select: { id: true },
    });
    if (existingRole) throw new Error("TENANT_ADMIN role already exists; refusing to overwrite its permissions");

    const permissions = await tx.corePermission.findMany({
      where: { key: { in: permissionKeys } },
      select: { id: true },
    });
    if (permissions.length !== permissionKeys.length) throw new Error("Permission catalog is incomplete; run database migrations before bootstrap");

    const user = await tx.coreUser.create({
      data: {
        username,
        usernameNormalized: normalizedUsername,
        displayName,
        passwordHash,
        passwordChangedAt: new Date(),
      },
      select: { id: true },
    });
    const role = await tx.coreRole.create({
      data: { tenantId: tenant.id, code: "TENANT_ADMIN", name: "Tenant Administrator", isSystem: true },
      select: { id: true },
    });
    const membership = await tx.coreMembership.create({
      data: { userId: user.id, tenantId: tenant.id, defaultBranchId: branch.id },
      select: { id: true },
    });

    await tx.coreRolePermission.createMany({
      data: permissions.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
    });
    await tx.coreMembershipRole.create({
      data: { membershipId: membership.id, roleId: role.id, tenantId: tenant.id },
    });
    await tx.coreMembershipBranch.create({
      data: { membershipId: membership.id, branchId: branch.id, tenantId: tenant.id },
    });

    return { tenantId: tenant.id, userId: user.id, membershipId: membership.id, roleId: role.id, branchId: branch.id };
  });

  process.stdout.write(`Bootstrap completed. Tenant ID: ${created.tenantId}; User ID: ${created.userId}; Membership ID: ${created.membershipId}\n`);
}

main()
  .catch((error: unknown) => {
    process.stderr.write(error instanceof Error ? `${error.message}\n` : "Bootstrap failed\n");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
