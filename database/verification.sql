USE `ptrp`;

-- Each expected table should report PRESENT.
SELECT expected.table_name,
       IF(actual.TABLE_NAME IS NULL, 'MISSING', 'PRESENT') AS status
FROM (
  SELECT 'users' AS table_name UNION ALL
  SELECT 'siteContent' UNION ALL
  SELECT 'websiteSettings' UNION ALL
  SELECT 'navigationItems' UNION ALL
  SELECT 'pageBanners' UNION ALL
  SELECT 'mediaAssets' UNION ALL
  SELECT 'schools' UNION ALL
  SELECT 'teachers' UNION ALL
  SELECT 'alumni' UNION ALL
  SELECT 'newsArticles' UNION ALL
  SELECT 'galleryItems' UNION ALL
  SELECT 'bestPractices' UNION ALL
  SELECT 'coordinators' UNION ALL
  SELECT 'mentors' UNION ALL
  SELECT 'resident_teachers' UNION ALL
  SELECT 'resident_best_practices' UNION ALL
  SELECT 'admin_activity_logs' UNION ALL
  SELECT 'notifications' UNION ALL
  SELECT 'page_views' UNION ALL
  SELECT 'social_accounts' UNION ALL
  SELECT 'social_posts' UNION ALL
  SELECT 'social_sync_logs' UNION ALL
  SELECT 'contactMessages'
) AS expected
LEFT JOIN information_schema.TABLES AS actual
  ON actual.TABLE_SCHEMA = DATABASE()
 AND actual.TABLE_NAME = expected.table_name
ORDER BY expected.table_name;

-- Review all columns, nullability, defaults, and generated/auto-increment attributes.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- Confirm primary keys, unique keys, and performance indexes.
SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

-- Confirm the foreign-key relationship and delete rules.
SELECT kcu.TABLE_NAME, kcu.COLUMN_NAME, kcu.CONSTRAINT_NAME,
       kcu.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME, rc.DELETE_RULE
FROM information_schema.KEY_COLUMN_USAGE AS kcu
JOIN information_schema.REFERENTIAL_CONSTRAINTS AS rc
  ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
 AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
WHERE kcu.CONSTRAINT_SCHEMA = DATABASE()
  AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY kcu.TABLE_NAME, kcu.CONSTRAINT_NAME, kcu.ORDINAL_POSITION;

-- Expected initial setup: five settings and twelve navigation entries.
SELECT COUNT(*) AS website_settings FROM websiteSettings;
SELECT COUNT(*) AS navigation_items FROM navigationItems;

-- No administrator or historical records are created by the setup scripts.
SELECT id, email, role, account_status, account_type FROM users ORDER BY id;

-- Confirm the schema accepts the super-administrator role.
SELECT COLUMN_TYPE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'users'
  AND COLUMN_NAME = 'role';
