# Deployment Guide - PTR ALUMNI NETWORK

The primary production deployment runs natively on **Vercel (Static React SPA + Node.js Serverless API) + Neon PostgreSQL**, eliminating the need for a separate PHP or MySQL server. Legacy PHP/MySQL deployment instructions for cPanel, Render, and Docker remain archived below and in `legacy-php/api/`.

---

## 0. Vercel + Neon PostgreSQL (Recommended Primary Deployment)

### Required Vercel Environment Variables
In **Vercel → Project Settings → Environment Variables**, configure:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Your Neon PostgreSQL pooled connection string (`postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require`) |
| `JWT_SECRET` | Random 64-hex (minimum 32-char) secret for HS256 session cookies (`ptrp_session`) |

Never set database credentials or `JWT_SECRET` as `VITE_*` variables or commit `.env` to Git.

### How Routing & Uploads Work on Vercel
- `vercel.json` builds the React frontend (`dist/public`) and routes `/api/*` and `/uploads/*` directly to the Vercel Node.js Serverless Function [`api/index.ts`](./api/index.ts) backed by [`server/neon/app.ts`](./server/neon/app.ts).
- All 29 PTRP tables plus binary file uploads (`"mediaBlobs"`) live persistently in Neon PostgreSQL (`database/neon_schema.sql`), automatically verified once per cold start via `ensureNeonSchema()`.
- To initialize or re-seed a fresh Neon PostgreSQL database from your workstation:
  ```bash
  # Put DATABASE_URL and JWT_SECRET in gitignored .env, then run:
  PTRP_INITIAL_ADMIN_EMAIL=ptrpresidenteachers100@gmail.com PTRP_INITIAL_ADMIN_PASSWORD='<secure-password>' pnpm db:seed:neon
  ```
- Verify after deployment:
  - `GET https://<your-vercel-domain>/api/health` → `{"status":"ok","database":"connected","provider":"neon-postgresql"}`
  - Sign in at `/portal` with the administrator account and confirm `/admin`, `/residents`, `/practices`, `/resident-portal`, and `/uploads/*` load cleanly.

---

## 1. Prerequisites

| Requirement | Minimum |
| --- | --- |
| PHP | 8.1 with `pdo_mysql`, `fileinfo`, `mbstring`, `allow_url_fopen` |
| MySQL / MariaDB | MySQL 8+ or MariaDB 10.4+ |
| Apache | 2.4 with `mod_rewrite` and `AllowOverride All` (or Nginx equivalent) |
| Node.js | 22 (build time only) |
| pnpm | 10.18.0 (build time only) |
| Initial administrator | Register an account and promote it with trusted database access |

---

## 2. Render.com (recommended deployment)

The repository includes [`render.yaml`](./render.yaml), [`Dockerfile.api`](./Dockerfile.api), and a MySQL initialization image. The Blueprint defines three separate services:

1. `ptrp-mysql`: private MySQL 8 Docker service with a persistent disk mounted at `/var/lib/mysql`.
2. `ptrp-api`: PHP 8.3 + Apache Docker web service with a persistent uploads disk mounted at `/var/data`.
3. `ptrp-frontend`: Vite-built Render Static Site with SPA fallback and a build-time API URL reference.

Persistent disks require a paid Render plan. The included MySQL service is self-managed and its disk is not a substitute for off-site database backups. For a managed MySQL database, provision it with an external provider and configure the API's `DB_*` environment variables instead.

### 2.1 Create the services

1. Push the verified deployment branch to GitHub. In the Render Dashboard, choose **New → Blueprint**, connect `honore63/PTR-Program`, and select branch `main`.
2. Review the services and environment variables from `render.yaml`, then apply the Blueprint. It creates the database, API, and frontend together; references ensure the private database and API are available to dependent services. If creating services manually instead, create the MySQL service first, then the API, then the static site.
3. Keep the generated `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and `MANUS_JWT_SECRET` secret. Do not copy them into the repository, frontend variables, screenshots, or support requests.
4. Wait for the database, API, and frontend deploys. The MySQL image imports `database/full_database.sql` and `database/initial_setup.sql` only the first time its data directory is initialized; later deploys preserve the persistent database disk.
5. In **ptrp-api → Settings → Environment**, set `ALLOWED_ORIGINS` to the exact frontend origin (for example `https://ptrp-frontend.onrender.com`). If you attach a custom frontend domain, add that exact `https://` origin too. Do not include paths or a trailing slash.
6. If using a custom API domain, set `PUBLIC_API_URL` to its HTTPS origin and add `VITE_API_BASE_URL=https://<api-domain>/api/` to the static site's environment. The build uses this override when present; otherwise, the Blueprint wires the API hostname into the frontend build. Keep `ALLOWED_ORIGINS` in sync. The default `COOKIE_SAMESITE=Lax` works for the generated Render domains and custom domains under the same registrable domain; if the frontend and API are on different registrable domains, use `COOKIE_SAMESITE=None` with HTTPS on both.
7. Configure SMTP only when authorized credentials are available. Set `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL` on `ptrp-api`; these are backend-only secrets. Social integration credentials are optional and should also be set only on the API service.

### 2.2 Environment variables

The Blueprint creates the primary variables. Configure or verify these in **ptrp-api → Environment**:

| Variable | Value / source |
| --- | --- |
| `DB_HOST` | Private hostname from `ptrp-mysql`, supplied by the Blueprint; use the external provider hostname if using external MySQL |
| `DB_PORT` | `3306`, or the provider's MySQL port |
| `DB_NAME` | `ptrp` |
| `DB_USER` / `DB_PASSWORD` | Dedicated app database user and secret; generated by the Blueprint for its MySQL service |
| `DB_SSL_CA` | Optional path to the MySQL provider's CA certificate file when TLS certificate verification is required |
| `MANUS_JWT_SECRET` | Generated by Render; keep at least 32 characters and backend-only |
| `BASE_PATH` | `/` |
| `ALLOWED_ORIGINS` | Comma-separated exact frontend origins, including `https://` |
| `UPLOAD_DIR` | `/var/data/uploads`; keep the API disk mounted at `/var/data` |
| `COOKIE_SAMESITE` | `Lax` |
| `APP_ENV` | `production` |
| `PUBLIC_API_URL` | Optional; set to the API's HTTPS origin when using a custom API domain |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_ENCRYPTION` | Optional SMTP provider; the API defaults to Gmail / 587 / TLS |
| `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` | Authorized SMTP sender credentials; backend secrets only |

The frontend's `VITE_API_BASE_URL` is generated during the static build from the `ptrp-api` service reference. Never set database, JWT, SMTP, or other private credentials as `VITE_*` variables: Vite publishes those values in browser JavaScript.

If connecting an external managed MySQL database, create a MySQL 8-compatible `ptrp` database and dedicated least-privilege app user, restrict database ingress to Render's permitted outbound addresses or a private connection, and configure the provider's TLS CA. Before applying the Blueprint, remove the `ptrp-mysql` service and `ptrp-database` environment group, remove the API's `fromGroup` and `DB_HOST` service reference, then configure the API variables like this:

```yaml
      - key: DB_HOST
        sync: false
      - key: DB_PORT
        value: "3306"
      - key: DB_NAME
        value: ptrp
      - key: DB_USER
        sync: false
      - key: DB_PASSWORD
        sync: false
      - key: DB_SSL_CA
        value: /etc/secrets/mysql-ca.pem
```

Set the `sync: false` values in Render's protected service environment and upload the provider CA certificate as an API **Secret File** at the configured path. Never put credentials or private keys in the Blueprint or GitHub. Render's managed PostgreSQL is not compatible with this PHP API.

### 2.3 Database bootstrap, upgrades, and migrations

- **New Blueprint database:** MySQL initializes `ptrp` from `database/full_database.sql` and `database/initial_setup.sql` on an empty persistent disk. This installs the complete schema and essential site configuration only; it creates no administrator or historical content records. The initial import runs only on an empty data directory.
- **Existing database:** take and verify an off-service backup first. Do not re-import `ptrp.sql` into a live database. From the API service's Shell/SSH session, run the unapplied migrations individually with the migration runner. For a legacy installation, the normal upgrade sequence is:

```sh
php /usr/local/bin/ptrp-migrate 20261105_website_cms.sql
php /usr/local/bin/ptrp-migrate 20261105_contact_messages.sql
php /usr/local/bin/ptrp-migrate 20261106_feature_honore_tuyishime.sql
php /usr/local/bin/ptrp-migrate 20261106_sync_public_content.sql
php /usr/local/bin/ptrp-migrate 20261106_editor_member_roles.sql
php /usr/local/bin/ptrp-migrate 20261106_admin_notifications.sql
php /usr/local/bin/ptrp-migrate 20261107_page_analytics.sql
php /usr/local/bin/ptrp-migrate 20261108_username_login.sql
```

  Run only migrations not already applied. For databases that already contain resident profiles, `20261106_sync_public_content.sql` expects the resident-teacher schema and Honore profile to exist; apply the preceding migrations first. `20261108_username_login.sql` adds the username column/index and assigns `Resistant` only to the matching existing admin account. For a fresh install, run or re-run this migration after promoting the intended admin so that account already has the `admin` role. Confirm the result with `SELECT id, email, username, role FROM users WHERE LOWER(email) = LOWER('ptrpresidenteachers100@gmail.com');`. These content migrations are deliberately manual; deployments do not automatically run them (the API only performs its existing `users`-table compatibility checks at startup). Review each SQL file and back up immediately before applying it.
- **Administrator setup:** register the intended administrator through `/portal`, then use Render Shell/SSH to connect to the private MySQL service, run `mysql -u root -p ptrp`, and promote that exact email with `UPDATE users SET role = 'admin' WHERE email = 'your-admin@example.com';`. Enter the root password from the MySQL service's secret environment when prompted, verify exactly one intended row changed, then, if it is the account targeted by `20261108_username_login.sql`, run or re-run that migration and verify the username before trying it. Sign in through `/portal` with the account email or assigned username and password. Never use a default or shared admin password.
- **Backups:** schedule `mysqldump --single-transaction` to storage outside Render and independently back up `/var/data/uploads`. Render disk persistence protects files across deploys, not against loss or corruption. Test restoring both the database and uploaded files.

### 2.4 Deployment verification

Do not treat a successful build as a production test. After deployment, verify:

1. Open the Render Static Site URL and directly refresh `/`, `/residents`, `/news`, `/gallery`, `/network`, and `/portal`; the static rewrite should return the SPA.
2. Request `https://<api-host>/api/health`; it must report a healthy database connection. A failing health check means the API is not ready.
3. Check `SELECT COUNT(*) FROM schools;` (expected 17) and confirm the three named migration news slugs, 11 gallery records, and Honore's row without duplicates.
4. Sign in through `/portal` with the provisioned administrator's email or assigned username and password. If username login is intended, confirm the username migration was applied and the account row has a username. Register a test resident, approve it, and verify it appears in the public directory. Test administrator login and profile editing.
5. Create or edit news, gallery, and school entries in Admin Portal and confirm the published changes appear publicly after refresh.
6. Upload a test image/document, verify it loads from the API host, redeploy the API, and verify the same URL still works.
7. Test desktop and mobile layouts and inspect browser/network errors. Verify HTTPS, the secure authentication cookie, and CORS behavior from the actual frontend origin.
8. Test contact-email delivery only after authorized SMTP credentials are configured. The contact inbox can retain messages when SMTP is unavailable.

No Render deployment or production URL is claimed as live until these steps have actually been run against the deployed services.

---

## 3. Database setup (manual hosting)

1. Create the database and a least-privilege user:

```sql
CREATE DATABASE IF NOT EXISTS ptrp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ptrp'@'%' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_RANDOM_PASSWORD';
GRANT ALL PRIVILEGES ON ptrp.* TO 'ptrp'@'%';
FLUSH PRIVILEGES;
```

2. Import the schema and essential site configuration:

```bash
# Import the full schema with a database administrator account.
mysql -u root -p < database/full_database.sql
# The application user can load configuration after the schema exists.
mysql -u ptrp -p ptrp < database/initial_setup.sql
```

The schema is idempotent (`CREATE TABLE IF NOT EXISTS`) and creates all application tables, indexes, and foreign keys. `database/initial_setup.sql` adds only default site settings and navigation.

It does not create an administrator account. Register the intended administrator at `/portal`, then promote that exact account using a trusted database session:

```sql
UPDATE users SET role = 'admin', account_type = 'admin' WHERE email = 'your-admin@example.com';
```

Replace the example address and verify the affected row. Never grant admin based on an unverified email or account-registration order.

For databases created by older revisions, audit any existing administrator accounts, replace previously shared or reused passwords, and invalidate sessions before public deployment. Re-importing the updated schema does not alter existing user records.

3. Verify:

```sql
USE ptrp;
SHOW TABLES;
```

Expected tables include `users`, `siteContent`, `mediaAssets`, `schools`, `teachers`, `alumni`, `newsArticles`, `galleryItems`, `bestPractices`, and `contactMessages`.

For an existing database, take a fresh backup and apply `database/migrations/20261105_contact_messages.sql`. This creates the message inbox without replacing existing tables or content. Do not skip the backup.
To publish the featured Honore Tuyishime resident-teacher profile on an existing installation, back up the database and apply `database/migrations/20261106_feature_honore_tuyishime.sql`. The supplied portrait is bundled with the frontend as `client/public/honore-tuyishime.png`; administrators can replace it from the Resident Teachers editor.
To sync the published news archive and gallery photos with the Admin Portal, and mark Honore's resident profile as an alumni-network member, back up the database and apply `database/migrations/20261106_sync_public_content.sql`. The migration inserts missing records only; it does not overwrite existing administrator edits or import the old placeholder alumni profiles.

---

## 4. Configuration

### 4.1 PHP configuration

Copy the environment-backed template if a local `config.php` is needed:

```bash
cp config.php.example config.php
```

`config.php.example` loads `deploy/runtime-config.php`; it contains no
credentials. Set these server-side environment variables (or configure them
in the hosting provider's secret environment):

| Variable | Value |
| --- | --- |
| `DB_HOST` | MySQL host (e.g. `127.0.0.1` or the managed DB hostname) |
| `DB_PORT` | `3306` |
| `DB_NAME` | `ptrp` |
| `DB_USER` / `DB_PASSWORD` | Database user and password |
| `DB_SSL_CA` | Optional verified TLS CA path |
| `BASE_PATH` | URL base path (`/` for a domain root, `/PTRP` for a subfolder) |
| `MANUS_JWT_SECRET` | HS256 signing secret, at least 32 cryptographically random characters |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_ENCRYPTION` | SMTP host and transport settings |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | Authorized server-side SMTP credentials |
| `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME` | Optional verified sender identity |

`config.php` is gitignored and must never be committed.
Set `MANUS_JWT_SECRET` to at least 32 cryptographically random characters. Older deployments must replace any sample signing secret and invalidate existing sessions. PHP does not load `.env` automatically; XAMPP users must expose the variables to Apache (see `database/README.md`).

The deployed PHP API uses email/password authentication and does not require an OAuth callback. Manus OAuth settings are used only by the separate Node scaffold.

Contact submissions are delivered to `ptrpresidenteachers100@gmail.com`. For Gmail SMTP, enable 2-Step Verification and use an app password for `SMTP_PASSWORD`; standard account passwords may not work. Store credentials only in the hosting-provider secret settings or protected server environment. Never expose them in frontend code or `VITE_*` variables. The API stores each valid message before attempting delivery, so an SMTP outage is visible in the Admin Portal inbox and administrators can retry after fixing configuration. A successful response means the SMTP server accepted the message, not that the recipient mailbox confirmed delivery.

---

## 5. Build the frontend

```bash
corepack enable
pnpm install --frozen-lockfile
```

Choose the base path that matches `base_path` in `config.php`:

```bash
# Domain root (base_path = /)
pnpm exec vite build --base=/ --outDir dist/public --emptyOutDir

# Subfolder (base_path = /PTRP)
pnpm build:static
```

The XAMPP asset-path rewrite is enabled only for the `/PTRP/` Vite base. Root deployments preserve the `/storage/` and `/manus-storage/` public asset paths; the rewrite does not depend on Render-specific build environment variables.

---

## 6. Deploy files

Upload to the document root that serves your domain:

```
document-root/
├── .htaccess
├── index.html
├── assets/
├── about/, news/, ...   (generated route folders)
├── api/
│   └── index.php
├── config.php
├── manus-storage/
├── partners/
├── resources/
└── uploads/            (writable by PHP)
```

Steps:

1. Upload the contents of `dist/public` (or `PTRP/`).
2. Upload the `api/` folder and root `.htaccess`.
3. Upload your configured `config.php`.
4. Create `uploads/`, copy `uploads/.htaccess` into it, and grant the PHP service account write access.
5. Ensure `config.php` is not world-readable.

### 6.1 Nginx (alternative to Apache)

If your host uses Nginx, apply the equivalent of `.htaccess`:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
location ^~ /api/ {
    try_files $uri /api/index.php?$query_string;
}
location ^~ /manus-storage/ {
    try_files $uri /api/index.php?$query_string;
}
location = /config.php { deny all; }
```

---

## 6a. Vercel frontend + cPanel/shared-hosting PHP API

Vercel only hosts the static React build. It cannot run `api/index.php` or MySQL, so
without a backend every `/api/*` request returns **405** (POST) or the homepage HTML (GET).
`middleware.ts` forwards `/api/*` and `/uploads/*` from Vercel to the PHP host, so the
session cookie stays on the Vercel domain.

1. **Create the database (cPanel → MySQL Databases).** Add a database and a user with all privileges.
2. **Import your data (phpMyAdmin).** Import your XAMPP export (phpMyAdmin → Export → SQL), or
   `database/full_database.sql` and `database/initial_setup.sql` for a new empty site. Apply only required migration files to an existing site.
3. **Upload the API to the domain or subdomain root** (e.g. `https://api.example.com`):
   - `api/` → `public_html/api/`
   - `deploy/api.htaccess` → `public_html/.htaccess`
   - `uploads/.htaccess` → `public_html/uploads/.htaccess`
4. **Configure it.** Copy `deploy/shared-hosting/config.php.example` to `public_html/config.php`.
   Fill in the database details and a long random `manus_jwt_secret`, and keep
   `'base_path' => ''` and `'allowed_origins' => ['https://ptrprogram.vercel.app']`.
5. **Check the API.** `https://api.example.com/api/health` must return
   `{"status":"ok","database":"connected"}`.
6. **Point Vercel at it.** Vercel → Project → Settings → Environment Variables → add
   `PTRP_BACKEND_URL` = `https://api.example.com` (no trailing `/api`) and
   `PTRP_PROXY_SECRET` = the same 32+ character value as `proxy_secret` in `config.php`, then redeploy.
   `https://ptrprogram.vercel.app/api/health` should now return the same JSON.

Use HTTPS on the PHP host. Free hosts that put a JavaScript "browser check" in front of every
request (e.g. InfinityFree) block Vercel's server-side requests and will not work.

## 7. Docker deployment (single container / local testing)

The included `Dockerfile` builds the frontend and runs Apache + PHP in one container. MySQL is provided by the `db` service in `docker-compose.yml`.

```bash
# Local / test
cp .env.example .env
# Set MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD, and MANUS_JWT_SECRET in .env before starting.
docker compose up --build
# App: http://localhost:8080
```

For other Docker-capable hosts, use the single-container image or adapt the configuration to the provider. Render uses the separate services described above. Set these environment variables:

```
DB_HOST=<managed mysql host>
DB_PORT=3306
DB_NAME=ptrp
DB_USER=<user>
DB_PASSWORD=<password>
BASE_PATH=/
MANUS_JWT_SECRET=...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_ENCRYPTION=tls
SMTP_USERNAME=<authorized sending account>
SMTP_PASSWORD=<SMTP/app password>
SMTP_FROM_EMAIL=<optional verified sender; defaults to SMTP_USERNAME>
SMTP_FROM_NAME=PTR Alumni Network
```

The container generates `config.php` from these variables on startup and imports nothing automatically - import `database/full_database.sql` and `database/initial_setup.sql` into the managed database first.
For local Docker Compose, set the SMTP variables in `.env` before starting the container. Gmail requires 2-Step Verification and an app password; configure these values as protected deployment secrets in production. Never put SMTP credentials in frontend or `VITE_*` variables.

---

## 8. Production testing checklist

- [ ] `GET /api/auth/me` returns `null` (200) when signed out.
- [ ] Sign in through `/portal` or `/admin` redirects back successfully.
- [ ] `/admin` shows the dashboard after sign-in with the administrator account.
- [ ] Create a school, teacher, alumni record, news article, gallery item, and best practice; confirm they persist after reload.
- [ ] Upload an image through the admin media library; confirm it appears under `/uploads/`.
- [ ] Publish a news article; confirm it appears on `/news`.
- [ ] Open `/`, `/about`, `/network`, `/gallery`, `/resources`, `/contact` on desktop and mobile widths.
- [ ] Submit a contact message using authorized SMTP credentials; confirm it appears in the Admin Portal inbox and that the SMTP server accepts delivery to `ptrpresidenteachers100@gmail.com`. Confirm mailbox receipt separately.
- [ ] With SMTP unavailable, submit a contact message and verify the form reports email failure while the message remains available in the Admin Portal; restore SMTP and retry it from the inbox.
- [ ] Verify unauthenticated requests to `/api/admin/contact-messages` are rejected and duplicate submission IDs do not create or resend messages.
- [ ] Verify HTTPS is active and the session cookie is marked `Secure`.
- [ ] Confirm `config.php` returns 403/404 when requested directly.

---

## 9. Backups

```bash
mysqldump -u ptrp -p --single-transaction ptrp > ptrp-$(date +%Y%m%d).sql
tar -czf uploads-$(date +%Y%m%d).tar.gz uploads/
```

Store backups outside the web root.

---

## 10. Troubleshooting

See the **Troubleshooting** section of `README.md`.

If `/api/health` or database-backed endpoints return an error, open the API service's Render **Events** and **Logs**, then check the MySQL service is live and listening on port `3306`. Verify the API's `DB_HOST` is the MySQL service's internal hostname (not `localhost`), `DB_PORT` is `3306`, and `DB_NAME`, `DB_USER`, and `DB_PASSWORD` match the database service. Keep the existing persistent disk; do not delete or recreate it to retry initialization. If the MySQL logs report an initialization SQL error, fix the reported migration/bootstrap issue and apply only the missing schema changes after taking a backup.

The health endpoint returns HTTP `503` with a safe JSON error when MySQL is unavailable. Detailed connection errors belong in the API service logs, not in public responses. An empty `websiteSettings` table is supported: `/api/settings` returns the built-in public branding defaults until administrators configure overrides.
