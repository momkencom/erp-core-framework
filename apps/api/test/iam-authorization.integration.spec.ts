import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { IamService } from "../src/iam/iam.service";

const prisma = new PrismaClient();
const iam = new IamService(prisma as never);
const suffix = randomBytes(6).toString("hex");
const createdUserIds: string[] = [];
const createdTenantIds: string[] = [];

before(async () => {
  await prisma.$connect();
});

after(async () => {
  if (createdUserIds.length) await prisma.coreUser.deleteMany({ where: { id: { in: createdUserIds } } });
  if (createdTenantIds.length) await prisma.coreTenant.deleteMany({ where: { id: { in: createdTenantIds } } });
  await prisma.$disconnect();
});

test("IAM operations enforce tenant boundaries and caller permission ceilings", async () => {
  const tenantA = await prisma.coreTenant.create({ data: { slug: `it-a-${suffix}`, name: "IAM Test A" } });
  const tenantB = await prisma.coreTenant.create({ data: { slug: `it-b-${suffix}`, name: "IAM Test B" } });
  createdTenantIds.push(tenantA.id, tenantB.id);

  const branchA = await prisma.coreBranch.create({ data: { tenantId: tenantA.id, code: "MAIN", name: "Main" } });
  const branchB = await prisma.coreBranch.create({ data: { tenantId: tenantB.id, code: "MAIN", name: "Main" } });

  const userA = await prisma.coreUser.create({
    data: { username: `iam-a-${suffix}`, usernameNormalized: `iam-a-${suffix}`, displayName: "IAM A", passwordHash: "unused" },
  });
  const userB = await prisma.coreUser.create({
    data: { username: `iam-b-${suffix}`, usernameNormalized: `iam-b-${suffix}`, displayName: "IAM B", passwordHash: "unused" },
  });
  createdUserIds.push(userA.id, userB.id);

  const membershipA = await prisma.coreMembership.create({
    data: { userId: userA.id, tenantId: tenantA.id, defaultBranchId: branchA.id },
  });
  const membershipB = await prisma.coreMembership.create({
    data: { userId: userB.id, tenantId: tenantB.id },
  });

  const permission = await prisma.corePermission.findUniqueOrThrow({ where: { key: "core.users.disable" } });
  const roleA = await prisma.coreRole.create({
    data: { tenantId: tenantA.id, code: "TEST_ROLE", name: "Test Role" },
  });
  const roleB = await prisma.coreRole.create({
    data: { tenantId: tenantB.id, code: "TEST_ROLE", name: "Foreign Role" },
  });
  await prisma.coreRolePermission.create({ data: { roleId: roleA.id, permissionId: permission.id } });
  const groupA = await prisma.coreGroup.create({
    data: { tenantId: tenantA.id, code: "TEST_GROUP", name: "Test Group" },
  });
  await prisma.coreGroupRole.create({ data: { groupId: groupA.id, roleId: roleA.id, tenantId: tenantA.id } });

  await assert.rejects(() => iam.replaceMembershipBranches(tenantA.id, membershipA.id, [branchB.id]));
  await assert.rejects(() => iam.replaceMembershipBranches(tenantA.id, membershipA.id, []));
  await assert.rejects(() => iam.replaceGroupMembers(tenantA.id, groupA.id, [membershipB.id], ["core.groups.manage"]));
  await assert.rejects(() => iam.replaceGroupMembers(tenantA.id, groupA.id, [membershipA.id], ["core.groups.manage"]));
  await assert.rejects(() => iam.replaceRolePermissions(tenantA.id, roleA.id, ["core.users.disable"], ["core.roles.manage"]));
  await assert.rejects(() => iam.replaceMembershipRoles(tenantA.id, membershipA.id, [roleB.id], ["core.roles.manage"]));

  const assigned = await iam.replaceMembershipBranches(tenantA.id, membershipA.id, [branchA.id]);
  assert.deepEqual(assigned.branchIds, [branchA.id]);

  const tenantUsers = await iam.listUsers(tenantA.id);
  assert.equal(tenantUsers.length, 1);
  assert.equal(tenantUsers[0]?.id, userA.id);
});
