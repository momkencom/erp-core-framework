INSERT INTO "CorePermission" ("id", "key", "module", "resource", "action", "description")
VALUES
  ('perm_ui_documents_read', 'ui.documents.read', 'ui', 'documents', 'read', 'Read tenant UI documents and published pages'),
  ('perm_ui_documents_manage', 'ui.documents.manage', 'ui', 'documents', 'manage', 'Create, validate, publish and roll back UI documents'),
  ('perm_ui_navigation_read', 'ui.navigation.read', 'ui', 'navigation', 'read', 'Read tenant navigation trees'),
  ('perm_ui_navigation_manage', 'ui.navigation.manage', 'ui', 'navigation', 'manage', 'Manage tenant navigation trees'),
  ('perm_ui_themes_read', 'ui.themes.read', 'ui', 'themes', 'read', 'Read tenant design themes'),
  ('perm_ui_themes_manage', 'ui.themes.manage', 'ui', 'themes', 'manage', 'Manage tenant design themes'),
  ('perm_ui_preferences_read', 'ui.preferences.read', 'ui', 'preferences', 'read', 'Read personal UI preferences'),
  ('perm_ui_preferences_manage', 'ui.preferences.manage', 'ui', 'preferences', 'manage', 'Manage personal UI preferences')
ON CONFLICT ("key") DO NOTHING;
