# PTRP MySQL database

The application has two database consumers: the PHP API (`api/index.php`) and
the optional Node/Drizzle scaffold (`server/db.ts`). Both can read the same
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` environment
variables. `DATABASE_URL` is an optional MySQL URL override.

## Fresh XAMPP install

1. Start Apache and MySQL in the XAMPP Control Panel.
2. Copy `.env.example` to `.env`. The defaults match a typical local XAMPP
   database (`127.0.0.1:3306`, database `ptrp`, user `root`, empty password);
   change `DB_PASSWORD` if your MySQL root account has a password. Keep the
   optional `DATABASE_URL` empty unless you intentionally want to override the
   shared `DB_*` values.
3. Import `database/full_database.sql` in phpMyAdmin, or run:

   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -p < database\full_database.sql
   ```

   The schema creates/selects `ptrp`. If MySQL root has no password, omit `-p`.
4. Import `database/initial_setup.sql` in phpMyAdmin (with `ptrp` selected), or
   run:

   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -p ptrp < database\initial_setup.sql
   ```

5. PHP does not automatically load `.env`. The checked-in
   `config.php.example` delegates to `deploy/runtime-config.php`, which reads
   process environment variables. For XAMPP, expose the `DB_*` values and a
   `MANUS_JWT_SECRET` of at least 32 characters to Apache (for example with
   `SetEnv` directives in the active Apache virtual-host/directory
   configuration), then restart Apache. For the default `C:\xampp\htdocs\PTRP`
   deployment, a directory configuration can look like:

   ```apache
   <Directory "C:/xampp/htdocs/PTRP">
       SetEnv DB_HOST 127.0.0.1
       SetEnv DB_PORT 3306
       SetEnv DB_NAME ptrp
       SetEnv DB_USER root
       SetEnv DB_PASSWORD ""
       SetEnv BASE_PATH /PTRP
       SetEnv UPLOAD_DIR "C:/xampp/htdocs/PTRP/uploads"
       SetEnv MANUS_JWT_SECRET "replace-with-a-random-secret-at-least-32-characters"
   </Directory>
   ```

   Replace the password and secret as appropriate; never put secrets in
   frontend files or commit them. Enable the Apache `mod_env` module if needed.
   The Node server loads `.env` via `dotenv`.
6. Open `database/verification.sql` in phpMyAdmin and run it against `ptrp`.
   All expected tables should say `PRESENT`. Review the returned column,
   index, and foreign-key metadata.
7. For the PHP API, ensure a `config.php` exists at the project root and
   contains only `return require __DIR__ . '/deploy/runtime-config.php';` (or
   copy `config.php.example` to `config.php`). `config.php` is ignored by Git.

The SQL scripts are safe to run on a **new, empty** database. They use
`CREATE TABLE IF NOT EXISTS` and `INSERT IGNORE`, but are not a replacement for
a verified backup or a migration plan for an existing database.

## Initial super administrator

The schema supports `user`, `editor`, `admin`, and `super_admin`. Fresh schema
imports include the role. For an existing database, apply
`database/migrations/20261130_super_admin_role.sql` first (the PHP API also
upgrades this enum on startup).

No administrator or default password is created by the SQL setup. To create or
promote the explicitly intended account, use the CLI initializer. It reads the
email and password from the current process environment, hashes new passwords
with PHP `password_hash(..., PASSWORD_DEFAULT)`, never displays or stores the
plaintext, and does not change the password if the matching account already
exists. Example PowerShell session:

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "3306"
$env:DB_NAME = "ptrp"
$env:DB_USER = "root"
$env:DB_PASSWORD = "" # Set this to your local MySQL password, if configured.
$env:PTRP_INITIAL_ADMIN_EMAIL = Read-Host "Super administrator email"
$secret = Read-Host "Initial password" -AsSecureString
$passwordPointer = [IntPtr]::Zero
try {
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $env:PTRP_INITIAL_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    & C:\xampp\php\php.exe database\initialize_super_admin.php
    if ($LASTEXITCODE -ne 0) { throw "Super-administrator initialization failed." }
}
finally {
    Remove-Item Env:\PTRP_INITIAL_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:\PTRP_INITIAL_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:\PTRP_INITIAL_ADMIN_NAME -ErrorAction SilentlyContinue
    Remove-Item Env:\DB_HOST, Env:\DB_PORT, Env:\DB_NAME, Env:\DB_USER, Env:\DB_PASSWORD -ErrorAction SilentlyContinue
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
}
```

The initializer is idempotent and preserves the existing password on reruns.
Use a unique, strong password and change it immediately after first login if
the initial credential was temporary. Do not put credentials in SQL, source
files, command-line arguments, `.env.example`, or documentation.

## Reconstructed table inventory

The schema-only export contains the 23 tables found in `database/ptrp.sql`,
the migration history, and PHP/Drizzle source queries:

| Tables | Purpose |
| --- | --- |
| `users` | Local accounts, login identifiers, password hashes, role, account status/type, reset tokens, and sign-in timestamps. |
| `siteContent`, `websiteSettings`, `navigationItems`, `pageBanners` | Managed site pages, settings, navigation, and page headers. |
| `mediaAssets` | Uploaded asset metadata and ownership. |
| `schools`, `teachers`, `alumni` | School directory and related teacher/alumni records. |
| `newsArticles`, `galleryItems`, `bestPractices` | Public news, gallery, and teaching-practice content. |
| `coordinators`, `mentors` | Program team profiles. |
| `resident_teachers`, `resident_best_practices` | Resident-teacher submissions/profiles and associated practices. |
| `admin_activity_logs`, `notifications`, `page_views` | Administrative audit trail, notification inbox, and page analytics. |
| `social_accounts`, `social_posts`, `social_sync_logs` | Social integrations, imported posts, and synchronization history. |
| `contactMessages` | Contact submissions and mail-delivery state. |

Important foreign keys are declared in SQL: content/media/user ownership points
to `users`; school assignments point to `schools`; resident practices point to
`resident_teachers`; social posts and sync logs point to `social_accounts`;
and navigation items may have a parent navigation item. The definitions include
the source schema's primary/unique keys, indexes, nullability, defaults,
auto-increment values, and delete rules, plus a composite user-role/status/type
index for the account-management filters.

No views, triggers, or stored procedures are required or defined by the
application source or migration history. Uploaded files and OAuth/API secrets
are external to MySQL and must be backed up/configured separately.

## Data and migrations

No previous database backup, CSV export, or data dump separate from the
application's SQL seed file was found during the audit. Consequently,
`full_database.sql` contains DDL only. `initial_setup.sql` adds only essential
branding and navigation settings; it creates no users, resident teachers,
schools, marks, transactions, placeholder mentors, or historical content.

The existing `database/ptrp.sql` combines schema with curated school, news,
gallery, program-team, and profile inserts. It is not a lossless backup of the
old database and is intentionally not imported by the fresh-install
instructions. Existing SQL migrations remain available for upgrading a legacy
installation; review `database/migrations/` and take a verified backup before
applying any migration. Do not run content-import migrations on a fresh install
unless those records are explicitly wanted and verified.

## Connection and verification notes

- The PHP API uses PDO prepared statements and the variables read by
  `deploy/runtime-config.php`. Keep `DB_SSL_CA` configured for providers that
  require verified TLS.
- The Node/Drizzle connection derives its MySQL URL from the same `DB_*`
  variables when `DATABASE_URL` is empty. The direct URL takes precedence when
  supplied.
- The schema includes all fields used by PHP auth and administration,
  including `username`, `passwordHash`, `resetToken`, `resetTokenExpires`,
  `account_status`, and `account_type`; roles include `super_admin`.
- Run `database/verification.sql` after import. It lists missing tables and
  returns the exact column/index/foreign-key metadata for manual verification.
- To check API readiness, open `/api/health`; this endpoint performs a
  database connection check. Then exercise registration/login, admin user
  management, CMS/media, resident-teacher submissions, contact inbox, social
  sync (with authorized provider credentials), and analytics against the
  configured local database.

The repository does not include credentials for external OAuth/social APIs or
SMTP. Those integrations remain disabled until authorized backend-only
secrets are configured.
