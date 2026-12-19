-- Phase 2.8: stable global IAM permission catalog.
INSERT INTO "CorePermission" ("id", "key", "module", "resource", "action")
VALUES
  ('perm_core_users_read', 'core.users.read', 'core', 'users', 'read'),
  ('perm_core_users_create', 'core.users.create', 'core', 'users', 'create'),
  ('perm_core_users_update', 'core.users.update', 'core', 'users', 'update'),
  ('perm_core_users_disable', 'core.users.disable', 'core', 'users', 'disable'),
  ('perm_core_memberships_read', 'core.memberships.read', 'core', 'memberships', 'read'),
  ('perm_core_memberships_create', 'core.memberships.create', 'core', 'memberships', 'create'),
  ('perm_core_memberships_update', 'core.memberships.update', 'core', 'memberships', 'update'),
  ('perm_core_memberships_revoke', 'core.memberships.revoke', 'core', 'memberships', 'revoke'),
  ('perm_core_branches_read', 'core.branches.read', 'core', 'branches', 'read'),
  ('perm_core_branches_assign', 'core.branches.assign', 'core', 'branches', 'assign'),
  ('perm_core_groups_read', 'core.groups.read', 'core', 'groups', 'read'),
  ('perm_core_groups_manage', 'core.groups.manage', 'core', 'groups', 'manage'),
  ('perm_core_roles_read', 'core.roles.read', 'core', 'roles', 'read'),
  ('perm_core_roles_manage', 'core.roles.manage', 'core', 'roles', 'manage'),
  ('perm_core_permissions_read', 'core.permissions.read', 'core', 'permissions', 'read'),
  ('perm_core_sessions_read', 'core.sessions.read', 'core', 'sessions', 'read'),
  ('perm_core_sessions_revoke', 'core.sessions.revoke', 'core', 'sessions', 'revoke')
ON CONFLICT ("key") DO NOTHING;
