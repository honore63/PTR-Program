import pg from "pg";
import type { Pool as PoolType, PoolClient, QueryResultRow } from "pg";

const { Pool, types } = pg;

// Preserve DATE (OID 1082) as YYYY-MM-DD strings rather than midnight UTC Date objects.
types.setTypeParser(1082, (val: string) => val);
// Convert NUMERIC/DECIMAL (OID 1700) to JS numbers when safe.
types.setTypeParser(1700, (val: string) => {
  const num = Number(val);
  return Number.isFinite(num) ? num : val;
});

let poolInstance: PoolType | null = null;
let schemaPromise: Promise<void> | null = null;

function resolveDatabaseUrl(): string {
  const raw = (process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "").trim();
  if (!raw) {
    throw new Error("DATABASE_URL is not configured. Add your Neon PostgreSQL connection string.");
  }
  try {
    const parsed = new URL(raw);
    // Strip channel_binding so node-postgres connects reliably across Vercel/Node versions.
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return raw;
  }
}

function shouldUseSsl(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return false;
    }
    return { rejectUnauthorized: false };
  } catch {
    return { rejectUnauthorized: false };
  }
}

export function getPool(): PoolType {
  if (!poolInstance) {
    const connectionString = resolveDatabaseUrl();
    poolInstance = new Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }
  return poolInstance;
}

export async function query<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T[]> {
  const runner = client ?? getPool();
  const result = await runner.query<T>(sql, params);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T | null> {
  const rows = await query<T>(sql, params, client);
  return rows[0] ?? null;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export const NEON_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(320) UNIQUE,
  "passwordHash" VARCHAR(255),
  name TEXT,
  username VARCHAR(100) UNIQUE,
  role VARCHAR(24) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'editor', 'admin', 'super_admin')),
  account_status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'inactive')),
  account_type VARCHAR(32) NOT NULL DEFAULT 'public' CHECK (account_type IN ('public', 'resident_teacher', 'admin')),
  "resetToken" VARCHAR(128),
  "resetTokenExpires" TIMESTAMPTZ,
  "openId" VARCHAR(64) UNIQUE,
  "loginMethod" VARCHAR(64) DEFAULT 'local',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "lastSignedIn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS users_account_filters_idx ON users (role, account_status, account_type);

CREATE TABLE IF NOT EXISTS "siteContent" (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  summary TEXT,
  body TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  "updatedBy" INTEGER NOT NULL REFERENCES users(id),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "siteContent_updatedBy_idx" ON "siteContent" ("updatedBy");

CREATE TABLE IF NOT EXISTS "websiteSettings" (
  "settingKey" VARCHAR(100) PRIMARY KEY,
  "settingValue" TEXT NOT NULL,
  "updatedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "websiteSettings_updatedBy_idx" ON "websiteSettings" ("updatedBy");

CREATE TABLE IF NOT EXISTS "navigationItems" (
  id SERIAL PRIMARY KEY,
  label VARCHAR(120) NOT NULL,
  href VARCHAR(500) NOT NULL UNIQUE,
  "parentId" INTEGER REFERENCES "navigationItems"(id) ON DELETE CASCADE,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isVisible" INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  "updatedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "navigationItems_parentId_idx" ON "navigationItems" ("parentId");
CREATE INDEX IF NOT EXISTS "navigationItems_published_idx" ON "navigationItems" (status, "isVisible", "sortOrder");

CREATE TABLE IF NOT EXISTS "pageBanners" (
  slug VARCHAR(80) PRIMARY KEY,
  eyebrow VARCHAR(120) NOT NULL DEFAULT '',
  title VARCHAR(255) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  "imageUrl" VARCHAR(700) NOT NULL DEFAULT '',
  "imageAlt" VARCHAR(255) NOT NULL DEFAULT '',
  "imagePosition" VARCHAR(24) NOT NULL DEFAULT 'center',
  "isVisible" INTEGER NOT NULL DEFAULT 1,
  "updatedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "pageBanners_updatedBy_idx" ON "pageBanners" ("updatedBy");

CREATE TABLE IF NOT EXISTS "pageSlides" (
  id SERIAL PRIMARY KEY,
  "pageSlug" VARCHAR(80) NOT NULL,
  "imageUrl" VARCHAR(700) NOT NULL,
  title VARCHAR(255) DEFAULT '',
  caption VARCHAR(500) DEFAULT '',
  "altText" VARCHAR(255) DEFAULT '',
  "imagePosition" VARCHAR(24) NOT NULL DEFAULT 'center',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isEnabled" INTEGER NOT NULL DEFAULT 1,
  "updatedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "pageSlides_slug_order_idx" ON "pageSlides" ("pageSlug", "isEnabled", "sortOrder");

CREATE TABLE IF NOT EXISTS "pageAppearance" (
  slug VARCHAR(80) PRIMARY KEY,
  "transitionEffect" VARCHAR(24) NOT NULL DEFAULT 'crossfade' CHECK ("transitionEffect" IN ('crossfade', 'zoom', 'slide')),
  "intervalMs" INTEGER NOT NULL DEFAULT 6500,
  "overlayOpacity" NUMERIC(3,2) NOT NULL DEFAULT 0.72,
  "glassBlurPx" INTEGER NOT NULL DEFAULT 18,
  "themePreset" VARCHAR(32) NOT NULL DEFAULT 'navy-institutional' CHECK ("themePreset" IN ('navy-institutional', 'slate-editorial', 'teal-modern', 'warm-academic')),
  "updatedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "mediaBlobs" (
  "storageKey" VARCHAR(255) PRIMARY KEY,
  "mimeType" VARCHAR(120) NOT NULL,
  data BYTEA NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "mediaAssets" (
  id SERIAL PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  "storageKey" VARCHAR(500) NOT NULL UNIQUE,
  url VARCHAR(700) NOT NULL,
  "mimeType" VARCHAR(120) NOT NULL,
  size INTEGER NOT NULL,
  "altText" VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'archived')),
  "uploadedBy" INTEGER NOT NULL REFERENCES users(id),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "mediaAssets_uploadedBy_idx" ON "mediaAssets" ("uploadedBy");

CREATE TABLE IF NOT EXISTS schools (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  district VARCHAR(120) NOT NULL,
  sector VARCHAR(120),
  ttc VARCHAR(120),
  "contactInfo" VARCHAR(255),
  description TEXT,
  "imageUrl" VARCHAR(700),
  "galleryImagesJson" TEXT,
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teachers (
  id SERIAL PRIMARY KEY,
  "fullName" VARCHAR(255) NOT NULL,
  email VARCHAR(320),
  phone VARCHAR(64),
  "schoolId" INTEGER REFERENCES schools(id) ON DELETE SET NULL,
  bio TEXT,
  "photoUrl" VARCHAR(700),
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'inactive')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "teachers_schoolId_idx" ON teachers ("schoolId");

CREATE TABLE IF NOT EXISTS alumni (
  id SERIAL PRIMARY KEY,
  "fullName" VARCHAR(255) NOT NULL,
  email VARCHAR(320),
  phone VARCHAR(64),
  "graduationYear" INTEGER,
  cohort VARCHAR(80),
  position VARCHAR(255),
  "schoolId" INTEGER REFERENCES schools(id) ON DELETE SET NULL,
  bio TEXT,
  "photoUrl" VARCHAR(700),
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "alumni_schoolId_idx" ON alumni ("schoolId");

CREATE TABLE IF NOT EXISTS "newsArticles" (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Announcements',
  excerpt TEXT,
  body TEXT NOT NULL,
  "imageUrl" VARCHAR(700),
  "sourceName" VARCHAR(160),
  "sourceUrl" VARCHAR(700),
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  "publishedAt" TIMESTAMPTZ,
  "archivedAt" TIMESTAMPTZ,
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "newsArticles_createdBy_idx" ON "newsArticles" ("createdBy");

CREATE TABLE IF NOT EXISTS "galleryAlbums" (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(120),
  location VARCHAR(255),
  "eventDate" VARCHAR(120),
  description TEXT,
  "coverImageUrl" VARCHAR(700),
  "videoUrl" VARCHAR(700),
  credit VARCHAR(255),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "galleryAlbums_status_order_idx" ON "galleryAlbums" (status, "displayOrder");

CREATE TABLE IF NOT EXISTS "galleryItems" (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  caption TEXT,
  url VARCHAR(700) NOT NULL,
  "mediaType" VARCHAR(16) NOT NULL DEFAULT 'image' CHECK ("mediaType" IN ('image', 'video')),
  category VARCHAR(80),
  "albumSlug" VARCHAR(120),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "galleryItems_createdBy_idx" ON "galleryItems" ("createdBy");
CREATE INDEX IF NOT EXISTS "galleryItems_album_idx" ON "galleryItems" ("albumSlug", "displayOrder");

CREATE TABLE IF NOT EXISTS "bestPractices" (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Teaching practice',
  summary TEXT,
  body TEXT NOT NULL,
  "documentUrl" VARCHAR(700),
  "imageUrl" VARCHAR(700),
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coordinators (
  id SERIAL PRIMARY KEY,
  "fullName" VARCHAR(255) NOT NULL,
  organization VARCHAR(255) NOT NULL,
  email VARCHAR(320),
  phone VARCHAR(64),
  "photoUrl" VARCHAR(700),
  bio TEXT,
  responsibilities TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isVisible" INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS coordinators_org_idx ON coordinators (organization);
CREATE INDEX IF NOT EXISTS coordinators_status_idx ON coordinators (status);
CREATE INDEX IF NOT EXISTS coordinators_order_idx ON coordinators ("displayOrder");

CREATE TABLE IF NOT EXISTS mentors (
  id SERIAL PRIMARY KEY,
  "fullName" VARCHAR(255) NOT NULL,
  organization VARCHAR(255) NOT NULL,
  email VARCHAR(320),
  phone VARCHAR(64),
  "photoUrl" VARCHAR(700),
  bio TEXT,
  responsibilities TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isVisible" INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mentors_org_idx ON mentors (organization);
CREATE INDEX IF NOT EXISTS mentors_status_idx ON mentors (status);
CREATE INDEX IF NOT EXISTS mentors_order_idx ON mentors ("displayOrder");

CREATE TABLE IF NOT EXISTS partners (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  "shortName" VARCHAR(80) NOT NULL,
  role VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Institutional Partner',
  description TEXT,
  "logoUrl" VARCHAR(700),
  "websiteUrl" VARCHAR(700),
  "contactEmail" VARCHAR(320),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS partners_status_order_idx ON partners (status, "displayOrder");

CREATE TABLE IF NOT EXISTS resources (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL UNIQUE,
  category VARCHAR(120) NOT NULL,
  "fileType" VARCHAR(40) NOT NULL DEFAULT 'Guide',
  description TEXT,
  "fileLabel" VARCHAR(120),
  "fileUrl" VARCHAR(700) NOT NULL,
  "accessLevel" VARCHAR(24) NOT NULL DEFAULT 'public' CHECK ("accessLevel" IN ('public', 'residents_only')),
  "downloadCount" INTEGER NOT NULL DEFAULT 0,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "uploadedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS resources_status_cat_idx ON resources (status, category);

CREATE TABLE IF NOT EXISTS "impactRecords" (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL UNIQUE,
  category VARCHAR(100) NOT NULL DEFAULT 'Programme Milestone',
  "metricValue" VARCHAR(80),
  "metricLabel" VARCHAR(160),
  description TEXT NOT NULL,
  period VARCHAR(80),
  "sourceNote" VARCHAR(255),
  "imageUrl" VARCHAR(700),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "impactRecords_status_order_idx" ON "impactRecords" (status, "displayOrder");

CREATE TABLE IF NOT EXISTS resident_teachers (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "fullName" VARCHAR(255) NOT NULL,
  email VARCHAR(320) NOT NULL UNIQUE,
  phone VARCHAR(64),
  gender VARCHAR(24) CHECK (gender IN ('male', 'female', 'other', 'prefer_not_to_say')),
  "dateOfBirth" DATE,
  district VARCHAR(120),
  sector VARCHAR(120),
  "modelSchool" VARCHAR(255),
  "hostTtc" VARCHAR(160),
  cohort VARCHAR(80),
  "participationYear" VARCHAR(40),
  "teachingExperience" VARCHAR(120),
  qualifications TEXT,
  position VARCHAR(255),
  "bestPractice" VARCHAR(255),
  "bestPracticeDescription" TEXT,
  subjects TEXT,
  skills TEXT,
  contributions TEXT,
  bio TEXT,
  "photoUrl" VARCHAR(700),
  "supportingDocsJson" TEXT,
  "pendingProfileChangesJson" TEXT,
  "rejectionReason" TEXT,
  "infoRequestNote" TEXT,
  "publicConsent" INTEGER NOT NULL DEFAULT 1,
  "publicFieldsJson" TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'under_review', 'approved', 'published', 'rejected', 'suspended', 'unpublished')),
  "isFeatured" INTEGER NOT NULL DEFAULT 0,
  "isAlumni" INTEGER NOT NULL DEFAULT 0,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "reviewedAt" TIMESTAMPTZ,
  "reviewedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "publishedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS resident_teachers_userId_idx ON resident_teachers ("userId");
CREATE INDEX IF NOT EXISTS resident_teachers_status_idx ON resident_teachers (status);
CREATE INDEX IF NOT EXISTS resident_teachers_modelSchool_idx ON resident_teachers ("modelSchool");
CREATE INDEX IF NOT EXISTS resident_teachers_bestPractice_idx ON resident_teachers ("bestPractice");
CREATE INDEX IF NOT EXISTS resident_teachers_isFeatured_idx ON resident_teachers ("isFeatured");
CREATE INDEX IF NOT EXISTS resident_teachers_displayOrder_idx ON resident_teachers ("displayOrder");

CREATE TABLE IF NOT EXISTS resident_application_history (
  id SERIAL PRIMARY KEY,
  "residentTeacherId" INTEGER NOT NULL REFERENCES resident_teachers(id) ON DELETE CASCADE,
  "actorUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(80) NOT NULL,
  "fromStatus" VARCHAR(40),
  "toStatus" VARCHAR(40),
  note TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS resident_app_hist_teacher_idx ON resident_application_history ("residentTeacherId");

CREATE TABLE IF NOT EXISTS resident_best_practices (
  id SERIAL PRIMARY KEY,
  "teacherId" INTEGER NOT NULL REFERENCES resident_teachers(id) ON DELETE CASCADE,
  "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(120) NOT NULL,
  "modelSchool" VARCHAR(255),
  subject VARCHAR(160),
  "educationLevel" VARCHAR(120),
  cohort VARCHAR(80),
  description TEXT NOT NULL,
  "teachingChallenge" TEXT,
  strategy VARCHAR(255),
  "implementationSteps" TEXT,
  "learningOutcomes" TEXT,
  "lessonsLearned" TEXT,
  recommendations TEXT,
  "mediaUrl" VARCHAR(700),
  "mediaType" VARCHAR(24) CHECK ("mediaType" IN ('image', 'video', 'document')),
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')),
  "reviewFeedback" TEXT,
  "reviewedBy" INTEGER,
  "reviewedAt" TIMESTAMPTZ,
  "isFeatured" INTEGER NOT NULL DEFAULT 0,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "publishedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS rbp_teacherId_idx ON resident_best_practices ("teacherId");
CREATE INDEX IF NOT EXISTS rbp_category_idx ON resident_best_practices (category);
CREATE INDEX IF NOT EXISTS rbp_status_idx ON resident_best_practices (status);

CREATE TABLE IF NOT EXISTS best_practice_attachments (
  id SERIAL PRIMARY KEY,
  "practiceId" INTEGER NOT NULL REFERENCES resident_best_practices(id) ON DELETE CASCADE,
  "fileType" VARCHAR(24) NOT NULL DEFAULT 'document' CHECK ("fileType" IN ('image', 'document', 'video_link')),
  title VARCHAR(255) NOT NULL,
  url VARCHAR(700) NOT NULL,
  "mimeType" VARCHAR(120),
  size INTEGER NOT NULL DEFAULT 0,
  "uploadedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS bp_attachments_practice_idx ON best_practice_attachments ("practiceId");

CREATE TABLE IF NOT EXISTS best_practice_comments (
  id SERIAL PRIMARY KEY,
  "practiceId" INTEGER NOT NULL REFERENCES resident_best_practices(id) ON DELETE CASCADE,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "residentTeacherId" INTEGER,
  "authorName" VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'reported', 'hidden', 'deleted')),
  "reportReason" VARCHAR(500),
  "reportedBy" INTEGER,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS bp_comments_practice_status_idx ON best_practice_comments ("practiceId", status);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id SERIAL PRIMARY KEY,
  "adminId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(120) NOT NULL,
  "entityType" VARCHAR(80) NOT NULL,
  "entityId" INTEGER,
  details TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS admin_activity_logs_adminId_idx ON admin_activity_logs ("adminId");
CREATE INDEX IF NOT EXISTS admin_activity_logs_createdAt_idx ON admin_activity_logs ("createdAt");

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(60) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(255),
  "readAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_userId_idx ON notifications ("userId");
CREATE INDEX IF NOT EXISTS notifications_readAt_idx ON notifications ("readAt");

CREATE TABLE IF NOT EXISTS page_views (
  id SERIAL PRIMARY KEY,
  path VARCHAR(255) NOT NULL,
  referrer VARCHAR(500),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS page_views_createdAt_idx ON page_views ("createdAt");
CREATE INDEX IF NOT EXISTS page_views_path_idx ON page_views (path);

CREATE TABLE IF NOT EXISTS social_accounts (
  id SERIAL PRIMARY KEY,
  platform VARCHAR(24) NOT NULL CHECK (platform IN ('facebook', 'instagram', 'youtube', 'tiktok', 'x', 'website')),
  "accountId" VARCHAR(255) NOT NULL,
  "accountName" VARCHAR(255) NOT NULL,
  "pageId" VARCHAR(255),
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "tokenExpiresAt" TIMESTAMPTZ,
  scopes TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error', 'disconnected')),
  "syncSchedule" VARCHAR(24) NOT NULL DEFAULT 'daily' CHECK ("syncSchedule" IN ('manual', 'hourly', 'daily', 'weekly')),
  "lastSyncAt" TIMESTAMPTZ,
  "syncError" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, "accountId")
);
CREATE INDEX IF NOT EXISTS social_accounts_status_idx ON social_accounts (status);

CREATE TABLE IF NOT EXISTS social_posts (
  id SERIAL PRIMARY KEY,
  "accountId" INTEGER REFERENCES social_accounts(id) ON DELETE SET NULL,
  platform VARCHAR(24) NOT NULL CHECK (platform IN ('facebook', 'instagram', 'youtube', 'tiktok', 'x', 'website')),
  "platformPostId" VARCHAR(255) NOT NULL,
  "authorName" VARCHAR(255),
  title VARCHAR(300),
  message TEXT,
  "mediaUrl" VARCHAR(700),
  "mediaType" VARCHAR(24) CHECK ("mediaType" IN ('image', 'video', 'carousel', 'text')),
  "thumbnailUrl" VARCHAR(700),
  "embedUrl" VARCHAR(700),
  "postUrl" VARCHAR(700),
  category VARCHAR(120),
  tags VARCHAR(500),
  attribution VARCHAR(255),
  "schoolName" VARCHAR(255),
  "publishedAt" TIMESTAMPTZ,
  "websiteStatus" VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK ("websiteStatus" IN ('pending', 'approved', 'rejected', 'published', 'archived')),
  "websiteSection" VARCHAR(24) CHECK ("websiteSection" IN ('gallery', 'news', 'videos', 'homepage', 'impact', 'schools')),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isFeatured" INTEGER NOT NULL DEFAULT 0,
  "approvedBy" INTEGER,
  "approvedAt" TIMESTAMPTZ,
  "updatedBy" INTEGER,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, "platformPostId")
);
CREATE INDEX IF NOT EXISTS social_posts_account_idx ON social_posts ("accountId");
CREATE INDEX IF NOT EXISTS social_posts_websiteStatus_idx ON social_posts ("websiteStatus");
CREATE INDEX IF NOT EXISTS social_posts_section_order_idx ON social_posts ("websiteSection", "isFeatured", "displayOrder");
CREATE INDEX IF NOT EXISTS social_posts_publishedAt_idx ON social_posts ("publishedAt");

CREATE TABLE IF NOT EXISTS social_sync_logs (
  id SERIAL PRIMARY KEY,
  "accountId" INTEGER NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
  platform VARCHAR(24) NOT NULL CHECK (platform IN ('facebook', 'instagram', 'youtube', 'tiktok', 'x', 'website')),
  status VARCHAR(24) NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
  "recordsFetched" INTEGER NOT NULL DEFAULT 0,
  "recordsImported" INTEGER NOT NULL DEFAULT 0,
  "recordsUpdated" INTEGER NOT NULL DEFAULT 0,
  "errorMessage" TEXT,
  "startedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "completedAt" TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS social_sync_logs_account_idx ON social_sync_logs ("accountId");
CREATE INDEX IF NOT EXISTS social_sync_logs_startedAt_idx ON social_sync_logs ("startedAt");

CREATE TABLE IF NOT EXISTS "contactMessages" (
  id BIGSERIAL PRIMARY KEY,
  "submissionKey" CHAR(36) NOT NULL UNIQUE,
  "senderName" VARCHAR(255) NOT NULL,
  "senderEmail" VARCHAR(320) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  "ipHash" CHAR(64) NOT NULL,
  "deliveryStatus" VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK ("deliveryStatus" IN ('pending', 'sending', 'sent', 'failed')),
  "deliveryError" VARCHAR(500),
  "deliveryAttempts" INTEGER NOT NULL DEFAULT 0,
  "lastAttemptAt" TIMESTAMPTZ,
  "deliveredAt" TIMESTAMPTZ,
  "readAt" TIMESTAMPTZ,
  "workflowStatus" VARCHAR(24) NOT NULL DEFAULT 'new' CHECK ("workflowStatus" IN ('new', 'read', 'responded', 'archived')),
  "responseNote" TEXT,
  "respondedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "contactMessages_deliveryStatus_idx" ON "contactMessages" ("deliveryStatus");
CREATE INDEX IF NOT EXISTS "contactMessages_readAt_createdAt_idx" ON "contactMessages" ("readAt", "createdAt");
CREATE INDEX IF NOT EXISTS "contactMessages_ipHash_createdAt_idx" ON "contactMessages" ("ipHash", "createdAt");

CREATE TABLE IF NOT EXISTS "emailContacts" (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160),
  email VARCHAR(320) NOT NULL UNIQUE,
  "groupLabel" VARCHAR(80) NOT NULL DEFAULT 'Custom',
  notes TEXT,
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "outboundEmails" (
  id SERIAL PRIMARY KEY,
  "senderEmail" VARCHAR(320) NOT NULL,
  "recipientEmails" TEXT NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  "recipientGroup" VARCHAR(80),
  "deliveryStatus" VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK ("deliveryStatus" IN ('sent', 'queued', 'failed')),
  "deliveryError" VARCHAR(500),
  "sentByUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "outboundEmails_createdAt_idx" ON "outboundEmails" ("createdAt" DESC);

CREATE TABLE IF NOT EXISTS "formSubmissions" (
  id SERIAL PRIMARY KEY,
  "referenceNumber" VARCHAR(40) NOT NULL UNIQUE,
  "editTokenHash" VARCHAR(128),
  "formType" VARCHAR(64) NOT NULL,
  "formTitle" VARCHAR(255) NOT NULL,
  "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "submitterName" VARCHAR(255),
  "submitterEmail" VARCHAR(320),
  status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'rejected')),
  "payloadJson" TEXT NOT NULL,
  "signatureUrl" VARCHAR(700),
  "linkedEntityType" VARCHAR(64),
  "linkedEntityId" INTEGER,
  "ipHash" VARCHAR(128),
  "submittedAt" TIMESTAMPTZ,
  "reviewedAt" TIMESTAMPTZ,
  "reviewedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "reviewNotes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "formSubmissions_type_status_idx" ON "formSubmissions" ("formType", status);
CREATE INDEX IF NOT EXISTS "formSubmissions_userId_idx" ON "formSubmissions" ("userId");
CREATE INDEX IF NOT EXISTS "formSubmissions_email_idx" ON "formSubmissions" ("submitterEmail");
CREATE INDEX IF NOT EXISTS "formSubmissions_createdAt_idx" ON "formSubmissions" ("createdAt");

CREATE TABLE IF NOT EXISTS "formAttachments" (
  id SERIAL PRIMARY KEY,
  "submissionId" INTEGER REFERENCES "formSubmissions"(id) ON DELETE CASCADE,
  "formType" VARCHAR(64) NOT NULL,
  "fieldName" VARCHAR(100) NOT NULL,
  "originalFilename" VARCHAR(255) NOT NULL,
  "storageKey" VARCHAR(255) NOT NULL UNIQUE,
  url VARCHAR(700) NOT NULL,
  "mimeType" VARCHAR(120) NOT NULL,
  size INTEGER NOT NULL,
  "uploadedBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "ipHash" VARCHAR(128),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS "formAttachments_submissionId_idx" ON "formAttachments" ("submissionId");
CREATE INDEX IF NOT EXISTS "formAttachments_createdAt_idx" ON "formAttachments" ("createdAt");

INSERT INTO "websiteSettings" ("settingKey", "settingValue") VALUES
  ('siteName', 'PTR Alumni Network'),
  ('tagline', 'Inspire, Educate and Empower.'),
  ('contactEmail', 'info@ptr.rw'),
  ('primaryColor', '#0b2347'),
  ('accentColor', '#0098d9')
ON CONFLICT ("settingKey") DO NOTHING;

CREATE TABLE IF NOT EXISTS cohorts (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  "yearRange" VARCHAR(80),
  "hostTtcs" VARCHAR(255),
  description TEXT,
  "startDate" VARCHAR(32),
  "endDate" VARCHAR(32),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'completed', 'archived')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stakeholder_categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isVisible" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stakeholders (
  id SERIAL PRIMARY KEY,
  "categoryId" INTEGER REFERENCES stakeholder_categories(id) ON DELETE SET NULL,
  "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "fullName" VARCHAR(255) NOT NULL,
  position VARCHAR(255),
  organization VARCHAR(255),
  district VARCHAR(120),
  email VARCHAR(320),
  phone VARCHAR(64),
  "photoUrl" VARCHAR(700),
  bio TEXT,
  achievements TEXT,
  expertise TEXT,
  "appointmentPeriod" VARCHAR(120),
  "publicVisible" INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'unpublished', 'archived')),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "archivedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS stakeholders_cat_idx ON stakeholders ("categoryId", status, "displayOrder");

CREATE TABLE IF NOT EXISTS mentorship_assignments (
  id SERIAL PRIMARY KEY,
  "mentorId" INTEGER NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  "residentTeacherId" INTEGER NOT NULL REFERENCES resident_teachers(id) ON DELETE CASCADE,
  "schoolName" VARCHAR(255),
  cohort VARCHAR(80),
  "focusArea" VARCHAR(255),
  "activitiesNotes" TEXT,
  achievements TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  "assignedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS mentorship_mentor_idx ON mentorship_assignments ("mentorId");
CREATE INDEX IF NOT EXISTS mentorship_resident_idx ON mentorship_assignments ("residentTeacherId");

ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS position VARCHAR(255);
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS district VARCHAR(120);
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS "schoolName" VARCHAR(255);
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS expertise TEXT;
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS achievements TEXT;
ALTER TABLE coordinators ADD COLUMN IF NOT EXISTS "appointmentPeriod" VARCHAR(120);

ALTER TABLE mentors ADD COLUMN IF NOT EXISTS "userId" INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS position VARCHAR(255);
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS district VARCHAR(120);
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS "schoolName" VARCHAR(255);
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS expertise TEXT;
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS achievements TEXT;
ALTER TABLE mentors ADD COLUMN IF NOT EXISTS "appointmentPeriod" VARCHAR(120);

ALTER TABLE "mediaAssets" ADD COLUMN IF NOT EXISTS folder VARCHAR(80) NOT NULL DEFAULT 'General';
ALTER TABLE "mediaAssets" ADD COLUMN IF NOT EXISTS title VARCHAR(255);
ALTER TABLE "mediaAssets" ADD COLUMN IF NOT EXISTS caption TEXT;
ALTER TABLE "mediaAssets" ADD COLUMN IF NOT EXISTS "assignedPage" VARCHAR(80);
ALTER TABLE "mediaAssets" ADD COLUMN IF NOT EXISTS "focalPoint" VARCHAR(32) NOT NULL DEFAULT 'center';

DO $$
DECLARE
  cname text;
BEGIN
  FOR cname IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'users'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE 'ALTER TABLE users DROP CONSTRAINT IF EXISTS ' || quote_ident(cname);
  END LOOP;
  ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'coordinator', 'mentor', 'editor', 'admin', 'super_admin'));

  FOR cname IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'coordinators'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE 'ALTER TABLE coordinators DROP CONSTRAINT IF EXISTS ' || quote_ident(cname);
  END LOOP;
  ALTER TABLE coordinators ADD CONSTRAINT coordinators_status_check CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'unpublished', 'archived'));

  FOR cname IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'mentors'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE 'ALTER TABLE mentors DROP CONSTRAINT IF EXISTS ' || quote_ident(cname);
  END LOOP;
  ALTER TABLE mentors ADD CONSTRAINT mentors_status_check CHECK (status IN ('draft', 'pending_review', 'approved', 'published', 'unpublished', 'archived'));
END $$;

INSERT INTO cohorts (name, "yearRange", "hostTtcs", description, "startDate", "endDate", status)
VALUES (
  'Cohort 1 (2023–2024)',
  '2023 – 2024',
  'TTC Save & TTC de la Salle Byumba',
  'Inaugural 100 Primary Teacher Residents across 17 demonstration model schools in Rwanda.',
  '2023-10-04',
  '2024-08-05',
  'active'
)
ON CONFLICT (name) DO NOTHING;

INSERT INTO stakeholder_categories (slug, name, description, "displayOrder", "isVisible") VALUES
  ('program-leadership', 'Program Leadership', 'Executive & national program leadership guiding PTRP.', 1, 1),
  ('school-leaders', 'School Leaders', 'Principals and school leadership champions at host schools.', 2, 1),
  ('headteachers', 'Headteachers', 'Headteachers hosting 60% guided teaching practicums.', 3, 1),
  ('partner-representatives', 'Partner Representatives', 'Institutional focal points across MINEDUC, REB, FSU, IEE, B2R, and Rainwater.', 4, 1),
  ('program-facilitators', 'Program Facilitators', 'TTC tutors and pedagogy/English/ICT workshop facilitators.', 5, 1),
  ('education-specialists', 'Education Specialists', 'Curriculum, CBC assessment, and instructional specialists.', 6, 1)
ON CONFLICT (slug) DO NOTHING;
`;

export async function ensureNeonSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = getPool()
      .query(NEON_SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        schemaPromise = null;
        throw err;
      });
  }
  return schemaPromise;
}
