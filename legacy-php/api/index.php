<?php
declare(strict_types=1);

final class ApiError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

require_once __DIR__ . '/smtp.php';

function respond(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function config(): array
{
    static $config;
    if ($config === null) {
        $configPath = dirname(__DIR__) . '/config.php';
        if (!is_file($configPath)) {
            $configPath = dirname(__DIR__) . '/config.php.example';
        }
        if (!is_file($configPath)) {
            throw new ApiError(503, 'Configuration file missing. Please create config.php.');
        }
        $config = require $configPath;
    }
    return $config;
}

function database(): PDO
{
    static $pdo;
    if (!$pdo) {
        $settings = config();
        $dbHost = trim((string) ($settings['db_host'] ?? ''));
        $dbUser = trim((string) ($settings['db_user'] ?? ''));
        $dbPassword = (string) ($settings['db_password'] ?? '');
        $dbName = trim((string) ($settings['db_name'] ?? ''));
        if ($dbHost === '' || $dbUser === '' || $dbName === '') {
            throw new RuntimeException('Database configuration is incomplete: DB_HOST, DB_NAME, and DB_USER must be configured.');
        }
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $dbHost, (int) ($settings['db_port'] ?? 3306), $dbName);
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ];
        if (!empty($settings['db_ssl_ca'])) {
            if (!is_file($settings['db_ssl_ca'])) {
                throw new RuntimeException('The configured MySQL TLS CA file does not exist.');
            }
            $options[PDO::MYSQL_ATTR_SSL_CA] = $settings['db_ssl_ca'];
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        }
        $pdo = new PDO($dsn, $dbUser, $dbPassword, $options);
        ensureDatabaseSchema($pdo);
    }
    return $pdo;
}

function ensureDatabaseSchema(PDO $pdo): void
{
    static $migrated = false;
    if ($migrated) return;

    $columns = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
    $roleColumn = $pdo->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch();
    $roleType = strtolower((string) ($roleColumn['Type'] ?? ''));
    if (str_starts_with($roleType, 'enum(') && (!str_contains($roleType, "'editor'") || !str_contains($roleType, "'super_admin'"))) {
        $pdo->exec("ALTER TABLE users MODIFY COLUMN role ENUM('user','editor','admin','super_admin') NOT NULL DEFAULT 'user'");
    }
    if (!in_array('passwordHash', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN passwordHash VARCHAR(255) NULL AFTER email");
    }
    if (!in_array('username', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN username VARCHAR(100) NULL AFTER name");
    }
    if (!in_array('resetToken', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN resetToken VARCHAR(128) NULL AFTER role");
    }
    if (!in_array('resetTokenExpires', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN resetTokenExpires DATETIME NULL AFTER resetToken");
    }
    $pdo->exec("ALTER TABLE users MODIFY COLUMN openId VARCHAR(64) NULL");
    if (!in_array('account_status', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN account_status ENUM('active','inactive') NOT NULL DEFAULT 'active' AFTER role");
    }
    if (!in_array('account_type', $columns, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN account_type ENUM('public','resident_teacher','admin') NOT NULL DEFAULT 'public' AFTER account_status");
    }
    $usernameIndex = $pdo->query("SHOW INDEX FROM users WHERE Key_name = 'users_username_unique'")->fetch();
    if (!$usernameIndex) {
        $pdo->exec("ALTER TABLE users ADD UNIQUE KEY users_username_unique (username)");
    }

    // Ensure websiteSettings table exists
    $settingsTableExisted = (bool) $pdo->query("SHOW TABLES LIKE 'websiteSettings'")->fetch();
    $pdo->exec("CREATE TABLE IF NOT EXISTS `websiteSettings` (
          `settingKey` varchar(100) NOT NULL,
          `settingValue` longtext NOT NULL,
          `updatedBy` int DEFAULT NULL,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`settingKey`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    // Seed default branding only when the table is first created
    if (!$settingsTableExisted) {
        $pdo->exec("INSERT IGNORE INTO `websiteSettings` (`settingKey`, `settingValue`) VALUES
              ('siteName', 'PTR Alumni Network'),
              ('tagline', 'Inspire, Educate and Empower.'),
              ('contactEmail', 'info@ptr.rw'),
              ('primaryColor', '#0b2347'),
              ('accentColor', '#0098d9')");
    }

    // Ensure Interactive A4 Form Submissions & Attachments tables exist
    $pdo->exec("CREATE TABLE IF NOT EXISTS `formSubmissions` (
          `id` int NOT NULL AUTO_INCREMENT,
          `referenceNumber` varchar(40) NOT NULL,
          `editTokenHash` varchar(128) DEFAULT NULL,
          `formType` varchar(64) NOT NULL,
          `formTitle` varchar(255) NOT NULL,
          `userId` int DEFAULT NULL,
          `submitterName` varchar(255) DEFAULT NULL,
          `submitterEmail` varchar(320) DEFAULT NULL,
          `status` enum('draft','submitted','under_review','approved','rejected') NOT NULL DEFAULT 'draft',
          `payloadJson` longtext NOT NULL,
          `signatureUrl` varchar(700) DEFAULT NULL,
          `linkedEntityType` varchar(64) DEFAULT NULL,
          `linkedEntityId` int DEFAULT NULL,
          `ipHash` varchar(128) DEFAULT NULL,
          `submittedAt` datetime DEFAULT NULL,
          `reviewedAt` datetime DEFAULT NULL,
          `reviewedBy` int DEFAULT NULL,
          `reviewNotes` text DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `formSubmissions_referenceNumber_unique` (`referenceNumber`),
          KEY `formSubmissions_type_status_idx` (`formType`, `status`),
          KEY `formSubmissions_userId_idx` (`userId`),
          KEY `formSubmissions_email_idx` (`submitterEmail`),
          KEY `formSubmissions_createdAt_idx` (`createdAt`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS `formAttachments` (
          `id` int NOT NULL AUTO_INCREMENT,
          `submissionId` int DEFAULT NULL,
          `formType` varchar(64) NOT NULL,
          `fieldName` varchar(100) NOT NULL,
          `originalFilename` varchar(255) NOT NULL,
          `storageKey` varchar(255) NOT NULL,
          `url` varchar(700) NOT NULL,
          `mimeType` varchar(120) NOT NULL,
          `size` int NOT NULL,
          `uploadedBy` int DEFAULT NULL,
          `ipHash` varchar(128) DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `formAttachments_storageKey_unique` (`storageKey`),
          KEY `formAttachments_submissionId_idx` (`submissionId`),
          KEY `formAttachments_createdAt_idx` (`createdAt`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS `pageSlides` (
          `id` int NOT NULL AUTO_INCREMENT,
          `pageSlug` varchar(80) NOT NULL,
          `imageUrl` varchar(700) NOT NULL,
          `title` varchar(255) DEFAULT '',
          `caption` varchar(500) DEFAULT '',
          `altText` varchar(255) DEFAULT '',
          `imagePosition` varchar(24) NOT NULL DEFAULT 'center',
          `sortOrder` int NOT NULL DEFAULT 0,
          `isEnabled` tinyint(1) NOT NULL DEFAULT 1,
          `updatedBy` int DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `pageSlides_slug_order_idx` (`pageSlug`, `isEnabled`, `sortOrder`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS `pageAppearance` (
          `slug` varchar(80) NOT NULL,
          `transitionEffect` enum('crossfade','zoom','slide') NOT NULL DEFAULT 'crossfade',
          `intervalMs` int NOT NULL DEFAULT 6500,
          `overlayOpacity` decimal(3,2) NOT NULL DEFAULT 0.72,
          `glassBlurPx` int NOT NULL DEFAULT 18,
          `themePreset` enum('navy-institutional','slate-editorial','teal-modern','warm-academic') NOT NULL DEFAULT 'navy-institutional',
          `updatedBy` int DEFAULT NULL,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`slug`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    // Expand social_accounts & social_posts safely for rich archive & manual URL import
    try {
        if ($pdo->query("SHOW TABLES LIKE 'social_accounts'")->fetch()) {
            $saCols = $pdo->query("SHOW COLUMNS FROM social_accounts")->fetchAll(PDO::FETCH_COLUMN);
            if (!in_array('syncSchedule', $saCols, true)) {
                $pdo->exec("ALTER TABLE social_accounts ADD COLUMN `syncSchedule` ENUM('manual','hourly','daily','weekly') NOT NULL DEFAULT 'daily' AFTER `status`");
            }
            $saPlatformCol = $pdo->query("SHOW COLUMNS FROM social_accounts LIKE 'platform'")->fetch();
            $saPlatformType = strtolower((string) ($saPlatformCol['Type'] ?? ''));
            if (str_starts_with($saPlatformType, 'enum(') && !str_contains($saPlatformType, "'website'")) {
                $pdo->exec("ALTER TABLE social_accounts MODIFY COLUMN `platform` ENUM('facebook','instagram','youtube','tiktok','x','website') NOT NULL");
            }
        }
        if ($pdo->query("SHOW TABLES LIKE 'social_posts'")->fetch()) {
            $spCols = $pdo->query("SHOW COLUMNS FROM social_posts")->fetchAll(PDO::FETCH_COLUMN);
            $spPlatformCol = $pdo->query("SHOW COLUMNS FROM social_posts LIKE 'platform'")->fetch();
            $spPlatformType = strtolower((string) ($spPlatformCol['Type'] ?? ''));
            if (str_starts_with($spPlatformType, 'enum(') && !str_contains($spPlatformType, "'website'")) {
                $pdo->exec("ALTER TABLE social_posts MODIFY COLUMN `platform` ENUM('facebook','instagram','youtube','tiktok','x','website') NOT NULL");
            }
            $spSectionCol = $pdo->query("SHOW COLUMNS FROM social_posts LIKE 'websiteSection'")->fetch();
            $spSectionType = strtolower((string) ($spSectionCol['Type'] ?? ''));
            if (str_starts_with($spSectionType, 'enum(') && !str_contains($spSectionType, "'schools'")) {
                $pdo->exec("ALTER TABLE social_posts MODIFY COLUMN `websiteSection` ENUM('gallery','news','videos','homepage','impact','schools') DEFAULT NULL");
            }
            $spAccountCol = $pdo->query("SHOW COLUMNS FROM social_posts LIKE 'accountId'")->fetch();
            if ($spAccountCol && strtoupper((string) ($spAccountCol['Null'] ?? '')) !== 'YES') {
                $pdo->exec("ALTER TABLE social_posts MODIFY COLUMN `accountId` INT DEFAULT NULL");
            }
            $addCols = [
                'title' => "ALTER TABLE social_posts ADD COLUMN `title` VARCHAR(300) DEFAULT NULL AFTER `authorName`",
                'embedUrl' => "ALTER TABLE social_posts ADD COLUMN `embedUrl` VARCHAR(700) DEFAULT NULL AFTER `thumbnailUrl`",
                'category' => "ALTER TABLE social_posts ADD COLUMN `category` VARCHAR(120) DEFAULT NULL AFTER `postUrl`",
                'tags' => "ALTER TABLE social_posts ADD COLUMN `tags` VARCHAR(500) DEFAULT NULL AFTER `category`",
                'attribution' => "ALTER TABLE social_posts ADD COLUMN `attribution` VARCHAR(255) DEFAULT NULL AFTER `tags`",
                'schoolName' => "ALTER TABLE social_posts ADD COLUMN `schoolName` VARCHAR(255) DEFAULT NULL AFTER `attribution`",
                'displayOrder' => "ALTER TABLE social_posts ADD COLUMN `displayOrder` INT NOT NULL DEFAULT 0 AFTER `websiteSection`",
                'isFeatured' => "ALTER TABLE social_posts ADD COLUMN `isFeatured` TINYINT(1) NOT NULL DEFAULT 0 AFTER `displayOrder`",
                'approvedBy' => "ALTER TABLE social_posts ADD COLUMN `approvedBy` INT DEFAULT NULL AFTER `isFeatured`",
                'approvedAt' => "ALTER TABLE social_posts ADD COLUMN `approvedAt` DATETIME DEFAULT NULL AFTER `approvedBy`",
                'updatedBy' => "ALTER TABLE social_posts ADD COLUMN `updatedBy` INT DEFAULT NULL AFTER `approvedAt`",
            ];
            foreach ($addCols as $colName => $ddl) {
                if (!in_array($colName, $spCols, true)) {
                    $pdo->exec($ddl);
                }
            }
        }
    } catch (Throwable $ignored) {
        // Ignore if database user lacks ALTER privileges on pre-migrated production schema
    }

    ensureCmsAndResidentSchema($pdo);

    $migrated = true;
}

function ensureCmsAndResidentSchema(PDO $pdo): void
{
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `partners` (
          `id` int NOT NULL AUTO_INCREMENT,
          `name` varchar(255) NOT NULL,
          `shortName` varchar(80) NOT NULL,
          `role` varchar(255) NOT NULL,
          `category` varchar(80) NOT NULL DEFAULT 'Institutional Partner',
          `description` text DEFAULT NULL,
          `logoUrl` varchar(700) DEFAULT NULL,
          `websiteUrl` varchar(700) DEFAULT NULL,
          `contactEmail` varchar(320) DEFAULT NULL,
          `displayOrder` int NOT NULL DEFAULT 0,
          `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
          `archivedAt` timestamp NULL DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `partners_name_unique` (`name`),
          KEY `partners_status_order_idx` (`status`, `displayOrder`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `resources` (
          `id` int NOT NULL AUTO_INCREMENT,
          `title` varchar(255) NOT NULL,
          `category` varchar(120) NOT NULL,
          `fileType` varchar(40) NOT NULL DEFAULT 'Guide',
          `description` text DEFAULT NULL,
          `fileLabel` varchar(120) DEFAULT NULL,
          `fileUrl` varchar(700) NOT NULL,
          `accessLevel` enum('public','residents_only') NOT NULL DEFAULT 'public',
          `downloadCount` int NOT NULL DEFAULT 0,
          `displayOrder` int NOT NULL DEFAULT 0,
          `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
          `archivedAt` timestamp NULL DEFAULT NULL,
          `uploadedBy` int DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `resources_title_unique` (`title`),
          KEY `resources_status_cat_idx` (`status`, `category`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `impactRecords` (
          `id` int NOT NULL AUTO_INCREMENT,
          `title` varchar(255) NOT NULL,
          `category` varchar(100) NOT NULL DEFAULT 'Programme Milestone',
          `metricValue` varchar(80) DEFAULT NULL,
          `metricLabel` varchar(160) DEFAULT NULL,
          `description` text NOT NULL,
          `period` varchar(80) DEFAULT NULL,
          `sourceNote` varchar(255) DEFAULT NULL,
          `imageUrl` varchar(700) DEFAULT NULL,
          `displayOrder` int NOT NULL DEFAULT 0,
          `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
          `archivedAt` timestamp NULL DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `impactRecords_title_unique` (`title`),
          KEY `impactRecords_status_order_idx` (`status`, `displayOrder`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `galleryAlbums` (
          `id` int NOT NULL AUTO_INCREMENT,
          `slug` varchar(120) NOT NULL,
          `title` varchar(255) NOT NULL,
          `category` varchar(120) DEFAULT NULL,
          `location` varchar(255) DEFAULT NULL,
          `eventDate` varchar(120) DEFAULT NULL,
          `description` text DEFAULT NULL,
          `coverImageUrl` varchar(700) DEFAULT NULL,
          `videoUrl` varchar(700) DEFAULT NULL,
          `credit` varchar(255) DEFAULT NULL,
          `displayOrder` int NOT NULL DEFAULT 0,
          `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
          `archivedAt` timestamp NULL DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `galleryAlbums_slug_unique` (`slug`),
          KEY `galleryAlbums_status_order_idx` (`status`, `displayOrder`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `resident_application_history` (
          `id` int NOT NULL AUTO_INCREMENT,
          `residentTeacherId` int NOT NULL,
          `actorUserId` int DEFAULT NULL,
          `action` varchar(80) NOT NULL,
          `fromStatus` varchar(40) DEFAULT NULL,
          `toStatus` varchar(40) DEFAULT NULL,
          `note` text DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `resident_app_hist_teacher_idx` (`residentTeacherId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `best_practice_attachments` (
          `id` int NOT NULL AUTO_INCREMENT,
          `practiceId` int NOT NULL,
          `fileType` enum('image','document','video_link') NOT NULL DEFAULT 'document',
          `title` varchar(255) NOT NULL,
          `url` varchar(700) NOT NULL,
          `mimeType` varchar(120) DEFAULT NULL,
          `size` int NOT NULL DEFAULT 0,
          `uploadedBy` int DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `bp_attachments_practice_idx` (`practiceId`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $pdo->exec("CREATE TABLE IF NOT EXISTS `best_practice_comments` (
          `id` int NOT NULL AUTO_INCREMENT,
          `practiceId` int NOT NULL,
          `userId` int NOT NULL,
          `residentTeacherId` int DEFAULT NULL,
          `authorName` varchar(255) NOT NULL,
          `body` text NOT NULL,
          `status` enum('visible','reported','hidden','deleted') NOT NULL DEFAULT 'visible',
          `reportReason` varchar(500) DEFAULT NULL,
          `reportedBy` int DEFAULT NULL,
          `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `bp_comments_practice_status_idx` (`practiceId`, `status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        // Column helpers per table
        $alterColumnSet = static function (PDO $pdo, string $table, array $columns): void {
            if (!$pdo->query("SHOW TABLES LIKE " . $pdo->quote($table))->fetch()) return;
            $existing = $pdo->query("SHOW COLUMNS FROM `$table`")->fetchAll(PDO::FETCH_COLUMN);
            foreach ($columns as $col => $ddl) {
                if (!in_array($col, $existing, true)) {
                    $pdo->exec($ddl);
                }
            }
        };

        $alterColumnSet($pdo, 'schools', [
            'sector' => "ALTER TABLE `schools` ADD COLUMN `sector` varchar(120) DEFAULT NULL AFTER `district`",
            'ttc' => "ALTER TABLE `schools` ADD COLUMN `ttc` varchar(120) DEFAULT NULL AFTER `sector`",
            'contactInfo' => "ALTER TABLE `schools` ADD COLUMN `contactInfo` varchar(255) DEFAULT NULL AFTER `ttc`",
            'galleryImagesJson' => "ALTER TABLE `schools` ADD COLUMN `galleryImagesJson` text DEFAULT NULL AFTER `imageUrl`",
            'archivedAt' => "ALTER TABLE `schools` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`",
        ]);
        $schoolStatusCol = $pdo->query("SHOW COLUMNS FROM `schools` LIKE 'status'")->fetch();
        if ($schoolStatusCol && !str_contains(strtolower((string) $schoolStatusCol['Type']), "'archived'")) {
            $pdo->exec("ALTER TABLE `schools` MODIFY COLUMN `status` enum('draft','published','archived') NOT NULL DEFAULT 'published'");
        }

        $alterColumnSet($pdo, 'newsArticles', [
            'sourceName' => "ALTER TABLE `newsArticles` ADD COLUMN `sourceName` varchar(160) DEFAULT NULL AFTER `imageUrl`",
            'sourceUrl' => "ALTER TABLE `newsArticles` ADD COLUMN `sourceUrl` varchar(700) DEFAULT NULL AFTER `sourceName`",
            'archivedAt' => "ALTER TABLE `newsArticles` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `publishedAt`",
        ]);
        $newsStatusCol = $pdo->query("SHOW COLUMNS FROM `newsArticles` LIKE 'status'")->fetch();
        if ($newsStatusCol && !str_contains(strtolower((string) $newsStatusCol['Type']), "'archived'")) {
            $pdo->exec("ALTER TABLE `newsArticles` MODIFY COLUMN `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft'");
        }
        $newsBodyCol = $pdo->query("SHOW COLUMNS FROM `newsArticles` LIKE 'body'")->fetch();
        if ($newsBodyCol && strtolower((string) $newsBodyCol['Type']) === 'text') {
            $pdo->exec("ALTER TABLE `newsArticles` MODIFY COLUMN `body` mediumtext NOT NULL");
        }

        $alterColumnSet($pdo, 'galleryItems', [
            'albumSlug' => "ALTER TABLE `galleryItems` ADD COLUMN `albumSlug` varchar(120) DEFAULT NULL AFTER `category`",
            'displayOrder' => "ALTER TABLE `galleryItems` ADD COLUMN `displayOrder` int NOT NULL DEFAULT 0 AFTER `albumSlug`",
            'archivedAt' => "ALTER TABLE `galleryItems` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`",
        ]);

        $alterColumnSet($pdo, 'alumni', [
            'cohort' => "ALTER TABLE `alumni` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `graduationYear`",
            'position' => "ALTER TABLE `alumni` ADD COLUMN `position` varchar(255) DEFAULT NULL AFTER `cohort`",
            'photoUrl' => "ALTER TABLE `alumni` ADD COLUMN `photoUrl` varchar(700) DEFAULT NULL AFTER `bio`",
            'archivedAt' => "ALTER TABLE `alumni` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`",
        ]);
        $alumniStatusCol = $pdo->query("SHOW COLUMNS FROM `alumni` LIKE 'status'")->fetch();
        if ($alumniStatusCol && !str_contains(strtolower((string) $alumniStatusCol['Type']), "'archived'")) {
            $pdo->exec("ALTER TABLE `alumni` MODIFY COLUMN `status` enum('pending','approved','rejected','archived') NOT NULL DEFAULT 'pending'");
        }

        $alterColumnSet($pdo, 'contactMessages', [
            'workflowStatus' => "ALTER TABLE `contactMessages` ADD COLUMN `workflowStatus` enum('new','read','responded','archived') NOT NULL DEFAULT 'new' AFTER `readAt`",
            'responseNote' => "ALTER TABLE `contactMessages` ADD COLUMN `responseNote` text DEFAULT NULL AFTER `workflowStatus`",
            'respondedAt' => "ALTER TABLE `contactMessages` ADD COLUMN `respondedAt` datetime DEFAULT NULL AFTER `responseNote`",
        ]);

        $alterColumnSet($pdo, 'resident_teachers', [
            'userId' => "ALTER TABLE `resident_teachers` ADD COLUMN `userId` int DEFAULT NULL AFTER `id`",
            'dateOfBirth' => "ALTER TABLE `resident_teachers` ADD COLUMN `dateOfBirth` date DEFAULT NULL AFTER `gender`",
            'district' => "ALTER TABLE `resident_teachers` ADD COLUMN `district` varchar(120) DEFAULT NULL AFTER `dateOfBirth`",
            'sector' => "ALTER TABLE `resident_teachers` ADD COLUMN `sector` varchar(120) DEFAULT NULL AFTER `district`",
            'hostTtc' => "ALTER TABLE `resident_teachers` ADD COLUMN `hostTtc` varchar(160) DEFAULT NULL AFTER `modelSchool`",
            'cohort' => "ALTER TABLE `resident_teachers` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `hostTtc`",
            'participationYear' => "ALTER TABLE `resident_teachers` ADD COLUMN `participationYear` varchar(40) DEFAULT NULL AFTER `cohort`",
            'teachingExperience' => "ALTER TABLE `resident_teachers` ADD COLUMN `teachingExperience` varchar(120) DEFAULT NULL AFTER `participationYear`",
            'qualifications' => "ALTER TABLE `resident_teachers` ADD COLUMN `qualifications` text DEFAULT NULL AFTER `teachingExperience`",
            'supportingDocsJson' => "ALTER TABLE `resident_teachers` ADD COLUMN `supportingDocsJson` longtext DEFAULT NULL AFTER `photoUrl`",
            'pendingProfileChangesJson' => "ALTER TABLE `resident_teachers` ADD COLUMN `pendingProfileChangesJson` longtext DEFAULT NULL AFTER `supportingDocsJson`",
            'rejectionReason' => "ALTER TABLE `resident_teachers` ADD COLUMN `rejectionReason` text DEFAULT NULL AFTER `pendingProfileChangesJson`",
            'infoRequestNote' => "ALTER TABLE `resident_teachers` ADD COLUMN `infoRequestNote` text DEFAULT NULL AFTER `rejectionReason`",
            'publicConsent' => "ALTER TABLE `resident_teachers` ADD COLUMN `publicConsent` tinyint(1) NOT NULL DEFAULT 1 AFTER `infoRequestNote`",
            'publicFieldsJson' => "ALTER TABLE `resident_teachers` ADD COLUMN `publicFieldsJson` text DEFAULT NULL AFTER `publicConsent`",
        ]);
        $rtStatusCol = $pdo->query("SHOW COLUMNS FROM `resident_teachers` LIKE 'status'")->fetch();
        if ($rtStatusCol && (!str_contains(strtolower((string) $rtStatusCol['Type']), "'under_review'") || !str_contains(strtolower((string) $rtStatusCol['Type']), "'suspended'"))) {
            $pdo->exec("ALTER TABLE `resident_teachers` MODIFY COLUMN `status` enum('draft','pending','under_review','approved','published','rejected','suspended','unpublished') NOT NULL DEFAULT 'pending'");
        }

        $alterColumnSet($pdo, 'resident_best_practices', [
            'userId' => "ALTER TABLE `resident_best_practices` ADD COLUMN `userId` int DEFAULT NULL AFTER `teacherId`",
            'modelSchool' => "ALTER TABLE `resident_best_practices` ADD COLUMN `modelSchool` varchar(255) DEFAULT NULL AFTER `category`",
            'subject' => "ALTER TABLE `resident_best_practices` ADD COLUMN `subject` varchar(160) DEFAULT NULL AFTER `modelSchool`",
            'educationLevel' => "ALTER TABLE `resident_best_practices` ADD COLUMN `educationLevel` varchar(120) DEFAULT NULL AFTER `subject`",
            'cohort' => "ALTER TABLE `resident_best_practices` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `educationLevel`",
            'teachingChallenge' => "ALTER TABLE `resident_best_practices` ADD COLUMN `teachingChallenge` text DEFAULT NULL AFTER `description`",
            'strategy' => "ALTER TABLE `resident_best_practices` ADD COLUMN `strategy` varchar(255) DEFAULT NULL AFTER `teachingChallenge`",
            'implementationSteps' => "ALTER TABLE `resident_best_practices` ADD COLUMN `implementationSteps` longtext DEFAULT NULL AFTER `strategy`",
            'learningOutcomes' => "ALTER TABLE `resident_best_practices` ADD COLUMN `learningOutcomes` text DEFAULT NULL AFTER `implementationSteps`",
            'lessonsLearned' => "ALTER TABLE `resident_best_practices` ADD COLUMN `lessonsLearned` text DEFAULT NULL AFTER `learningOutcomes`",
            'recommendations' => "ALTER TABLE `resident_best_practices` ADD COLUMN `recommendations` text DEFAULT NULL AFTER `lessonsLearned`",
            'status' => "ALTER TABLE `resident_best_practices` ADD COLUMN `status` enum('draft','pending_review','changes_requested','approved','published','rejected','archived') NOT NULL DEFAULT 'published' AFTER `mediaType`",
            'reviewFeedback' => "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewFeedback` text DEFAULT NULL AFTER `status`",
            'reviewedBy' => "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewedBy` int DEFAULT NULL AFTER `reviewFeedback`",
            'reviewedAt' => "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewedAt` timestamp NULL DEFAULT NULL AFTER `reviewedBy`",
            'isFeatured' => "ALTER TABLE `resident_best_practices` ADD COLUMN `isFeatured` tinyint(1) NOT NULL DEFAULT 0 AFTER `reviewedAt`",
            'displayOrder' => "ALTER TABLE `resident_best_practices` ADD COLUMN `displayOrder` int NOT NULL DEFAULT 0 AFTER `isFeatured`",
        ]);
    } catch (Throwable $ignored) {
        // Ignore if database user lacks DDL permissions in restricted environments
    }
}

function basePath(): string
{
    $path = trim((string) (config()['base_path'] ?? '/PTRP'), '/');
    return $path === '' ? '' : '/' . $path;
}

function isSecureRequest(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') return true;
    $forwardedProto = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
    if ($forwardedProto === 'https') return true;
    if (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_SSL'] ?? '')) === 'on') return true;
    if (strtolower((string) ($_SERVER['HTTP_FRONT_END_HTTPS'] ?? '')) === 'on') return true;
    if (getenv('RENDER') === 'true') return true;
    return false;
}

function normalizeOrigin(string $origin): ?string
{
    $parts = parse_url($origin);
    if (!is_array($parts)
        || !in_array(strtolower((string) ($parts['scheme'] ?? '')), ['http', 'https'], true)
        || empty($parts['host'])
        || isset($parts['user'])
        || isset($parts['pass'])
        || !in_array($parts['path'] ?? '', ['', '/'], true)
        || isset($parts['query'])
        || isset($parts['fragment'])) {
        return null;
    }

    $normalized = strtolower((string) $parts['scheme']) . '://' . strtolower((string) $parts['host']);
    if (isset($parts['port'])) $normalized .= ':' . (int) $parts['port'];
    return $normalized;
}

function clientIp(): string
{
    $remoteAddress = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $proxySecret = (string) (config()['proxy_secret'] ?? '');
    $providedSecret = (string) ($_SERVER['HTTP_X_PTRP_PROXY_SECRET'] ?? '');
    if (strlen($proxySecret) < 32 || $providedSecret === '' || !hash_equals($proxySecret, $providedSecret)) return $remoteAddress;
    $forwardedIp = trim((string) ($_SERVER['HTTP_X_PTRP_CLIENT_IP'] ?? ''));
    return filter_var($forwardedIp, FILTER_VALIDATE_IP) ? $forwardedIp : $remoteAddress;
}

function uploadDirectory(): string
{
    return rtrim((string) (config()['upload_dir'] ?? dirname(__DIR__) . '/uploads'), '/\\');
}

function publicApiUrl(string $path): string
{
    $settings = config();
    $origin = rtrim((string) ($settings['public_api_url'] ?? ''), '/');
    if ($origin === '') {
        $scheme = isSecureRequest() ? 'https' : 'http';
        $origin = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
    }
    return $origin . '/' . ltrim($path, '/');
}

function cmsTextIsValid(array $record, string $key, int $maxLength, bool $required = false): bool
{
    if (!array_key_exists($key, $record)) return !$required;
    $value = $record[$key];
    return is_string($value)
        && strlen($value) <= $maxLength
        && (!$required || trim($value) !== '');
}

function cmsUrlIsValid(mixed $value): bool
{
    if (!is_string($value) || strlen($value) > 2000) return false;
    if ($value === '') return true;
    if (str_starts_with($value, '/') && !str_starts_with($value, '//')) return true;
    $parts = parse_url($value);
    return is_array($parts)
        && in_array(strtolower((string) ($parts['scheme'] ?? '')), ['http', 'https'], true)
        && !empty($parts['host'])
        && !isset($parts['user'])
        && !isset($parts['pass']);
}

function isPublicWebsiteSetting(string $key): bool
{
    return in_array($key, [
        'siteName', 'tagline', 'logoUrl', 'contactEmail', 'contactPhone', 'contactAddress',
        'footerText', 'primaryColor', 'accentColor', 'metaTitle', 'metaDescription',
        'galleryPerPage', 'homeGalleryLimit', 'homePeopleLimit',
    ], true) || preg_match('/^social\.(facebook|instagram|youtube|linkedin|x|tiktok|threads)$/', $key) === 1;
}

function isSensitiveSettingKey(string $key): bool
{
    return preg_match('/(?:password|secret|token|api[_-]?key|credential|smtp)/i', $key) === 1;
}

function queryLimit(int $default, int $maximum): int
{
    $limit = filter_var($_GET['limit'] ?? $default, FILTER_VALIDATE_INT);
    return $limit !== false && $limit > 0 ? min($limit, $maximum) : $default;
}

function jsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 16000000) {
        throw new ApiError(413, 'Request body is too large.');
    }
    if (trim($raw) === '') return [];
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new ApiError(400, 'A JSON request body is required.');
    }
    return $data;
}

function requireMethod(string $method): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        header('Allow: ' . $method);
        throw new ApiError(405, 'Method not allowed.');
    }
}

function isTrustedOrigin(string $origin): bool
{
    $scheme = isSecureRequest() ? 'https' : 'http';
    $expected = normalizeOrigin($scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
    $normalizedOrigin = normalizeOrigin($origin);
    if ($normalizedOrigin === null) return false;
    if ($expected !== null && hash_equals($expected, $normalizedOrigin)) return true;

    foreach (config()['allowed_origins'] ?? [] as $allowedOrigin) {
        $normalizedAllowedOrigin = normalizeOrigin((string) $allowedOrigin);
        if ($normalizedAllowedOrigin !== null && hash_equals($normalizedAllowedOrigin, $normalizedOrigin)) return true;
    }

    $parts = parse_url($origin);
    $requestHost = strtolower(preg_replace('/:\\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost')));
    return ($parts['scheme'] ?? '') === 'http'
        && strtolower((string) ($parts['host'] ?? '')) === $requestHost
        && in_array((int) ($parts['port'] ?? 0), [3000, 5173, 5500, 80, 443], true)
        && in_array($requestHost, ['localhost', '127.0.0.1'], true);
}

function sendCorsHeaders(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return;
    if (!isTrustedOrigin($origin)) throw new ApiError(403, 'Cross-origin request rejected.');
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
    header('Vary: Origin');
}

function requireSameOrigin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return;
    if (!isTrustedOrigin($origin)) throw new ApiError(403, 'Cross-origin request rejected.');
}

function base64UrlEncode(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function base64UrlDecode(string $value): string|false
{
    return base64_decode(strtr($value, '-_', '+/') . str_repeat('=', (4 - strlen($value) % 4) % 4), true);
}

function getSessionSecret(): string
{
    $settings = config();
    $secret = (string) ($settings['manus_jwt_secret'] ?? '');
    if (strlen($secret) < 32) {
        throw new ApiError(503, 'A session signing secret of at least 32 characters must be configured.');
    }
    return $secret;
}

function signSession(array $user): string
{
    $secret = getSessionSecret();
    $header = base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload = base64UrlEncode(json_encode([
        'uid' => (int) $user['id'],
        'email' => $user['email'] ?? '',
        'role' => $user['role'] ?? 'user',
        'name' => $user['name'] ?? '',
        'iat' => time(),
        'exp' => time() + (86400 * 30), // 30-day session
    ]));
    $signature = base64UrlEncode(hash_hmac('sha256', $header . '.' . $payload, $secret, true));
    return $header . '.' . $payload . '.' . $signature;
}

function sessionIdentity(): ?array
{
    $token = $_COOKIE['ptrp_session'] ?? $_COOKIE['webdev_app_session'] ?? '';
    if ($token === '' && !empty($_SERVER['HTTP_AUTHORIZATION'])) {
        if (preg_match('/Bearer\s+(\S+)/i', $_SERVER['HTTP_AUTHORIZATION'], $m)) {
            $token = $m[1];
        }
    }
    if ($token === '') return null;
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$header, $payload, $signature] = $parts;
    $secret = getSessionSecret();
    $expected = base64UrlEncode(hash_hmac('sha256', $header . '.' . $payload, $secret, true));
    if (!hash_equals($expected, $signature)) return null;

    $jwtHeader = json_decode((string) base64UrlDecode($header), true);
    $claims = json_decode((string) base64UrlDecode($payload), true);
    if (($jwtHeader['alg'] ?? '') !== 'HS256' || !is_array($claims)) return null;
    if ((int) ($claims['exp'] ?? 0) <= time()) return null;
    return $claims;
}

function currentUser(bool $required = true): ?array
{
    $identity = sessionIdentity();
    if (!$identity) {
        if ($required) throw new ApiError(401, 'Please login.');
        return null;
    }
    $uid = $identity['uid'] ?? 0;
    if ($uid > 0) {
        $statement = database()->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
        $statement->execute([$uid]);
    } else {
        // Fallback for legacy session containing openId
        $statement = database()->prepare('SELECT * FROM users WHERE openId = ? OR email = ? LIMIT 1');
        $statement->execute([$identity['openId'] ?? '', $identity['email'] ?? '']);
    }
    $user = $statement->fetch();
    if ($user && ($user['account_status'] ?? 'active') !== 'active') $user = false;
    if (!$user && $required) throw new ApiError(401, 'Account not found or inactive. Please log in again.');
    if ($user) $user = array_intersect_key($user, array_flip(['id', 'name', 'username', 'email', 'loginMethod', 'role', 'account_status', 'account_type', 'createdAt', 'updatedAt', 'lastSignedIn']));
    return $user ?: null;
}

function userPortalSummary(array $user): ?array
{
    $stmt = database()->prepare(
        'SELECT id, userId, fullName, email, modelSchool, cohort, district, sector, hostTtc, photoUrl, status, rejectionReason, infoRequestNote, pendingProfileChangesJson
         FROM resident_teachers
         WHERE userId = ? OR LOWER(email) = LOWER(?)
         ORDER BY (userId = ?) DESC, id DESC LIMIT 1'
    );
    $stmt->execute([(int) ($user['id'] ?? 0), (string) ($user['email'] ?? ''), (int) ($user['id'] ?? 0)]);
    $row = $stmt->fetch();
    if (!$row) return null;
    $row['id'] = (int) $row['id'];
    $row['pendingProfileChanges'] = $row['pendingProfileChangesJson'] ? (json_decode((string) $row['pendingProfileChangesJson'], true) ?: null) : null;
    unset($row['pendingProfileChangesJson']);
    return $row;
}

function requireApprovedResident(): array
{
    $user = currentUser(true);
    $stmt = database()->prepare(
        'SELECT * FROM resident_teachers WHERE userId = ? OR LOWER(email) = LOWER(?) ORDER BY (userId = ?) DESC, id DESC LIMIT 1'
    );
    $stmt->execute([(int) $user['id'], (string) ($user['email'] ?? ''), (int) $user['id']]);
    $resident = $stmt->fetch();
    if (!$resident) {
        throw new ApiError(403, 'Residents Portal access requires an approved PTRP resident teacher registration.');
    }
    $status = (string) ($resident['status'] ?? 'pending');
    if (!in_array($status, ['approved', 'published'], true)) {
        $messages = [
            'draft' => 'Your resident registration is still in draft status and has not been approved yet.',
            'pending' => 'Your resident application is awaiting administrator approval. Residents Portal access activates once approved.',
            'under_review' => 'Your resident application is currently under administrator review.',
            'rejected' => 'Your resident application was not approved.' . (!empty($resident['rejectionReason']) ? ' Reason: ' . $resident['rejectionReason'] : ''),
            'suspended' => 'Your Residents Portal access is currently suspended. Please contact an administrator.',
            'unpublished' => 'Your resident portal profile is currently unpublished or deactivated. Please contact an administrator.',
        ];
        throw new ApiError(403, $messages[$status] ?? 'Your resident portal access is not active.');
    }
    if (empty($resident['userId'])) {
        database()->prepare('UPDATE resident_teachers SET userId = ? WHERE id = ?')->execute([(int) $user['id'], (int) $resident['id']]);
        $resident['userId'] = (int) $user['id'];
    }
    return ['user' => $user, 'resident' => $resident];
}

function logAdminActivity(int $adminId, string $action, string $entityType, ?int $entityId, array $details = []): void
{
    try {
        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$adminId, $action, $entityType, $entityId, json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
    } catch (Throwable $ignored) {
        // Do not block primary write if audit logging fails
    }
}

function sendResidentStatusEmail(?string $toEmail, string $subject, string $bodyText): void
{
    if (!$toEmail || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) return;
    $settings = config();
    if (empty($settings['smtp_host']) || empty($settings['smtp_username']) || empty($settings['smtp_password'])) return;
    try {
        $fromEmail = (string) ($settings['smtp_from_email'] ?? $settings['smtp_username']);
        $fromName = (string) ($settings['smtp_from_name'] ?? 'PTR Alumni Network');
        sendSmtpMail([
            'host' => (string) $settings['smtp_host'],
            'port' => (int) ($settings['smtp_port'] ?? 587),
            'encryption' => (string) ($settings['smtp_encryption'] ?? 'tls'),
            'username' => (string) $settings['smtp_username'],
            'password' => (string) $settings['smtp_password'],
            'fromEmail' => $fromEmail,
            'fromName' => $fromName,
            'toEmail' => $toEmail,
            'replyToEmail' => $fromEmail,
            'replyToName' => $fromName,
            'subject' => $subject,
            'body' => $bodyText,
        ]);
    } catch (Throwable $ignored) {
        // Best-effort notification: never fail admin approval/rejection if SMTP is unavailable
    }
}

function registerResidentApplication(array $data, ?array $actorUser = null, bool $requirePassword = false): array
{
    $fullName = trim((string) ($data['fullName'] ?? ''));
    if ($fullName === '' || strlen($fullName) > 255) {
        throw new ApiError(400, 'Full name is required.');
    }
    $email = strtolower(trim((string) ($data['email'] ?? '')));
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError(400, 'Please provide a valid email address.');
    }

    $password = (string) ($data['password'] ?? '');
    if ($requirePassword && strlen($password) < 8) {
        throw new ApiError(400, 'Please create a portal password of at least 8 characters.');
    }
    if ($password !== '' && strlen($password) < 8) {
        throw new ApiError(400, 'Password must be at least 8 characters long.');
    }

    $gender = $data['gender'] ?? null;
    if ($gender === '') $gender = null;
    if ($gender && !in_array($gender, ['male', 'female', 'other', 'prefer_not_to_say'], true)) {
        throw new ApiError(400, 'Invalid gender value.');
    }

    $dob = trim((string) ($data['dateOfBirth'] ?? ''));
    if ($dob !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob)) {
        throw new ApiError(400, 'Date of birth must be YYYY-MM-DD.');
    }

    $supportingDocs = null;
    if (!empty($data['supportingDocs']) && is_array($data['supportingDocs'])) {
        $supportingDocs = json_encode($data['supportingDocs'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    $pdo = database();
    $pdo->beginTransaction();
    try {
        $dupRt = $pdo->prepare('SELECT id, status FROM resident_teachers WHERE LOWER(email) = ? LIMIT 1 FOR UPDATE');
        $dupRt->execute([$email]);
        $existingRt = $dupRt->fetch();
        if ($existingRt) {
            throw new ApiError(409, 'A resident teacher registration with this email already exists.');
        }

        $userLookup = $pdo->prepare('SELECT id, role, account_type, account_status FROM users WHERE LOWER(email) = ? LIMIT 1 FOR UPDATE');
        $userLookup->execute([$email]);
        $existingUser = $userLookup->fetch();

        $userId = null;
        if ($existingUser) {
            if (isAdminRole((string) $existingUser['role'])) {
                throw new ApiError(409, 'This email belongs to an administrator account.');
            }
            $userId = (int) $existingUser['id'];
            if ($password !== '') {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $pdo->prepare("UPDATE users SET name = ?, passwordHash = ?, account_type = 'resident_teacher', account_status = 'inactive' WHERE id = ?")
                    ->execute([$fullName, $hash, $userId]);
            } else {
                $pdo->prepare("UPDATE users SET name = ?, account_type = 'resident_teacher', account_status = 'inactive' WHERE id = ?")
                    ->execute([$fullName, $userId]);
            }
        } else {
            $hash = $password !== '' ? password_hash($password, PASSWORD_DEFAULT) : null;
            $pdo->prepare("INSERT INTO users (name, email, passwordHash, role, account_status, account_type, loginMethod) VALUES (?, ?, ?, 'user', 'inactive', 'resident_teacher', 'local')")
                ->execute([$fullName, $email, $hash]);
            $userId = (int) $pdo->lastInsertId();
        }

        $stmt = $pdo->prepare(
            "INSERT INTO resident_teachers
             (userId, fullName, email, phone, gender, dateOfBirth, district, sector, modelSchool, hostTtc, cohort, participationYear, teachingExperience, qualifications, position, bestPractice, bestPracticeDescription, subjects, skills, contributions, bio, photoUrl, supportingDocsJson, status, isFeatured, displayOrder)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0)"
        );
        $stmt->execute([
            $userId,
            $fullName,
            $email,
            substr((string) ($data['phone'] ?? ''), 0, 64) ?: null,
            $gender,
            $dob !== '' ? $dob : null,
            substr((string) ($data['district'] ?? ''), 0, 120) ?: null,
            substr((string) ($data['sector'] ?? ''), 0, 120) ?: null,
            substr((string) ($data['modelSchool'] ?? ''), 0, 255) ?: null,
            substr((string) ($data['hostTtc'] ?? ''), 0, 160) ?: null,
            substr((string) ($data['cohort'] ?? ''), 0, 80) ?: null,
            substr((string) ($data['participationYear'] ?? ''), 0, 40) ?: null,
            substr((string) ($data['teachingExperience'] ?? ''), 0, 120) ?: null,
            substr((string) ($data['qualifications'] ?? ''), 0, 4000) ?: null,
            substr((string) ($data['position'] ?? ''), 0, 255) ?: null,
            substr((string) ($data['bestPractice'] ?? ''), 0, 255) ?: null,
            substr((string) ($data['bestPracticeDescription'] ?? ''), 0, 5000) ?: null,
            substr((string) ($data['subjects'] ?? ''), 0, 5000) ?: null,
            substr((string) ($data['skills'] ?? ''), 0, 5000) ?: null,
            substr((string) ($data['contributions'] ?? ''), 0, 5000) ?: null,
            substr((string) ($data['bio'] ?? ''), 0, 5000) ?: null,
            substr((string) ($data['photoUrl'] ?? ''), 0, 700) ?: null,
            $supportingDocs,
        ]);
        $residentId = (int) $pdo->lastInsertId();

        $pdo->prepare('INSERT INTO resident_application_history (residentTeacherId, actorUserId, action, fromStatus, toStatus, note) VALUES (?, ?, ?, NULL, ?, ?)')
            ->execute([$residentId, $actorUser['id'] ?? $userId, 'submitted', 'pending', 'Resident registration submitted; pending administrator review.']);

        $pdo->commit();
    } catch (Throwable $err) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $err;
    }

    notifyAdmins('resident_teacher_submission', 'New resident teacher application', $fullName . ' submitted a resident teacher application awaiting review.', '/admin');

    $fetch = $pdo->prepare('SELECT * FROM resident_teachers WHERE id = ? LIMIT 1');
    $fetch->execute([$residentId]);
    return $fetch->fetch();
}

function isAdminRole(string $role): bool
{
    return in_array($role, ['admin', 'super_admin'], true);
}

function requireAdmin(): array
{
    $user = currentUser(true);
    if (!isAdminRole((string) ($user['role'] ?? ''))) throw new ApiError(403, 'Administrator access required.');
    return $user;
}

function requireEditor(): array
{
    $user = currentUser(true);
    $role = (string) ($user['role'] ?? '');
    if (!isAdminRole($role) && $role !== 'editor') throw new ApiError(403, 'Editor or administrator access required.');
    return $user;
}

function isEditorRoute(string $route, string $method): bool
{
    if (
        in_array($route, [
            '/admin/content', '/admin/banners', '/admin/media', '/admin/navigation',
            '/admin/appearance', '/admin/slides', '/admin/partners', '/admin/resources',
            '/admin/impact', '/admin/news', '/admin/gallery', '/admin/gallery-albums',
            '/admin/best-practices', '/admin/resident-best-practices',
        ], true)
        && in_array($method, ['GET', 'POST'], true)
    ) {
        return true;
    }

    return ($method === 'GET' && preg_match('#^/admin/(?:partners|resources|impact)/\d+$#', $route) === 1)
        || ($method === 'POST' && in_array($route, ['/admin/media/upload', '/admin/slides/reorder', '/admin/gallery/reorder'], true))
        || ($method === 'PUT' && preg_match('#^/admin/media/\d+$#', $route) === 1)
        || ($method === 'PATCH' && preg_match('#^/admin/(?:partners|resources|impact|news|gallery|gallery-albums|best-practices)/\d+/status$#', $route) === 1)
        || ($method === 'PATCH' && preg_match('#^/admin/resident-best-practices/\d+/review$#', $route) === 1)
        || ($method === 'DELETE' && preg_match('#^/admin/(?:content/\d+|banners/[a-zA-Z0-9_-]{1,80}|navigation/\d+|slides/\d+|partners/\d+|resources/\d+|impact/\d+|news/\d+|gallery/\d+|gallery-albums/\d+)$#', $route) === 1);
}

function generateFormReference(string $formType): string
{
    $prefixMap = [
        'resident_registration' => 'REG',
        'alumni_membership' => 'ALM',
        'contact_inquiry' => 'INQ',
        'portal_profile' => 'MEM',
    ];
    $prefix = $prefixMap[$formType] ?? strtoupper(substr(preg_replace('/[^a-zA-Z0-9]/', '', $formType) ?: 'FRM', 0, 4));
    $random = strtoupper(bin2hex(random_bytes(3)));
    return sprintf('PTRP-%s-%s-%s', $prefix, date('Y'), $random);
}

function linkFormAttachments(int $submissionId, array $attachmentIds, ?string $ipHash, ?int $userId): void
{
    if (!$attachmentIds) return;
    $cleanIds = array_values(array_unique(array_filter(array_map('intval', $attachmentIds), static fn($id) => $id > 0)));
    if (!$cleanIds) return;
    $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
    $sql = "UPDATE formAttachments SET submissionId = ? WHERE id IN ($placeholders) AND (submissionId IS NULL OR submissionId = ?)";
    $params = array_merge([$submissionId], $cleanIds, [$submissionId]);
    if ($userId !== null) {
        $sql .= ' AND (uploadedBy = ? OR ipHash = ?)';
        $params[] = $userId;
        $params[] = (string) $ipHash;
    } elseif ($ipHash !== null) {
        $sql .= ' AND ipHash = ?';
        $params[] = $ipHash;
    }
    database()->prepare($sql)->execute($params);
}

function loadSubmissionAttachments(int $submissionId): array
{
    $stmt = database()->prepare('SELECT id, submissionId, formType, fieldName, originalFilename, url, mimeType, size, createdAt FROM formAttachments WHERE submissionId = ? ORDER BY createdAt ASC, id ASC');
    $stmt->execute([$submissionId]);
    return $stmt->fetchAll();
}

function isPublicResidentTeacherRoute(string $route, string $method): bool
{
    return ($route === '/resident-teachers' && $method === 'GET')
        || (preg_match('#^/resident-teachers/\d+$#', $route) === 1 && $method === 'GET')
        || ($route === '/resident-best-practices' && $method === 'GET')
        || ($route === '/resident-teachers/register' && $method === 'POST');
}

function createNotification(int $userId, string $type, string $title, string $message, ?string $link = null): void
{
    $statement = database()->prepare('INSERT INTO notifications (userId, type, title, message, link) VALUES (?, ?, ?, ?, ?)');
    $statement->execute([$userId, $type, $title, $message, $link]);
}

function notifyAdmins(string $type, string $title, string $message, ?string $link = null): void
{
    $admins = database()->query("SELECT id FROM users WHERE role IN ('admin','super_admin','editor') AND account_status = 'active'")->fetchAll();
    foreach ($admins as $admin) {
        createNotification((int) $admin['id'], $type, $title, $message, $link);
    }
}

function cookieOptions(int $expires): array
{
    $sameSite = (string) (config()['cookie_samesite'] ?? 'Lax');
    if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) $sameSite = 'Lax';
    $reqPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $cookiePath = (str_starts_with($reqPath, '/api/') || $reqPath === '/api') ? '/' : (basePath() . '/');
    return [
        'expires' => $expires,
        'path' => $cookiePath,
        'secure' => isSecureRequest(),
        'httponly' => true,
        'samesite' => $sameSite
    ];
}

function inputString(array $data, string $key, int $maxLength, bool $required = false): ?string
{
    $value = $data[$key] ?? null;
    if ($value === null && !$required) return null;
    if (!is_string($value) || ($required && trim($value) === '') || mb_strlen($value) > $maxLength) {
        throw new ApiError(400, 'Invalid ' . $key . '.');
    }
    return trim($value);
}

function deliverContactMessage(int $messageId): array
{
    $claim = database()->prepare(
        "UPDATE contactMessages
         SET deliveryStatus = 'sending', deliveryError = NULL, deliveryAttempts = deliveryAttempts + 1, lastAttemptAt = NOW()
         WHERE id = ? AND deliveryStatus = 'pending'"
    );
    $claim->execute([$messageId]);
    $statement = database()->prepare('SELECT * FROM contactMessages WHERE id = ? LIMIT 1');
    $statement->execute([$messageId]);
    $message = $statement->fetch();
    if (!$message) throw new ApiError(404, 'Contact message not found.');
    if ($claim->rowCount() !== 1) {
        return [
            'deliveryStatus' => $message['deliveryStatus'],
            'message' => $message['deliveryStatus'] === 'sent'
                ? 'This message has already been delivered to the PTRP email service.'
                : 'Your message is saved for the PTRP administrators.',
        ];
    }

    try {
        sendContactEmail($message);
        database()->prepare("UPDATE contactMessages SET deliveryStatus = 'sent', deliveryError = NULL, deliveredAt = NOW() WHERE id = ?")->execute([$messageId]);
        return [
            'deliveryStatus' => 'sent',
            'message' => 'Your message was accepted for delivery to ptrpresidenteachers100@gmail.com.',
        ];
    } catch (Throwable $error) {
        error_log('PTRP contact email delivery failed for message ' . $messageId . ': ' . $error->getMessage());
        database()->prepare("UPDATE contactMessages SET deliveryStatus = 'failed', deliveryError = ? WHERE id = ?")->execute([
            'Email delivery failed. The message is safely stored in the administrator inbox and can be retried.',
            $messageId,
        ]);
        return [
            'deliveryStatus' => 'failed',
            'message' => 'Your message is saved, but email delivery could not be completed. Please try again later or email ptrpresidenteachers100@gmail.com directly.',
        ];
    }
}

function retryContactMessage(int $messageId): array
{
    $statement = database()->prepare('SELECT deliveryStatus FROM contactMessages WHERE id = ? LIMIT 1');
    $statement->execute([$messageId]);
    $message = $statement->fetch();
    if (!$message) throw new ApiError(404, 'Contact message not found.');
    if (!in_array($message['deliveryStatus'], ['failed', 'pending'], true)) {
        throw new ApiError(409, 'Only failed or pending messages can be retried.');
    }

    database()->prepare("UPDATE contactMessages SET deliveryStatus = 'pending', deliveryError = NULL WHERE id = ? AND deliveryStatus = 'failed'")->execute([$messageId]);
    return deliverContactMessage($messageId);
}

function serveLocalFile(string $filePath): never
{
    if (!is_file($filePath)) {
        throw new ApiError(404, 'Asset not found.');
    }
    $mime = mime_content_type($filePath) ?: 'application/octet-stream';
    $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
    $mimes = [
        'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
        'webp' => 'image/webp', 'gif' => 'image/gif', 'svg' => 'image/svg+xml',
        'pdf' => 'application/pdf', 'mp4' => 'video/mp4', 'webm' => 'video/webm',
        'txt' => 'text/plain', 'json' => 'application/json'
    ];
    if (isset($mimes[$ext])) $mime = $mimes[$ext];

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($filePath));
    header('Cache-Control: public, max-age=86400');
    readfile($filePath);
    exit;
}

function routeRequest(): void
{
    sendCorsHeaders();
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        return;
    }

    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    // Support serving local files under /storage/, /manus-storage/ (for backwards compatibility), and /uploads/
    $storagePrefixes = [
        basePath() . '/storage/',
        basePath() . '/manus-storage/',
        basePath() . '/uploads/',
        '/uploads/',
    ];

    foreach ($storagePrefixes as $prefix) {
        if (str_starts_with($path, $prefix)) {
            $rel = rawurldecode(substr($path, strlen($prefix)));
            if (str_contains($rel, '..')) throw new ApiError(400, 'Invalid path');

            // Look in client/public/storage, client/public/manus-storage, or uploads/
            $candidates = [
                uploadDirectory() . '/' . $rel,
                dirname(__DIR__) . '/client/public/storage/' . $rel,
                dirname(__DIR__) . '/client/public/manus-storage/' . $rel,
                dirname(__DIR__) . '/client/public/' . $rel,
            ];
            foreach ($candidates as $cand) {
                if (is_file($cand)) serveLocalFile($cand);
            }
            throw new ApiError(404, 'Media asset not found.');
        }
    }

    $apiPrefixes = array_values(array_unique(array_filter([basePath() . '/api', '/api'])));
    $route = '';
    foreach ($apiPrefixes as $prefix) {
        if (str_starts_with($path, $prefix)) {
            $route = substr($path, strlen($prefix));
            break;
        }
    }

    if ($route === '/health' && $method === 'GET') {
        try {
            database()->query('SELECT 1')->fetchColumn();
            respond(['status' => 'ok', 'database' => 'connected']);
        } catch (Throwable $error) {
            error_log('PTRP API health check database failure: ' . $error->getMessage());
            respond(['status' => 'degraded', 'database' => 'disconnected', 'message' => 'Database service unavailable.'], 503);
        }
    }

    if ($route === '/contact-messages') {
        requireMethod('POST');
        requireSameOrigin();
        $data = jsonBody();
        $honeypot = inputString($data, 'website', 500);
        if ($honeypot !== null && $honeypot !== '') {
            throw new ApiError(400, 'The message could not be submitted. Please review the form and try again.');
        }
        $submissionKey = strtolower((string) inputString($data, 'submissionKey', 36, true));
        if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $submissionKey)) {
            throw new ApiError(400, 'Invalid submission identifier.');
        }
        $senderName = inputString($data, 'name', 255, true);
        $senderEmail = strtolower((string) inputString($data, 'email', 320, true));
        $subject = inputString($data, 'subject', 200, true);
        $messageText = inputString($data, 'message', 10000, true);
        if (!filter_var($senderEmail, FILTER_VALIDATE_EMAIL)) throw new ApiError(400, 'Please enter a valid email address.');

        $existing = database()->prepare('SELECT id, deliveryStatus FROM contactMessages WHERE submissionKey = ? LIMIT 1');
        $existing->execute([$submissionKey]);
        $existingMessage = $existing->fetch();
        if ($existingMessage) {
            $deliveryStatus = (string) $existingMessage['deliveryStatus'];
            $statusMessages = [
                'sent' => 'This message was already accepted by the PTRP email service.',
                'failed' => 'This message is already saved, but email delivery failed. Please email ptrpresidenteachers100@gmail.com directly or ask an administrator to retry.',
                'sending' => 'This message is already being processed. Please check the status before trying again.',
                'pending' => 'This message is already saved for the PTRP administrators.',
            ];
            respond([
                'id' => (int) $existingMessage['id'],
                'deliveryStatus' => $deliveryStatus,
                'message' => $statusMessages[$deliveryStatus] ?? 'This message is already saved for the PTRP administrators.',
            ], 200);
        }

        $clientIp = clientIp();
        $ipHash = hash_hmac('sha256', $clientIp, getSessionSecret());
        $rateLimit = database()->prepare('SELECT COUNT(*) FROM contactMessages WHERE ipHash = ? AND createdAt >= DATE_SUB(NOW(), INTERVAL 1 HOUR)');
        $rateLimit->execute([$ipHash]);
        if ((int) $rateLimit->fetchColumn() >= 5) {
            throw new ApiError(429, 'Too many messages were submitted from this connection. Please try again later.');
        }

        try {
            $insert = database()->prepare(
                "INSERT INTO contactMessages (submissionKey, senderName, senderEmail, subject, message, ipHash)
                 VALUES (?, ?, ?, ?, ?, ?)"
            );
            $insert->execute([$submissionKey, $senderName, $senderEmail, $subject, $messageText, $ipHash]);
            $messageId = (int) database()->lastInsertId();
        } catch (PDOException $error) {
            if ($error->getCode() !== '23000') throw $error;
            $existing->execute([$submissionKey]);
            $existingMessage = $existing->fetch();
            if (!$existingMessage) throw $error;
            $messageId = (int) $existingMessage['id'];
        }

        respond(['id' => $messageId] + deliverContactMessage($messageId), 201);
    }

    // ---------- Platform Config (Frontend API resolution) ----------
    if ($route === '/platform/config.js' && $method === 'GET') {
        header('Content-Type: application/javascript; charset=utf-8');
        header('Cache-Control: no-store');
        $scheme = isSecureRequest() ? 'https' : 'http';
        $origin = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
        $public = [
            'apiBaseUrl' => publicApiUrl(basePath() . '/api/'),
            'appName' => 'PTR Alumni Network',
            'version' => '1.0.0',
        ];
        $json = json_encode($public, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
        echo 'window.__PTRP_CONFIG__=' . $json . '; window.__MANUS_CONFIG__=window.__PTRP_CONFIG__;';
        return;
    }

    // =========================================================================
    // Independent Authentication
    // =========================================================================

    // Current logged-in user check
    if ($route === '/auth/me') {
        requireMethod('GET');
        $me = currentUser(false);
        if ($me) {
            $me['residentProfile'] = userPortalSummary($me);
        }
        respond($me);
    }

    // Login with Email or Username & Password
    if ($route === '/auth/login' && $method === 'POST') {
        requireSameOrigin();
        $data = jsonBody();
        $identifier = null;
        foreach (['identifier', 'username', 'email'] as $field) {
            $candidate = inputString($data, $field, 320);
            if ($candidate !== null && $candidate !== '') {
                $identifier = strtolower($candidate);
                break;
            }
        }
        $password = (string) ($data['password'] ?? '');
        if ($identifier === null) throw new ApiError(400, 'Please enter your email address or username.');
        if ($password === '') throw new ApiError(400, 'Please enter your password.');

        $usernameColumn = database()->query("SHOW COLUMNS FROM users LIKE 'username'")->fetch();
        if ($usernameColumn) {
            $stmt = database()->prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? ORDER BY (LOWER(email) = ?) DESC LIMIT 1');
            $stmt->execute([$identifier, $identifier, $identifier]);
        } else {
            $stmt = database()->prepare('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1');
            $stmt->execute([$identifier]);
        }
        $user = $stmt->fetch();
        if (!$user && $usernameColumn) {
            $stmt = database()->prepare('SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1');
            $stmt->execute([$identifier]);
            $user = $stmt->fetch();
        }
        if (!$user) {
            $stmt = database()->prepare('SELECT * FROM users WHERE LOWER(name) = ? LIMIT 1');
            $stmt->execute([$identifier]);
            $user = $stmt->fetch();
        }

        if (!$user || empty($user['passwordHash']) || !password_verify($password, $user['passwordHash'])) {
            usleep(random_int(250000, 500000));
            throw new ApiError(401, 'Incorrect email/username or password. Please check your details and try again.');
        }
        if (($user['account_status'] ?? 'active') !== 'active') {
            $rtCheck = database()->prepare('SELECT status, rejectionReason, infoRequestNote FROM resident_teachers WHERE userId = ? OR LOWER(email) = LOWER(?) LIMIT 1');
            $rtCheck->execute([(int) $user['id'], (string) ($user['email'] ?? '')]);
            $rtRow = $rtCheck->fetch();
            if ($rtRow) {
                $rtStatus = (string) ($rtRow['status'] ?? '');
                if ($rtStatus === 'pending') {
                    throw new ApiError(403, 'Your resident registration is pending administrator approval. Your Residents Portal login will activate once approved.');
                }
                if ($rtStatus === 'under_review') {
                    $note = !empty($rtRow['infoRequestNote']) ? ' Note: ' . $rtRow['infoRequestNote'] : '';
                    throw new ApiError(403, 'Your resident registration is currently under administrator review.' . $note);
                }
                if ($rtStatus === 'rejected') {
                    $reason = !empty($rtRow['rejectionReason']) ? ' Reason: ' . $rtRow['rejectionReason'] : '';
                    throw new ApiError(403, 'Your resident application was rejected.' . $reason);
                }
                if ($rtStatus === 'suspended') {
                    throw new ApiError(403, 'Your Residents Portal account has been suspended. Please contact a network administrator.');
                }
            }
            throw new ApiError(403, 'This account is inactive. Please contact a network administrator.');
        }

        if (password_needs_rehash($user['passwordHash'], PASSWORD_BCRYPT, ['cost' => 12])) {
            database()->prepare('UPDATE users SET passwordHash = ? WHERE id = ? AND passwordHash = ?')
                ->execute([password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]), $user['id'], $user['passwordHash']]);
        }
        database()->prepare('UPDATE users SET lastSignedIn = NOW() WHERE id = ?')->execute([$user['id']]);

        $sessionToken = signSession($user);
        setcookie('ptrp_session', $sessionToken, cookieOptions(time() + (86400 * 30)));
        setcookie('webdev_app_session', '', cookieOptions(time() - 3600));

        respond([
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'username' => $user['username'] ?? null,
            'email' => $user['email'],
            'role' => $user['role'],
            'account_status' => $user['account_status'] ?? 'active',
            'account_type' => $user['account_type'] ?? 'public',
            'residentProfile' => userPortalSummary($user),
            'lastSignedIn' => date('c'),
        ]);
    }

    // Registration for users / residents
    if ($route === '/auth/register' && $method === 'POST') {
        requireSameOrigin();
        $data = jsonBody();
        $name = inputString($data, 'name', 255, true);
        $email = strtolower((string) inputString($data, 'email', 320, true));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError(400, 'Please provide a valid email address.');
        $password = (string) ($data['password'] ?? '');
        if (strlen($password) < 8) throw new ApiError(400, 'Password must be at least 8 characters long.');

        // Check if email already registered
        $check = database()->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            throw new ApiError(409, 'An account with this email is already registered. Please log in.');
        }

        $role = 'user';

        $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        $stmt = database()->prepare('INSERT INTO users (name, email, passwordHash, role, loginMethod, lastSignedIn) VALUES (?, ?, ?, ?, \'local\', NOW())');
        $stmt->execute([$name, $email, $passwordHash, $role]);
        $newId = (int) database()->lastInsertId();

        $fetch = database()->prepare('SELECT id, name, email, role, lastSignedIn FROM users WHERE id = ?');
        $fetch->execute([$newId]);
        $newUser = $fetch->fetch();

        $sessionToken = signSession($newUser);
        setcookie('ptrp_session', $sessionToken, cookieOptions(time() + (86400 * 30)));

        respond($newUser, 201);
    }

    // Logout
    if ($route === '/auth/logout' && $method === 'POST') {
        requireSameOrigin();
        setcookie('ptrp_session', '', cookieOptions(time() - 3600));
        setcookie('webdev_app_session', '', cookieOptions(time() - 3600));
        respond(['success' => true]);
    }

    // Email delivery is not configured; do not generate or expose reset tokens.
    if ($route === '/auth/forgot-password' && $method === 'POST') {
        requireSameOrigin();
        throw new ApiError(503, 'Password recovery is not configured. Please contact a network administrator.');
    }

    // Do not accept reset tokens until a verified email delivery flow is configured.
    if ($route === '/auth/reset-password' && $method === 'POST') {
        requireSameOrigin();
        throw new ApiError(503, 'Password recovery is not configured. Please contact a network administrator.');
    }

    // Change password (authenticated user)
    if ($route === '/auth/change-password' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser(true);
        $data = jsonBody();
        $currentPassword = (string) ($data['currentPassword'] ?? '');
        $newPassword = (string) ($data['newPassword'] ?? '');
        if (strlen($newPassword) < 8) throw new ApiError(400, 'New password must be at least 8 characters.');

        $stmt = database()->prepare('SELECT passwordHash FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$user['id']]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($currentPassword, $row['passwordHash'] ?? '')) {
            throw new ApiError(400, 'Current password is incorrect.');
        }

        $passwordHash = password_hash($newPassword, PASSWORD_BCRYPT, ['cost' => 12]);
        database()->prepare('UPDATE users SET passwordHash = ? WHERE id = ?')->execute([$passwordHash, $user['id']]);
        respond(['success' => true, 'message' => 'Password changed successfully.']);
    }

    // =========================================================================
    // Public Content Endpoints
    // =========================================================================

    if (preg_match('#^/content/([a-zA-Z0-9_-]{1,120})$#', $route, $matches) && $method === 'GET') {
        try {
            $statement = database()->prepare("SELECT id, slug, title, summary, body, status, updatedBy, createdAt, updatedAt FROM siteContent WHERE slug = ? AND status = 'published' LIMIT 1");
            $statement->execute([$matches[1]]);
            respond($statement->fetch() ?: null);
        } catch (Throwable $error) {
            error_log('PTRP content slug endpoint failure: ' . $error->getMessage());
            respond(null);
        }
    }
    if ($route === '/content' && $method === 'GET') {
        try {
            respond(database()->query("SELECT id, slug, title, summary, body, status, createdAt, updatedAt FROM siteContent WHERE status = 'published' ORDER BY updatedAt DESC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP content endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/settings' && $method === 'GET') {
        $settings = [
            'siteName' => 'PTR Alumni Network',
            'tagline' => 'Inspire, Educate and Empower.',
            'primaryColor' => '#0b2347',
            'accentColor' => '#0098d9',
        ];
        try {
            $tableExists = database()->query("SHOW TABLES LIKE 'websiteSettings'")->fetchColumn();
            if ($tableExists) {
                foreach (database()->query('SELECT settingKey, settingValue FROM websiteSettings')->fetchAll() as $row) {
                    if (isPublicWebsiteSetting((string) $row['settingKey'])) {
                        $settings[$row['settingKey']] = $row['settingValue'];
                    }
                }
            }
        } catch (Throwable $error) {
            error_log('PTRP settings endpoint database failure: ' . $error->getMessage());
        }
        respond($settings);
    }
    if ($route === '/navigation' && $method === 'GET') {
        try {
            $tableExists = database()->query("SHOW TABLES LIKE 'navigationItems'")->fetchColumn();
            if ($tableExists) {
                respond(database()->query("SELECT id, label, href, parentId, sortOrder FROM navigationItems WHERE status = 'published' AND isVisible = 1 ORDER BY sortOrder ASC, id ASC")->fetchAll());
            }
        } catch (Throwable $error) {
            error_log('PTRP navigation endpoint failure: ' . $error->getMessage());
        }
        respond([
            ['id' => 1, 'label' => 'Home', 'href' => '/', 'parentId' => null, 'sortOrder' => 1],
            ['id' => 2, 'label' => 'About', 'href' => '/about', 'parentId' => null, 'sortOrder' => 2],
            ['id' => 3, 'label' => 'Model Schools', 'href' => '/network', 'parentId' => null, 'sortOrder' => 3],
            ['id' => 4, 'label' => 'Impact', 'href' => '/impact', 'parentId' => null, 'sortOrder' => 4],
            ['id' => 5, 'label' => 'News & Activities', 'href' => '/news', 'parentId' => null, 'sortOrder' => 5],
            ['id' => 6, 'label' => 'Gallery', 'href' => '/gallery', 'parentId' => null, 'sortOrder' => 6],
            ['id' => 7, 'label' => 'Alumni', 'href' => '/alumni', 'parentId' => null, 'sortOrder' => 7],
            ['id' => 8, 'label' => 'Resident Teachers', 'href' => '/residents', 'parentId' => null, 'sortOrder' => 8],
            ['id' => 9, 'label' => 'Program Team', 'href' => '/team', 'parentId' => null, 'sortOrder' => 9],
            ['id' => 10, 'label' => 'Resources', 'href' => '/resources', 'parentId' => null, 'sortOrder' => 10],
            ['id' => 11, 'label' => 'Partners', 'href' => '/partners', 'parentId' => null, 'sortOrder' => 11],
            ['id' => 12, 'label' => 'Join & Contact', 'href' => '/contact', 'parentId' => null, 'sortOrder' => 12],
        ]);
    }
    if (preg_match('#^/banners/([a-zA-Z0-9_-]{1,80})$#', $route, $matches) && $method === 'GET') {
        try {
            $slug = $matches[1];
            $statement = database()->prepare('SELECT slug, eyebrow, title, description, imageUrl, imageAlt, imagePosition, isVisible FROM pageBanners WHERE slug = ? LIMIT 1');
            $statement->execute([$slug]);
            $banner = $statement->fetch();

            $slidesStmt = database()->prepare('SELECT id, pageSlug, imageUrl, title, caption, altText, imagePosition, sortOrder, isEnabled FROM pageSlides WHERE pageSlug = ? AND isEnabled = 1 ORDER BY sortOrder ASC, id ASC');
            $slidesStmt->execute([$slug]);
            $slides = $slidesStmt->fetchAll();

            $appStmt = database()->prepare('SELECT slug, transitionEffect, intervalMs, overlayOpacity, glassBlurPx, themePreset FROM pageAppearance WHERE slug = ? LIMIT 1');
            $appStmt->execute([$slug]);
            $appearance = $appStmt->fetch();

            if (!$banner && !$slides && !$appearance) {
                respond(null);
            }
            $result = $banner ?: [
                'slug' => $slug,
                'eyebrow' => '',
                'title' => '',
                'description' => '',
                'imageUrl' => '',
                'imageAlt' => '',
                'imagePosition' => 'center',
                'isVisible' => 1,
            ];
            $result['slides'] = $slides ?: [];
            $result['appearance'] = $appearance ? [
                'transitionEffect' => $appearance['transitionEffect'],
                'intervalMs' => (int) $appearance['intervalMs'],
                'overlayOpacity' => (float) $appearance['overlayOpacity'],
                'glassBlurPx' => (int) $appearance['glassBlurPx'],
                'themePreset' => $appearance['themePreset'],
            ] : null;
            respond($result);
        } catch (Throwable $error) {
            error_log('PTRP banners endpoint failure: ' . $error->getMessage());
            respond(null);
        }
    }
    if ($route === '/schools' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM schools WHERE status = 'published' ORDER BY name ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP schools endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/teachers' && $method === 'GET') {
        try {
            respond(database()->query("SELECT t.*, s.name AS schoolName FROM teachers t LEFT JOIN schools s ON s.id = t.schoolId WHERE t.status = 'approved' ORDER BY t.fullName ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP teachers endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/alumni' && $method === 'GET') {
        try {
            $rows = database()->query("SELECT a.id, a.fullName, a.email, a.phone, a.graduationYear, a.schoolId, a.bio, a.status, a.createdAt, a.updatedAt, s.name AS schoolName, NULL AS position, NULL AS photoUrl
                FROM alumni a LEFT JOIN schools s ON s.id = a.schoolId
                WHERE a.status = 'approved'
                UNION ALL
                SELECT rt.id, rt.fullName, rt.email, rt.phone, NULL AS graduationYear, s.id AS schoolId, rt.bio, 'approved' AS status, rt.createdAt, rt.updatedAt, s.name AS schoolName, rt.position, rt.photoUrl
                FROM resident_teachers rt
                LEFT JOIN schools s ON LOWER(s.name) = LOWER(rt.modelSchool)
                WHERE rt.status = 'published' AND rt.isAlumni = 1
                ORDER BY fullName ASC")->fetchAll();
            respond($rows);
        } catch (Throwable $error) {
            error_log('PTRP alumni endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/news' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM newsArticles WHERE status = 'published' ORDER BY COALESCE(publishedAt, createdAt) DESC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP news endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if (preg_match('#^/news/([a-zA-Z0-9_-]{1,120})$#', $route, $matches) && $method === 'GET') {
        try {
            $statement = database()->prepare("SELECT * FROM newsArticles WHERE slug = ? AND status = 'published' LIMIT 1");
            $statement->execute([$matches[1]]);
            respond($statement->fetch() ?: null);
        } catch (Throwable $error) {
            error_log('PTRP news slug endpoint failure: ' . $error->getMessage());
            respond(null);
        }
    }
    if ($route === '/gallery' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM galleryItems WHERE status = 'approved' ORDER BY createdAt DESC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP gallery endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/best-practices' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM bestPractices WHERE status = 'published' ORDER BY updatedAt DESC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP best-practices endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    // ---------- Program Coordinators & Mentors (public) ----------
    if ($route === '/coordinators' && $method === 'GET') {
        try {
            respond(database()->query("SELECT *, 'coordinator' AS role FROM coordinators WHERE status = 'published' AND isVisible = 1 ORDER BY displayOrder ASC, fullName ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP coordinators endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }
    if ($route === '/mentors' && $method === 'GET') {
        try {
            respond(database()->query("SELECT *, 'mentor' AS role FROM mentors WHERE status = 'published' AND isVisible = 1 ORDER BY displayOrder ASC, fullName ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP mentors endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    // =========================================================================
    // Interactive A4 Forms - Public & Authenticated Member Endpoints
    // =========================================================================
    if ($route === '/forms/upload' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser(false);
        $ipHash = hash_hmac('sha256', clientIp(), getSessionSecret());
        if (!$user || !in_array((string) ($user['role'] ?? ''), ['admin', 'super_admin', 'editor'], true)) {
            $rl = database()->prepare('SELECT COUNT(*) FROM formAttachments WHERE ipHash = ? AND createdAt >= DATE_SUB(NOW(), INTERVAL 1 HOUR)');
            $rl->execute([$ipHash]);
            if ((int) $rl->fetchColumn() >= 30) {
                throw new ApiError(429, 'Too many uploads from this connection. Please try again later.');
            }
        }
        $data = jsonBody();
        $filename = inputString($data, 'filename', 255, true);
        $mimeType = inputString($data, 'mimeType', 120, true);
        $formType = inputString($data, 'formType', 64, true);
        $fieldName = inputString($data, 'fieldName', 100, true);
        $base64 = inputString($data, 'base64', 14000000, true);
        $bytes = base64_decode($base64, true);
        if ($bytes === false || strlen($bytes) !== (int) ($data['size'] ?? -1) || strlen($bytes) > 10485760) {
            throw new ApiError(400, 'Upload size validation failed (maximum 10 MB).');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detected = $finfo->buffer($bytes) ?: '';
        $allowed = [
            'image/png', 'image/jpeg', 'image/webp', 'image/gif',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
        ];
        if (!in_array($mimeType, $allowed, true) || ($detected !== $mimeType && !($mimeType === 'application/msword' && $detected === 'application/octet-stream'))) {
            throw new ApiError(400, 'Unsupported or mismatched file type. Please upload JPG, PNG, WebP, PDF, DOCX, or TXT.');
        }
        $directory = uploadDirectory();
        if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
            throw new ApiError(500, 'Upload directory is unavailable.');
        }
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        $key = 'a4_' . bin2hex(random_bytes(16)) . ($extension !== '' ? '.' . preg_replace('/[^a-z0-9]/', '', $extension) : '');
        if (file_put_contents($directory . '/' . $key, $bytes, LOCK_EX) === false) {
            throw new ApiError(500, 'Could not save uploaded attachment.');
        }
        $url = publicApiUrl(basePath() . '/uploads/' . rawurlencode($key));
        $stmt = database()->prepare(
            'INSERT INTO formAttachments (submissionId, formType, fieldName, originalFilename, storageKey, url, mimeType, size, uploadedBy, ipHash)
             VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$formType, $fieldName, basename($filename), $key, $url, $mimeType, strlen($bytes), $user['id'] ?? null, $ipHash]);
        $attachmentId = (int) database()->lastInsertId();
        respond([
            'id' => $attachmentId,
            'formType' => $formType,
            'fieldName' => $fieldName,
            'originalFilename' => basename($filename),
            'url' => $url,
            'mimeType' => $mimeType,
            'size' => strlen($bytes),
        ], 201);
    }

    if ($route === '/forms/drafts' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser(false);
        $ipHash = hash_hmac('sha256', clientIp(), getSessionSecret());
        $data = jsonBody();
        $formType = inputString($data, 'formType', 64, true);
        $formTitle = inputString($data, 'formTitle', 255, true);
        $submitterName = inputString($data, 'submitterName', 255);
        $submitterEmail = inputString($data, 'submitterEmail', 320);
        if ($submitterEmail !== null && $submitterEmail !== '' && !filter_var($submitterEmail, FILTER_VALIDATE_EMAIL)) {
            throw new ApiError(400, 'Please enter a valid email address.');
        }
        $signatureUrl = inputString($data, 'signatureUrl', 700);
        if ($signatureUrl && !cmsUrlIsValid($signatureUrl)) {
            throw new ApiError(400, 'Invalid signature reference.');
        }
        $payload = $data['payload'] ?? [];
        if (!is_array($payload)) throw new ApiError(400, 'Invalid form payload.');
        $payloadJson = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($payloadJson === false || strlen($payloadJson) > 5000000) {
            throw new ApiError(400, 'Form draft payload exceeds limit.');
        }
        $attachmentIds = is_array($data['attachmentIds'] ?? null) ? $data['attachmentIds'] : [];
        $referenceNumber = inputString($data, 'referenceNumber', 40);
        $editToken = inputString($data, 'editToken', 128);

        if ($referenceNumber) {
            $find = database()->prepare('SELECT * FROM formSubmissions WHERE referenceNumber = ? LIMIT 1');
            $find->execute([$referenceNumber]);
            $existing = $find->fetch();
            if ($existing) {
                $isOwner = ($user && (int) $existing['userId'] === (int) $user['id'])
                    || ($user && isAdminRole((string) ($user['role'] ?? '')))
                    || ($editToken && $existing['editTokenHash'] && hash_equals((string) $existing['editTokenHash'], hash('sha256', $editToken)));
                if (!$isOwner) throw new ApiError(403, 'You do not have permission to update this draft.');
                if ($existing['status'] !== 'draft') throw new ApiError(409, 'Only saved drafts can be edited.');

                database()->prepare(
                    'UPDATE formSubmissions SET formTitle = ?, submitterName = ?, submitterEmail = ?, payloadJson = ?, signatureUrl = ?, userId = COALESCE(userId, ?) WHERE id = ?'
                )->execute([$formTitle, $submitterName, $submitterEmail, $payloadJson, $signatureUrl, $user['id'] ?? null, (int) $existing['id']]);
                linkFormAttachments((int) $existing['id'], $attachmentIds, $ipHash, $user['id'] ?? null);
                $updated = database()->prepare('SELECT id, referenceNumber, formType, formTitle, submitterName, submitterEmail, status, signatureUrl, submittedAt, updatedAt FROM formSubmissions WHERE id = ?');
                $updated->execute([(int) $existing['id']]);
                $row = $updated->fetch();
                $row['attachments'] = loadSubmissionAttachments((int) $existing['id']);
                respond($row);
            }
        }

        $newRef = generateFormReference((string) $formType);
        $newEditToken = bin2hex(random_bytes(16));
        $editTokenHash = hash('sha256', $newEditToken);
        $stmt = database()->prepare(
            'INSERT INTO formSubmissions (referenceNumber, editTokenHash, formType, formTitle, userId, submitterName, submitterEmail, status, payloadJson, signatureUrl, ipHash)
             VALUES (?, ?, ?, ?, ?, ?, ?, \'draft\', ?, ?, ?)'
        );
        $stmt->execute([
            $newRef, $editTokenHash, $formType, $formTitle, $user['id'] ?? null,
            $submitterName, $submitterEmail, $payloadJson, $signatureUrl, $ipHash
        ]);
        $newId = (int) database()->lastInsertId();
        linkFormAttachments($newId, $attachmentIds, $ipHash, $user['id'] ?? null);

        $fetch = database()->prepare('SELECT id, referenceNumber, formType, formTitle, submitterName, submitterEmail, status, signatureUrl, submittedAt, updatedAt FROM formSubmissions WHERE id = ?');
        $fetch->execute([$newId]);
        $row = $fetch->fetch();
        $row['editToken'] = $newEditToken;
        $row['attachments'] = loadSubmissionAttachments($newId);
        respond($row, 201);
    }

    if ($route === '/forms/drafts/lookup' && $method === 'GET') {
        $reference = trim((string) ($_GET['reference'] ?? ''));
        $token = trim((string) ($_GET['token'] ?? ''));
        if ($reference === '') throw new ApiError(400, 'Reference number is required.');
        $user = currentUser(false);
        $stmt = database()->prepare('SELECT * FROM formSubmissions WHERE referenceNumber = ? LIMIT 1');
        $stmt->execute([$reference]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'No saved form was found for that reference number.');
        $authorized = ($user && isAdminRole((string) ($user['role'] ?? '')))
            || ($user && (int) $row['userId'] === (int) $user['id'])
            || ($token !== '' && $row['editTokenHash'] && hash_equals((string) $row['editTokenHash'], hash('sha256', $token)));
        if (!$authorized) throw new ApiError(403, 'Authorization token or signed-in owner account is required to open this draft.');
        $row['payload'] = json_decode((string) $row['payloadJson'], true) ?: [];
        unset($row['payloadJson'], $row['editTokenHash'], $row['ipHash']);
        $row['attachments'] = loadSubmissionAttachments((int) $row['id']);
        respond($row);
    }

    if ($route === '/forms/my-submissions' && $method === 'GET') {
        $user = currentUser(true);
        $stmt = database()->prepare(
            'SELECT id, referenceNumber, formType, formTitle, submitterName, submitterEmail, status, payloadJson, signatureUrl, linkedEntityType, linkedEntityId, submittedAt, reviewedAt, reviewNotes, createdAt, updatedAt
             FROM formSubmissions
             WHERE userId = ? OR (submitterEmail IS NOT NULL AND LOWER(submitterEmail) = LOWER(?))
             ORDER BY updatedAt DESC LIMIT 100'
        );
        $stmt->execute([$user['id'], (string) ($user['email'] ?? '')]);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$r) {
            $r['payload'] = json_decode((string) $r['payloadJson'], true) ?: [];
            unset($r['payloadJson']);
            $r['attachments'] = loadSubmissionAttachments((int) $r['id']);
        }
        respond($rows);
    }

    if ($route === '/forms/submit' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser(false);
        $ipHash = hash_hmac('sha256', clientIp(), getSessionSecret());
        $data = jsonBody();
        $honeypot = inputString($data, 'website', 500);
        if ($honeypot !== null && $honeypot !== '') {
            throw new ApiError(400, 'Submission could not be completed. Please review the form and try again.');
        }
        if (!$user || !in_array((string) ($user['role'] ?? ''), ['admin', 'super_admin', 'editor'], true)) {
            $rl = database()->prepare("SELECT COUNT(*) FROM formSubmissions WHERE ipHash = ? AND status != 'draft' AND createdAt >= DATE_SUB(NOW(), INTERVAL 1 HOUR)");
            $rl->execute([$ipHash]);
            if ((int) $rl->fetchColumn() >= 15) {
                throw new ApiError(429, 'Too many form submissions from this connection. Please try again later.');
            }
        }

        $formType = inputString($data, 'formType', 64, true);
        $formTitle = inputString($data, 'formTitle', 255, true);
        $submitterName = inputString($data, 'submitterName', 255);
        $submitterEmail = inputString($data, 'submitterEmail', 320);
        if ($submitterEmail !== null && $submitterEmail !== '' && !filter_var($submitterEmail, FILTER_VALIDATE_EMAIL)) {
            throw new ApiError(400, 'Please enter a valid email address.');
        }
        $signatureUrl = inputString($data, 'signatureUrl', 700);
        if ($signatureUrl && !cmsUrlIsValid($signatureUrl)) {
            throw new ApiError(400, 'Invalid signature reference.');
        }
        $payload = $data['payload'] ?? [];
        if (!is_array($payload)) throw new ApiError(400, 'Invalid form payload.');
        $sanitizedPayload = $payload;
        unset($sanitizedPayload['password'], $sanitizedPayload['confirmPassword']);
        $payloadJson = json_encode($sanitizedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($payloadJson === false || strlen($payloadJson) > 5000000) {
            throw new ApiError(400, 'Form payload exceeds allowed size.');
        }
        $attachmentIds = is_array($data['attachmentIds'] ?? null) ? $data['attachmentIds'] : [];
        $referenceNumber = inputString($data, 'referenceNumber', 40);
        $editToken = inputString($data, 'editToken', 128);

        $linkedEntityType = null;
        $linkedEntityId = null;
        $deliveryStatus = null;
        $deliveryMessage = null;

        // Dispatch domain-specific persistence so all existing modules stay in sync
        if ($formType === 'resident_registration') {
            $regPayload = array_merge($payload, [
                'fullName' => trim((string) ($payload['fullName'] ?? $submitterName ?? '')),
                'email' => strtolower(trim((string) ($payload['email'] ?? $submitterEmail ?? ''))),
            ]);
            $createdResident = registerResidentApplication($regPayload, $user, false);
            $linkedEntityType = 'resident_teachers';
            $linkedEntityId = (int) $createdResident['id'];
        } elseif ($formType === 'alumni_membership') {
            $fullName = trim((string) ($payload['name'] ?? $submitterName ?? ''));
            $email = strtolower(trim((string) ($payload['email'] ?? $submitterEmail ?? '')));
            if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                throw new ApiError(400, 'Full name and a valid email address are required.');
            }
            $schoolId = null;
            $schoolName = trim((string) ($payload['school'] ?? ''));
            if ($schoolName !== '') {
                $scStmt = database()->prepare('SELECT id FROM schools WHERE LOWER(name) = LOWER(?) LIMIT 1');
                $scStmt->execute([$schoolName]);
                $scRow = $scStmt->fetch();
                if ($scRow) $schoolId = (int) $scRow['id'];
            }
            $gradYear = isset($payload['year']) && is_numeric($payload['year']) ? (int) $payload['year'] : null;
            $bioText = trim((string) ($payload['bio'] ?? ''));
            $ttcInfo = trim((string) ($payload['ttc'] ?? ''));
            $districtInfo = trim((string) ($payload['district'] ?? ''));
            $metaLine = implode(' · ', array_filter([$ttcInfo ? "Host TTC: $ttcInfo" : '', $schoolName ? "School: $schoolName" : '', $districtInfo ? "District: $districtInfo" : '']));
            $fullBio = trim($metaLine . ($metaLine && $bioText ? "\n\n" : '') . $bioText);
            $alStmt = database()->prepare('INSERT INTO alumni (fullName, email, phone, graduationYear, schoolId, bio, status) VALUES (?, ?, ?, ?, ?, ?, \'pending\')');
            $alStmt->execute([$fullName, $email, substr((string) ($payload['phone'] ?? ''), 0, 64) ?: null, $gradYear, $schoolId, $fullBio ?: null]);
            $linkedEntityType = 'alumni';
            $linkedEntityId = (int) database()->lastInsertId();
            notifyAdmins('alumni_membership_submission', 'New alumni membership form', $fullName . ' submitted an A4 Alumni Membership application.', '/admin');
        } elseif ($formType === 'contact_inquiry') {
            $senderName = trim((string) ($payload['name'] ?? $submitterName ?? ''));
            $senderEmail = strtolower(trim((string) ($payload['email'] ?? $submitterEmail ?? '')));
            $subject = trim((string) ($payload['subject'] ?? 'Official PTR Alumni Network Inquiry'));
            $messageText = trim((string) ($payload['message'] ?? ''));
            if ($senderName === '' || !filter_var($senderEmail, FILTER_VALIDATE_EMAIL) || $messageText === '') {
                throw new ApiError(400, 'Name, valid email, and message are required.');
            }
            $submissionKey = strtolower(trim((string) ($data['submissionKey'] ?? '')));
            if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $submissionKey)) {
                $submissionKey = sprintf(
                    '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
                    random_int(0, 0xffff), random_int(0, 0xffff), random_int(0, 0xffff),
                    random_int(0, 0x0fff) | 0x4000, random_int(0, 0x3fff) | 0x8000,
                    random_int(0, 0xffff), random_int(0, 0xffff), random_int(0, 0xffff)
                );
            }
            $cmInsert = database()->prepare('INSERT INTO contactMessages (submissionKey, senderName, senderEmail, subject, message, ipHash) VALUES (?, ?, ?, ?, ?, ?)');
            $cmInsert->execute([$submissionKey, $senderName, $senderEmail, substr($subject, 0, 200), substr($messageText, 0, 10000), $ipHash]);
            $linkedEntityType = 'contactMessages';
            $linkedEntityId = (int) database()->lastInsertId();
            $delivery = deliverContactMessage($linkedEntityId);
            $deliveryStatus = $delivery['deliveryStatus'] ?? null;
            $deliveryMessage = $delivery['message'] ?? null;
        }

        // Persist or promote draft in formSubmissions
        $submissionId = 0;
        $finalRef = generateFormReference((string) $formType);
        if ($referenceNumber) {
            $find = database()->prepare('SELECT * FROM formSubmissions WHERE referenceNumber = ? LIMIT 1');
            $find->execute([$referenceNumber]);
            $existing = $find->fetch();
            if ($existing && $existing['status'] === 'draft') {
                $isOwner = ($user && (int) $existing['userId'] === (int) $user['id'])
                    || ($user && isAdminRole((string) ($user['role'] ?? '')))
                    || ($editToken && $existing['editTokenHash'] && hash_equals((string) $existing['editTokenHash'], hash('sha256', $editToken)));
                if ($isOwner) {
                    $submissionId = (int) $existing['id'];
                    $finalRef = (string) $existing['referenceNumber'];
                    database()->prepare(
                        'UPDATE formSubmissions SET formTitle = ?, submitterName = ?, submitterEmail = ?, status = \'submitted\', payloadJson = ?, signatureUrl = ?, linkedEntityType = ?, linkedEntityId = ?, submittedAt = NOW(), userId = COALESCE(userId, ?) WHERE id = ?'
                    )->execute([$formTitle, $submitterName, $submitterEmail, $payloadJson, $signatureUrl, $linkedEntityType, $linkedEntityId, $user['id'] ?? null, $submissionId]);
                }
            }
        }
        if ($submissionId === 0) {
            $ins = database()->prepare(
                'INSERT INTO formSubmissions (referenceNumber, formType, formTitle, userId, submitterName, submitterEmail, status, payloadJson, signatureUrl, linkedEntityType, linkedEntityId, ipHash, submittedAt)
                 VALUES (?, ?, ?, ?, ?, ?, \'submitted\', ?, ?, ?, ?, ?, NOW())'
            );
            $ins->execute([
                $finalRef, $formType, $formTitle, $user['id'] ?? null,
                $submitterName, $submitterEmail, $payloadJson, $signatureUrl,
                $linkedEntityType, $linkedEntityId, $ipHash
            ]);
            $submissionId = (int) database()->lastInsertId();
        }
        linkFormAttachments($submissionId, $attachmentIds, $ipHash, $user['id'] ?? null);

        $resp = [
            'id' => $submissionId,
            'referenceNumber' => $finalRef,
            'formType' => $formType,
            'formTitle' => $formTitle,
            'status' => 'submitted',
            'linkedEntityType' => $linkedEntityType,
            'linkedEntityId' => $linkedEntityId,
            'attachments' => loadSubmissionAttachments($submissionId),
        ];
        if ($deliveryStatus !== null) {
            $resp['deliveryStatus'] = $deliveryStatus;
            $resp['deliveryMessage'] = $deliveryMessage;
        }
        respond($resp, 201);
    }

    // =========================================================================
    // Public Content, Best Practices Library & Residents Portal Endpoints
    // =========================================================================
    if ($route === '/analytics/page-views' && $method === 'POST') {
        $data = jsonBody();
        $path = inputString($data, 'path', 255, true);
        $referrer = inputString($data, 'referrer', 500);
        database()->prepare('INSERT INTO page_views (path, referrer) VALUES (?, ?)')->execute([$path, $referrer]);
        respond(['success' => true]);
    }

    if ($route === '/partners' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM partners WHERE status = 'published' ORDER BY displayOrder ASC, name ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP partners endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    if ($route === '/resources' && $method === 'GET') {
        try {
            $user = currentUser(false);
            $allowResidentsOnly = false;
            if ($user) {
                if (isAdminRole((string) ($user['role'] ?? '')) || ($user['role'] ?? '') === 'editor') {
                    $allowResidentsOnly = true;
                } else {
                    $rp = userPortalSummary($user);
                    if ($rp && in_array((string) ($rp['status'] ?? ''), ['approved', 'published'], true)) {
                        $allowResidentsOnly = true;
                    }
                }
            }
            $sql = "SELECT * FROM resources WHERE status = 'published'";
            if (!$allowResidentsOnly) {
                $sql .= " AND accessLevel = 'public'";
            }
            $sql .= " ORDER BY displayOrder ASC, title ASC";
            respond(database()->query($sql)->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP resources endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    if (preg_match('#^/resources/(\d+)/download$#', $route, $matches) && $method === 'POST') {
        database()->prepare("UPDATE resources SET downloadCount = downloadCount + 1 WHERE id = ? AND status = 'published'")
            ->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    if ($route === '/impact' && $method === 'GET') {
        try {
            respond(database()->query("SELECT * FROM impactRecords WHERE status = 'published' ORDER BY displayOrder ASC, id ASC")->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP impact endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    if ($route === '/gallery-albums' && $method === 'GET') {
        try {
            respond(database()->query(
                "SELECT ga.*, (SELECT COUNT(*) FROM galleryItems gi WHERE gi.albumSlug = ga.slug AND gi.status = 'approved') AS photoCount
                 FROM galleryAlbums ga
                 WHERE ga.status = 'published'
                 ORDER BY ga.displayOrder ASC, ga.id ASC"
            )->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP gallery-albums endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    // ---------- Public Best Practices Library & Moderated Discussions ----------
    if ($route === '/public/best-practices' && $method === 'GET') {
        $limit = queryLimit(24, 100);
        $offset = (int) max(0, $_GET['offset'] ?? 0);
        $search = trim((string) ($_GET['search'] ?? ''));
        $school = trim((string) ($_GET['school'] ?? ''));
        $subject = trim((string) ($_GET['subject'] ?? ''));
        $level = trim((string) ($_GET['level'] ?? ''));
        $strategy = trim((string) ($_GET['strategy'] ?? ''));
        $cohort = trim((string) ($_GET['cohort'] ?? ''));
        $featured = $_GET['featured'] ?? '';

        $sql = "SELECT rbp.*,
                       rt.fullName AS teacherName,
                       rt.photoUrl AS teacherPhoto,
                       COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS resolvedSchool,
                       COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) AS resolvedCohort,
                       (SELECT COUNT(*) FROM best_practice_attachments bpa WHERE bpa.practiceId = rbp.id) AS attachmentCount,
                       (SELECT COUNT(*) FROM best_practice_comments bpc WHERE bpc.practiceId = rbp.id AND bpc.status = 'visible') AS commentCount
                FROM resident_best_practices rbp
                LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id
                WHERE rbp.status = 'published'";
        $params = [];
        if ($search !== '') {
            $sql .= " AND (rbp.title LIKE ? OR rbp.description LIKE ? OR rbp.teachingChallenge LIKE ? OR rbp.strategy LIKE ? OR rbp.subject LIKE ? OR rt.fullName LIKE ?)";
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like, $like, $like, $like);
        }
        if ($school !== '') {
            $sql .= " AND COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) = ?";
            $params[] = $school;
        }
        if ($subject !== '') {
            $sql .= " AND (rbp.subject LIKE ? OR rbp.category = ?)";
            $params[] = '%' . $subject . '%';
            $params[] = $subject;
        }
        if ($level !== '') {
            $sql .= " AND rbp.educationLevel = ?";
            $params[] = $level;
        }
        if ($strategy !== '') {
            $sql .= " AND (rbp.category = ? OR rbp.strategy LIKE ?)";
            $params[] = $strategy;
            $params[] = '%' . $strategy . '%';
        }
        if ($cohort !== '') {
            $sql .= " AND COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) = ?";
            $params[] = $cohort;
        }
        if ($featured === '1' || $featured === 'true') {
            $sql .= " AND rbp.isFeatured = 1";
        }
        $sql .= " ORDER BY rbp.isFeatured DESC, rbp.displayOrder ASC, COALESCE(rbp.publishedAt, rbp.updatedAt) DESC LIMIT ? OFFSET ?";
        $params[] = $limit;
        $params[] = $offset;

        $stmt = database()->prepare($sql);
        $stmt->execute($params);
        respond($stmt->fetchAll());
    }

    if (preg_match('#^/public/best-practices/(\d+)$#', $route, $matches) && $method === 'GET') {
        $practiceId = (int) $matches[1];
        $stmt = database()->prepare(
            "SELECT rbp.*,
                    rt.fullName AS teacherName,
                    rt.photoUrl AS teacherPhoto,
                    rt.position AS teacherPosition,
                    COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS resolvedSchool,
                    COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) AS resolvedCohort
             FROM resident_best_practices rbp
             LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id
             WHERE rbp.id = ? AND rbp.status = 'published'
             LIMIT 1"
        );
        $stmt->execute([$practiceId]);
        $practice = $stmt->fetch();
        if (!$practice) throw new ApiError(404, 'Published best practice not found.');

        $attStmt = database()->prepare('SELECT * FROM best_practice_attachments WHERE practiceId = ? ORDER BY id ASC');
        $attStmt->execute([$practiceId]);
        $practice['attachments'] = $attStmt->fetchAll();

        $comStmt = database()->prepare(
            "SELECT id, practiceId, userId, residentTeacherId, authorName, body, status, createdAt
             FROM best_practice_comments
             WHERE practiceId = ? AND status = 'visible'
             ORDER BY createdAt ASC"
        );
        $comStmt->execute([$practiceId]);
        $practice['comments'] = $comStmt->fetchAll();

        $relStmt = database()->prepare(
            "SELECT rbp.id, rbp.title, rbp.category, rbp.subject, rbp.educationLevel, COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS resolvedSchool, rt.fullName AS teacherName, rbp.publishedAt
             FROM resident_best_practices rbp
             LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id
             WHERE rbp.status = 'published' AND rbp.id != ? AND (rbp.category = ? OR rbp.subject = ?)
             ORDER BY rbp.isFeatured DESC, COALESCE(rbp.publishedAt, rbp.updatedAt) DESC LIMIT 3"
        );
        $relStmt->execute([$practiceId, (string) ($practice['category'] ?? ''), (string) ($practice['subject'] ?? '')]);
        $practice['related'] = $relStmt->fetchAll();

        respond($practice);
    }

    if (preg_match('#^/public/best-practices/(\d+)/comments$#', $route, $matches) && $method === 'POST') {
        requireSameOrigin();
        $practiceId = (int) $matches[1];
        $check = database()->prepare("SELECT id, title, userId, teacherId FROM resident_best_practices WHERE id = ? AND status = 'published' LIMIT 1");
        $check->execute([$practiceId]);
        $practice = $check->fetch();
        if (!$practice) throw new ApiError(404, 'Published best practice not found.');

        $user = currentUser(true);
        $residentId = null;
        $authorName = (string) ($user['name'] ?? 'PTRP Member');
        if (!isAdminRole((string) ($user['role'] ?? '')) && ($user['role'] ?? '') !== 'editor') {
            $ctx = requireApprovedResident();
            $residentId = (int) $ctx['resident']['id'];
            $authorName = (string) ($ctx['resident']['fullName'] ?? $authorName);
        }

        $data = jsonBody();
        $body = inputString($data, 'body', 3000, true);

        $ins = database()->prepare(
            "INSERT INTO best_practice_comments (practiceId, userId, residentTeacherId, authorName, body, status)
             VALUES (?, ?, ?, ?, ?, 'visible')"
        );
        $ins->execute([$practiceId, (int) $user['id'], $residentId, $authorName, $body]);
        $commentId = (int) database()->lastInsertId();

        if (!empty($practice['userId']) && (int) $practice['userId'] !== (int) $user['id']) {
            createNotification((int) $practice['userId'], 'practice_comment', 'New comment on your best practice', $authorName . ' commented on "' . $practice['title'] . '".', '/practices/' . $practiceId);
        }

        $fetch = database()->prepare('SELECT * FROM best_practice_comments WHERE id = ? LIMIT 1');
        $fetch->execute([$commentId]);
        respond($fetch->fetch(), 201);
    }

    if (preg_match('#^/public/best-practices/comments/(\d+)/report$#', $route, $matches) && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser(true);
        $commentId = (int) $matches[1];
        $data = jsonBody();
        $reason = inputString($data, 'reason', 500, true);

        $stmt = database()->prepare("UPDATE best_practice_comments SET status = 'reported', reportReason = ?, reportedBy = ? WHERE id = ?");
        $stmt->execute([$reason, (int) $user['id'], $commentId]);
        if ($stmt->rowCount() === 0) throw new ApiError(404, 'Comment not found.');

        notifyAdmins('reported_comment', 'Reported best practice comment', 'A comment (#' . $commentId . ') was reported: ' . $reason, '/admin');
        respond(['success' => true, 'message' => 'Comment flagged for moderator review.']);
    }

    // ---------- Protected Residents Portal Endpoints ----------
    if ($route === '/resident-portal/access-status' && $method === 'GET') {
        $user = currentUser(false);
        if (!$user) {
            respond(['authenticated' => false, 'canAccessPortal' => false, 'status' => 'unauthenticated']);
        }
        $summary = userPortalSummary($user);
        if (!$summary) {
            respond(['authenticated' => true, 'canAccessPortal' => false, 'status' => 'not_registered']);
        }
        $canAccess = in_array((string) ($summary['status'] ?? ''), ['approved', 'published'], true);
        respond([
            'authenticated' => true,
            'canAccessPortal' => $canAccess,
            'status' => $summary['status'],
            'residentId' => $summary['id'],
            'fullName' => $summary['fullName'],
            'modelSchool' => $summary['modelSchool'],
            'cohort' => $summary['cohort'],
            'photoUrl' => $summary['photoUrl'],
            'rejectionReason' => $summary['rejectionReason'],
            'infoRequestNote' => $summary['infoRequestNote'],
            'pendingProfileChanges' => $summary['pendingProfileChanges'],
        ]);
    }

    if ($route === '/resident-portal/dashboard' && $method === 'GET') {
        $ctx = requireApprovedResident();
        $user = $ctx['user'];
        $resident = $ctx['resident'];
        $residentId = (int) $resident['id'];

        $countsStmt = database()->prepare(
            "SELECT
                COUNT(*) AS totalPractices,
                COALESCE(SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END), 0) AS draftPractices,
                COALESCE(SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END), 0) AS pendingPractices,
                COALESCE(SUM(CASE WHEN status = 'changes_requested' THEN 1 ELSE 0 END), 0) AS changesRequestedPractices,
                COALESCE(SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END), 0) AS publishedPractices
             FROM resident_best_practices WHERE teacherId = ?"
        );
        $countsStmt->execute([$residentId]);
        $stats = array_map('intval', $countsStmt->fetch() ?: []);

        $unreadStmt = database()->prepare('SELECT COUNT(*) FROM notifications WHERE userId = ? AND readAt IS NULL');
        $unreadStmt->execute([(int) $user['id']]);
        $stats['unreadNotifications'] = (int) $unreadStmt->fetchColumn();

        $myPracticesStmt = database()->prepare('SELECT * FROM resident_best_practices WHERE teacherId = ? ORDER BY updatedAt DESC LIMIT 10');
        $myPracticesStmt->execute([$residentId]);

        $recentPublished = database()->query(
            "SELECT rbp.id, rbp.title, rbp.category, rbp.subject, rbp.educationLevel, COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS resolvedSchool, rt.fullName AS teacherName, rbp.publishedAt
             FROM resident_best_practices rbp
             LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id
             WHERE rbp.status = 'published'
             ORDER BY COALESCE(rbp.publishedAt, rbp.updatedAt) DESC LIMIT 6"
        )->fetchAll();

        $notifStmt = database()->prepare('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 12');
        $notifStmt->execute([(int) $user['id']]);

        $resident['supportingDocs'] = $resident['supportingDocsJson'] ? (json_decode((string) $resident['supportingDocsJson'], true) ?: []) : [];
        $resident['pendingProfileChanges'] = $resident['pendingProfileChangesJson'] ? (json_decode((string) $resident['pendingProfileChangesJson'], true) ?: null) : null;
        unset($resident['supportingDocsJson'], $resident['pendingProfileChangesJson']);

        respond([
            'resident' => $resident,
            'stats' => $stats,
            'myPractices' => $myPracticesStmt->fetchAll(),
            'recentPublished' => $recentPublished,
            'notifications' => $notifStmt->fetchAll(),
        ]);
    }

    if ($route === '/resident-portal/profile' && $method === 'GET') {
        $ctx = requireApprovedResident();
        $resident = $ctx['resident'];
        $resident['supportingDocs'] = $resident['supportingDocsJson'] ? (json_decode((string) $resident['supportingDocsJson'], true) ?: []) : [];
        $resident['pendingProfileChanges'] = $resident['pendingProfileChangesJson'] ? (json_decode((string) $resident['pendingProfileChangesJson'], true) ?: null) : null;
        unset($resident['supportingDocsJson'], $resident['pendingProfileChangesJson']);
        respond($resident);
    }

    if ($route === '/resident-portal/profile' && $method === 'PUT') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $user = $ctx['user'];
        $resident = $ctx['resident'];
        $residentId = (int) $resident['id'];
        $data = jsonBody();

        $phone = array_key_exists('phone', $data) ? substr(trim((string) $data['phone']), 0, 64) : $resident['phone'];
        $district = array_key_exists('district', $data) ? substr(trim((string) $data['district']), 0, 120) : $resident['district'];
        $sector = array_key_exists('sector', $data) ? substr(trim((string) $data['sector']), 0, 120) : $resident['sector'];
        $position = array_key_exists('position', $data) ? substr(trim((string) $data['position']), 0, 255) : $resident['position'];
        $subjects = array_key_exists('subjects', $data) ? substr(trim((string) $data['subjects']), 0, 5000) : $resident['subjects'];
        $skills = array_key_exists('skills', $data) ? substr(trim((string) $data['skills']), 0, 5000) : $resident['skills'];
        $contributions = array_key_exists('contributions', $data) ? substr(trim((string) $data['contributions']), 0, 5000) : $resident['contributions'];
        $bio = array_key_exists('bio', $data) ? substr(trim((string) $data['bio']), 0, 5000) : $resident['bio'];
        $teachingExperience = array_key_exists('teachingExperience', $data) ? substr(trim((string) $data['teachingExperience']), 0, 120) : $resident['teachingExperience'];
        $qualifications = array_key_exists('qualifications', $data) ? substr(trim((string) $data['qualifications']), 0, 4000) : $resident['qualifications'];
        $photoUrl = array_key_exists('photoUrl', $data) ? substr(trim((string) $data['photoUrl']), 0, 700) : $resident['photoUrl'];
        if ($photoUrl && !cmsUrlIsValid($photoUrl)) throw new ApiError(400, 'Invalid photo URL.');

        $supportingDocsJson = $resident['supportingDocsJson'];
        if (array_key_exists('supportingDocs', $data) && is_array($data['supportingDocs'])) {
            $supportingDocsJson = json_encode($data['supportingDocs'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }

        $publicConsent = array_key_exists('publicConsent', $data) ? (!empty($data['publicConsent']) ? 1 : 0) : (int) ($resident['publicConsent'] ?? 1);
        $publicFieldsJson = $resident['publicFieldsJson'] ?? null;
        if (array_key_exists('publicFields', $data) && is_array($data['publicFields'])) {
            $allowedFields = [
                'showEmail' => !empty($data['publicFields']['showEmail']),
                'showPhone' => !empty($data['publicFields']['showPhone']),
                'showPhoto' => !array_key_exists('showPhoto', $data['publicFields']) || !empty($data['publicFields']['showPhoto']),
                'showBio' => !array_key_exists('showBio', $data['publicFields']) || !empty($data['publicFields']['showBio']),
                'showSchool' => !array_key_exists('showSchool', $data['publicFields']) || !empty($data['publicFields']['showSchool']),
            ];
            $publicFieldsJson = json_encode($allowedFields, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }

        // Controlled institutional fields (modelSchool, cohort, fullName) require admin review if changed
        $requestedChanges = [];
        if (isset($data['requestedModelSchool']) && trim((string) $data['requestedModelSchool']) !== '' && trim((string) $data['requestedModelSchool']) !== (string) $resident['modelSchool']) {
            $requestedChanges['modelSchool'] = substr(trim((string) $data['requestedModelSchool']), 0, 255);
        }
        if (isset($data['requestedCohort']) && trim((string) $data['requestedCohort']) !== '' && trim((string) $data['requestedCohort']) !== (string) $resident['cohort']) {
            $requestedChanges['cohort'] = substr(trim((string) $data['requestedCohort']), 0, 80);
        }
        $pendingChangesJson = $requestedChanges ? json_encode($requestedChanges, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : $resident['pendingProfileChangesJson'];

        database()->prepare(
            'UPDATE resident_teachers SET phone=?, district=?, sector=?, position=?, subjects=?, skills=?, contributions=?, bio=?, teachingExperience=?, qualifications=?, photoUrl=?, supportingDocsJson=?, pendingProfileChangesJson=?, publicConsent=?, publicFieldsJson=? WHERE id=?'
        )->execute([
            $phone ?: null, $district ?: null, $sector ?: null, $position ?: null,
            $subjects ?: null, $skills ?: null, $contributions ?: null, $bio ?: null,
            $teachingExperience ?: null, $qualifications ?: null, $photoUrl ?: null,
            $supportingDocsJson, $pendingChangesJson, $publicConsent, $publicFieldsJson, $residentId,
        ]);

        if ($requestedChanges) {
            notifyAdmins('resident_profile_change_request', 'Resident school/cohort change request', ($resident['fullName'] ?? 'A resident') . ' requested updates to school/cohort details.', '/admin');
        }

        $fetch = database()->prepare('SELECT * FROM resident_teachers WHERE id = ? LIMIT 1');
        $fetch->execute([$residentId]);
        $updated = $fetch->fetch();
        $updated['supportingDocs'] = $updated['supportingDocsJson'] ? (json_decode((string) $updated['supportingDocsJson'], true) ?: []) : [];
        $updated['pendingProfileChanges'] = $updated['pendingProfileChangesJson'] ? (json_decode((string) $updated['pendingProfileChangesJson'], true) ?: null) : null;
        $updated['publicFields'] = $updated['publicFieldsJson'] ? (json_decode((string) $updated['publicFieldsJson'], true) ?: null) : null;
        unset($updated['supportingDocsJson'], $updated['pendingProfileChangesJson'], $updated['publicFieldsJson']);
        respond($updated);
    }

    if ($route === '/resident-portal/upload' && $method === 'POST') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $user = $ctx['user'];
        $data = jsonBody();
        $filename = inputString($data, 'filename', 255, true);
        $mimeType = inputString($data, 'mimeType', 120, true);
        $altText = inputString($data, 'altText', 255);
        $base64 = inputString($data, 'base64', 14000000, true);
        $bytes = base64_decode($base64, true);
        if ($bytes === false || strlen($bytes) !== (int) ($data['size'] ?? -1) || strlen($bytes) > 10485760) {
            throw new ApiError(400, 'Upload size validation failed (max 10 MB).');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detected = $finfo->buffer($bytes) ?: '';
        $allowed = ['image/png','image/jpeg','image/webp','image/gif','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'];
        if (!in_array($mimeType, $allowed, true) || ($detected !== $mimeType && !($mimeType === 'application/msword' && $detected === 'application/octet-stream'))) {
            throw new ApiError(400, 'Unsupported file type. Allowed: JPG, PNG, WebP, PDF, DOC/DOCX, PPT/PPTX, TXT.');
        }
        $directory = uploadDirectory();
        if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
            throw new ApiError(500, 'Upload directory unavailable.');
        }
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        $key = 'res_' . bin2hex(random_bytes(16)) . ($extension !== '' ? '.' . preg_replace('/[^a-z0-9]/', '', $extension) : '');
        if (file_put_contents($directory . '/' . $key, $bytes, LOCK_EX) === false) {
            throw new ApiError(500, 'Could not save uploaded file.');
        }
        $url = publicApiUrl(basePath() . '/uploads/' . rawurlencode($key));
        database()->prepare("INSERT INTO mediaAssets (filename, storageKey, url, mimeType, size, altText, status, uploadedBy) VALUES (?, ?, ?, ?, ?, ?, 'approved', ?)")
            ->execute([basename($filename), $key, $url, $mimeType, strlen($bytes), $altText, (int) $user['id']]);
        respond(['id' => (int) database()->lastInsertId(), 'filename' => basename($filename), 'url' => $url, 'mimeType' => $mimeType, 'size' => strlen($bytes)], 201);
    }

    if ($route === '/resident-portal/best-practices' && $method === 'GET') {
        $ctx = requireApprovedResident();
        $residentId = (int) $ctx['resident']['id'];
        $stmt = database()->prepare('SELECT * FROM resident_best_practices WHERE teacherId = ? ORDER BY updatedAt DESC');
        $stmt->execute([$residentId]);
        $rows = $stmt->fetchAll();
        $attStmt = database()->prepare('SELECT * FROM best_practice_attachments WHERE practiceId = ? ORDER BY id ASC');
        foreach ($rows as &$r) {
            $attStmt->execute([(int) $r['id']]);
            $r['attachments'] = $attStmt->fetchAll();
        }
        respond($rows);
    }

    if ($route === '/resident-portal/best-practices' && $method === 'POST') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $user = $ctx['user'];
        $resident = $ctx['resident'];
        $data = jsonBody();

        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 120, true);
        $description = inputString($data, 'description', 10000, true);
        $modelSchool = inputString($data, 'modelSchool', 255) ?: ($resident['modelSchool'] ?? null);
        $subject = inputString($data, 'subject', 160);
        $educationLevel = inputString($data, 'educationLevel', 120);
        $cohort = inputString($data, 'cohort', 80) ?: ($resident['cohort'] ?? null);
        $teachingChallenge = inputString($data, 'teachingChallenge', 8000);
        $strategy = inputString($data, 'strategy', 255);
        $implementationSteps = inputString($data, 'implementationSteps', 20000);
        $learningOutcomes = inputString($data, 'learningOutcomes', 8000);
        $lessonsLearned = inputString($data, 'lessonsLearned', 8000);
        $recommendations = inputString($data, 'recommendations', 8000);
        $mediaUrl = inputString($data, 'mediaUrl', 700);
        $mediaType = $data['mediaType'] ?? null;
        if ($mediaType && !in_array($mediaType, ['image', 'video', 'document'], true)) throw new ApiError(400, 'Invalid media type.');

        // Residents can NEVER publish directly — only 'draft' or 'pending_review'
        $requestedStatus = (string) ($data['status'] ?? 'draft');
        $status = $requestedStatus === 'pending_review' ? 'pending_review' : 'draft';

        $stmt = database()->prepare(
            'INSERT INTO resident_best_practices
             (teacherId, userId, title, category, modelSchool, subject, educationLevel, cohort, description, teachingChallenge, strategy, implementationSteps, learningOutcomes, lessonsLearned, recommendations, mediaUrl, mediaType, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            (int) $resident['id'], (int) $user['id'], $title, $category, $modelSchool, $subject, $educationLevel, $cohort,
            $description, $teachingChallenge, $strategy, $implementationSteps, $learningOutcomes, $lessonsLearned, $recommendations,
            $mediaUrl, $mediaType, $status,
        ]);
        $practiceId = (int) database()->lastInsertId();

        if (!empty($data['attachments']) && is_array($data['attachments'])) {
            $attIns = database()->prepare('INSERT INTO best_practice_attachments (practiceId, fileType, title, url, mimeType, size, uploadedBy) VALUES (?, ?, ?, ?, ?, ?, ?)');
            foreach ($data['attachments'] as $att) {
                if (!is_array($att) || empty($att['url'])) continue;
                $attType = in_array($att['fileType'] ?? '', ['image', 'document', 'video_link'], true) ? $att['fileType'] : 'document';
                $attIns->execute([
                    $practiceId, $attType, substr((string) ($att['title'] ?? 'Supporting resource'), 0, 255),
                    substr((string) $att['url'], 0, 700), substr((string) ($att['mimeType'] ?? ''), 0, 120) ?: null,
                    (int) ($att['size'] ?? 0), (int) $user['id'],
                ]);
            }
        }

        if ($status === 'pending_review') {
            notifyAdmins('best_practice_submission', 'New best practice submitted for review', ($resident['fullName'] ?? 'A resident') . ' submitted "' . $title . '" for moderation.', '/admin');
        }

        $fetch = database()->prepare('SELECT * FROM resident_best_practices WHERE id = ? LIMIT 1');
        $fetch->execute([$practiceId]);
        $row = $fetch->fetch();
        $attFetch = database()->prepare('SELECT * FROM best_practice_attachments WHERE practiceId = ? ORDER BY id ASC');
        $attFetch->execute([$practiceId]);
        $row['attachments'] = $attFetch->fetchAll();
        respond($row, 201);
    }

    if (preg_match('#^/resident-portal/best-practices/(\d+)$#', $route, $matches) && $method === 'PUT') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $user = $ctx['user'];
        $resident = $ctx['resident'];
        $practiceId = (int) $matches[1];

        $find = database()->prepare('SELECT * FROM resident_best_practices WHERE id = ? LIMIT 1');
        $find->execute([$practiceId]);
        $existing = $find->fetch();
        if (!$existing) throw new ApiError(404, 'Best practice submission not found.');
        if ((int) $existing['teacherId'] !== (int) $resident['id']) {
            throw new ApiError(403, 'You can only edit your own best practice submissions.');
        }
        if (!in_array((string) $existing['status'], ['draft', 'changes_requested'], true)) {
            throw new ApiError(409, 'Only drafts or submissions with requested changes can be edited.');
        }

        $data = jsonBody();
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 120, true);
        $description = inputString($data, 'description', 10000, true);
        $modelSchool = inputString($data, 'modelSchool', 255) ?: ($resident['modelSchool'] ?? null);
        $subject = inputString($data, 'subject', 160);
        $educationLevel = inputString($data, 'educationLevel', 120);
        $cohort = inputString($data, 'cohort', 80) ?: ($resident['cohort'] ?? null);
        $teachingChallenge = inputString($data, 'teachingChallenge', 8000);
        $strategy = inputString($data, 'strategy', 255);
        $implementationSteps = inputString($data, 'implementationSteps', 20000);
        $learningOutcomes = inputString($data, 'learningOutcomes', 8000);
        $lessonsLearned = inputString($data, 'lessonsLearned', 8000);
        $recommendations = inputString($data, 'recommendations', 8000);
        $mediaUrl = inputString($data, 'mediaUrl', 700);
        $mediaType = $data['mediaType'] ?? null;
        if ($mediaType && !in_array($mediaType, ['image', 'video', 'document'], true)) throw new ApiError(400, 'Invalid media type.');

        $requestedStatus = (string) ($data['status'] ?? $existing['status']);
        $nextStatus = $requestedStatus === 'pending_review' ? 'pending_review' : 'draft';

        database()->prepare(
            'UPDATE resident_best_practices
             SET title=?, category=?, modelSchool=?, subject=?, educationLevel=?, cohort=?, description=?, teachingChallenge=?, strategy=?, implementationSteps=?, learningOutcomes=?, lessonsLearned=?, recommendations=?, mediaUrl=?, mediaType=?, status=?
             WHERE id=?'
        )->execute([
            $title, $category, $modelSchool, $subject, $educationLevel, $cohort,
            $description, $teachingChallenge, $strategy, $implementationSteps, $learningOutcomes, $lessonsLearned, $recommendations,
            $mediaUrl, $mediaType, $nextStatus, $practiceId,
        ]);

        if (array_key_exists('attachments', $data) && is_array($data['attachments'])) {
            database()->prepare('DELETE FROM best_practice_attachments WHERE practiceId = ?')->execute([$practiceId]);
            $attIns = database()->prepare('INSERT INTO best_practice_attachments (practiceId, fileType, title, url, mimeType, size, uploadedBy) VALUES (?, ?, ?, ?, ?, ?, ?)');
            foreach ($data['attachments'] as $att) {
                if (!is_array($att) || empty($att['url'])) continue;
                $attType = in_array($att['fileType'] ?? '', ['image', 'document', 'video_link'], true) ? $att['fileType'] : 'document';
                $attIns->execute([
                    $practiceId, $attType, substr((string) ($att['title'] ?? 'Supporting resource'), 0, 255),
                    substr((string) $att['url'], 0, 700), substr((string) ($att['mimeType'] ?? ''), 0, 120) ?: null,
                    (int) ($att['size'] ?? 0), (int) $user['id'],
                ]);
            }
        }

        if ($nextStatus === 'pending_review' && $existing['status'] !== 'pending_review') {
            notifyAdmins('best_practice_submission', 'Best practice submitted for review', ($resident['fullName'] ?? 'A resident') . ' submitted "' . $title . '" for review.', '/admin');
        }

        $fetch = database()->prepare('SELECT * FROM resident_best_practices WHERE id = ? LIMIT 1');
        $fetch->execute([$practiceId]);
        $row = $fetch->fetch();
        $attFetch = database()->prepare('SELECT * FROM best_practice_attachments WHERE practiceId = ? ORDER BY id ASC');
        $attFetch->execute([$practiceId]);
        $row['attachments'] = $attFetch->fetchAll();
        respond($row);
    }

    if (preg_match('#^/resident-portal/best-practices/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $practiceId = (int) $matches[1];
        $find = database()->prepare('SELECT teacherId, status FROM resident_best_practices WHERE id = ? LIMIT 1');
        $find->execute([$practiceId]);
        $existing = $find->fetch();
        if (!$existing) throw new ApiError(404, 'Best practice not found.');
        if ((int) $existing['teacherId'] !== (int) $ctx['resident']['id']) {
            throw new ApiError(403, 'You can only delete your own submissions.');
        }
        if (!in_array((string) $existing['status'], ['draft', 'rejected', 'changes_requested'], true)) {
            throw new ApiError(409, 'Published or pending submissions cannot be deleted here.');
        }
        database()->prepare('DELETE FROM resident_best_practices WHERE id = ?')->execute([$practiceId]);
        respond(['success' => true]);
    }

    if ($route === '/resident-portal/notifications' && $method === 'GET') {
        $ctx = requireApprovedResident();
        $stmt = database()->prepare('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 50');
        $stmt->execute([(int) $ctx['user']['id']]);
        respond($stmt->fetchAll());
    }

    if (preg_match('#^/resident-portal/notifications/(\d+)/read$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $ctx = requireApprovedResident();
        $stmt = database()->prepare('UPDATE notifications SET readAt = COALESCE(readAt, NOW()) WHERE id = ? AND userId = ?');
        $stmt->execute([(int) $matches[1], (int) $ctx['user']['id']]);
        respond(['success' => true]);
    }

    // =========================================================================
    // Social Media Integration - Public endpoints
    // =========================================================================
    if ($route === '/social/platforms' && $method === 'GET') {
        $settings = config();
        $platforms = [
            'facebook' => [
                'name' => 'Facebook',
                'icon' => 'facebook',
                'configured' => !empty($settings['social_facebook_app_id']) && !empty($settings['social_facebook_app_secret']),
                'oauthUrl' => null,
            ],
            'instagram' => [
                'name' => 'Instagram',
                'icon' => 'instagram',
                'configured' => !empty($settings['social_instagram_app_id']) && !empty($settings['social_instagram_app_secret']),
                'oauthUrl' => null,
            ],
            'youtube' => [
                'name' => 'YouTube',
                'icon' => 'youtube',
                'configured' => !empty($settings['social_youtube_api_key']),
                'oauthUrl' => null,
            ],
            'tiktok' => [
                'name' => 'TikTok',
                'icon' => 'tiktok',
                'configured' => !empty($settings['social_tiktok_app_id']) && !empty($settings['social_tiktok_app_secret']),
                'oauthUrl' => null,
            ],
        ];
        respond($platforms);
    }

    if ($route === '/social/posts' && $method === 'GET') {
        $limit = queryLimit(40, 150);
        $platform = $_GET['platform'] ?? null;
        $section = $_GET['section'] ?? null;
        $category = $_GET['category'] ?? null;
        $featured = $_GET['featured'] ?? null;
        $school = $_GET['school'] ?? null;

        $sql = "SELECT sp.*, COALESCE(sa.accountName, sp.authorName, 'PTR Alumni Network') AS accountName, COALESCE(sa.platform, sp.platform) AS accountPlatform
                FROM social_posts sp
                LEFT JOIN social_accounts sa ON sp.accountId = sa.id
                WHERE sp.websiteStatus IN ('approved','published')";
        $params = [];
        if ($platform) {
            $sql .= " AND sp.platform = ?";
            $params[] = $platform;
        }
        if ($section) {
            $sql .= " AND sp.websiteSection = ?";
            $params[] = $section;
        }
        if ($category) {
            $sql .= " AND sp.category = ?";
            $params[] = $category;
        }
        if ($featured === '1' || $featured === 'true') {
            $sql .= " AND sp.isFeatured = 1";
        }
        if ($school) {
            $sql .= " AND (sp.schoolName = ? OR sp.message LIKE ?)";
            $params[] = $school;
            $params[] = '%' . $school . '%';
        }
        $sql .= " ORDER BY sp.isFeatured DESC, sp.displayOrder ASC, COALESCE(sp.publishedAt, sp.createdAt) DESC LIMIT ?";
        $params[] = $limit;

        $statement = database()->prepare($sql);
        $statement->execute($params);
        respond($statement->fetchAll());
    }

    // =========================================================================
    // Administrator-Protected Endpoints
    // =========================================================================
    if (isEditorRoute($route, $method)) {
        requireEditor();
    } elseif (!isPublicResidentTeacherRoute($route, $method)) {
        requireAdmin();
    }

    if ($route === '/admin/contact-messages' && $method === 'GET') {
        $limit = queryLimit(100, 200);
        $status = $_GET['status'] ?? '';
        $where = '';
        if ($status === 'unread') {
            $where = 'WHERE readAt IS NULL';
        } elseif ($status === 'read') {
            $where = 'WHERE readAt IS NOT NULL';
        } elseif (in_array($status, ['new', 'responded', 'archived'], true)) {
            $where = 'WHERE workflowStatus = ' . database()->quote($status);
        } elseif (in_array($status, ['pending', 'sending', 'sent', 'failed'], true)) {
            $where = 'WHERE deliveryStatus = ' . database()->quote($status);
        }
        respond(database()->query("SELECT id, senderName, senderEmail, subject, message, deliveryStatus, deliveryError, deliveryAttempts, lastAttemptAt, deliveredAt, readAt, workflowStatus, responseNote, respondedAt, createdAt
            FROM contactMessages $where ORDER BY readAt IS NULL DESC, createdAt DESC LIMIT $limit")->fetchAll());
    }
    if (preg_match('#^/admin/contact-messages/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = currentUser();
        $id = (int) $matches[1];
        $data = jsonBody();
        $workflowStatus = (string) ($data['workflowStatus'] ?? '');
        if (!in_array($workflowStatus, ['new', 'read', 'responded', 'archived'], true)) {
            throw new ApiError(400, 'Invalid contact message status.');
        }
        $responseNote = inputString($data, 'responseNote', 4000);
        $sql = 'UPDATE contactMessages SET workflowStatus = ?, responseNote = COALESCE(?, responseNote)';
        $params = [$workflowStatus, $responseNote];
        if ($workflowStatus === 'read' || $workflowStatus === 'responded') {
            $sql .= ', readAt = COALESCE(readAt, NOW())';
        }
        if ($workflowStatus === 'responded') {
            $sql .= ', respondedAt = NOW()';
        }
        $sql .= ' WHERE id = ?';
        $params[] = $id;
        database()->prepare($sql)->execute($params);
        logAdminActivity((int) $actor['id'], 'updated_contact_message_status', 'contactMessages', $id, ['workflowStatus' => $workflowStatus]);
        respond(['success' => true, 'workflowStatus' => $workflowStatus]);
    }
    if (preg_match('#^/admin/contact-messages/(\d+)/read$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $statement = database()->prepare('UPDATE contactMessages SET readAt = COALESCE(readAt, NOW()) WHERE id = ?');
        $statement->execute([(int) $matches[1]]);
        if ($statement->rowCount() === 0) {
            $exists = database()->prepare('SELECT id FROM contactMessages WHERE id = ?');
            $exists->execute([(int) $matches[1]]);
            if (!$exists->fetch()) throw new ApiError(404, 'Contact message not found.');
        }
        respond(['success' => true]);
    }
    if (preg_match('#^/admin/contact-messages/(\d+)/retry$#', $route, $matches) && $method === 'POST') {
        requireSameOrigin();
        respond(retryContactMessage((int) $matches[1]));
    }
    if (preg_match('#^/admin/contact-messages/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM contactMessages WHERE id = ?');
        $statement->execute([(int) $matches[1]]);
        if ($statement->rowCount() === 0) throw new ApiError(404, 'Contact message not found.');
        respond(['success' => true]);
    }

    // ---------- A4 Form Submissions Management ----------
    if ($route === '/admin/form-submissions' && $method === 'GET') {
        requireAdmin();
        $limit = queryLimit(100, 300);
        $formType = $_GET['formType'] ?? '';
        $status = $_GET['status'] ?? '';
        $search = trim((string) ($_GET['search'] ?? ''));

        $sql = 'SELECT fs.id, fs.referenceNumber, fs.formType, fs.formTitle, fs.userId, fs.submitterName, fs.submitterEmail, fs.status, fs.linkedEntityType, fs.linkedEntityId, fs.submittedAt, fs.reviewedAt, fs.reviewNotes, fs.createdAt, fs.updatedAt,
                (SELECT COUNT(*) FROM formAttachments fa WHERE fa.submissionId = fs.id) AS attachmentCount,
                u.name AS reviewerName
                FROM formSubmissions fs
                LEFT JOIN users u ON fs.reviewedBy = u.id';
        $where = [];
        $params = [];
        if ($formType !== '' && $formType !== 'all') {
            $where[] = 'fs.formType = ?';
            $params[] = $formType;
        }
        if ($status !== '' && $status !== 'all') {
            $where[] = 'fs.status = ?';
            $params[] = $status;
        }
        if ($search !== '') {
            $where[] = '(fs.referenceNumber LIKE ? OR fs.submitterName LIKE ? OR fs.submitterEmail LIKE ? OR fs.formTitle LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like; $params[] = $like; $params[] = $like; $params[] = $like;
        }
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY fs.updatedAt DESC LIMIT ?';
        $params[] = $limit;

        $stmt = database()->prepare($sql);
        $stmt->execute($params);
        respond($stmt->fetchAll());
    }

    if (preg_match('#^/admin/form-submissions/(\d+)$#', $route, $matches) && $method === 'GET') {
        requireAdmin();
        $stmt = database()->prepare(
            'SELECT fs.*, u.name AS reviewerName FROM formSubmissions fs LEFT JOIN users u ON fs.reviewedBy = u.id WHERE fs.id = ? LIMIT 1'
        );
        $stmt->execute([(int) $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'Form submission not found.');
        $row['payload'] = json_decode((string) $row['payloadJson'], true) ?: [];
        unset($row['payloadJson'], $row['editTokenHash'], $row['ipHash']);
        $row['attachments'] = loadSubmissionAttachments((int) $row['id']);
        respond($row);
    }

    if (preg_match('#^/admin/form-submissions/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        $data = jsonBody();
        $status = $data['status'] ?? '';
        if (!in_array($status, ['draft', 'submitted', 'under_review', 'approved', 'rejected'], true)) {
            throw new ApiError(400, 'Invalid submission status.');
        }
        $reviewNotes = inputString($data, 'reviewNotes', 4000);
        $syncLinked = !empty($data['syncLinked']);

        $find = database()->prepare('SELECT * FROM formSubmissions WHERE id = ? LIMIT 1');
        $find->execute([$id]);
        $row = $find->fetch();
        if (!$row) throw new ApiError(404, 'Form submission not found.');

        database()->prepare(
            'UPDATE formSubmissions SET status = ?, reviewNotes = ?, reviewedAt = NOW(), reviewedBy = ? WHERE id = ?'
        )->execute([$status, $reviewNotes, $actor['id'], $id]);

        if ($syncLinked && $row['linkedEntityId'] && in_array($status, ['approved', 'rejected'], true)) {
            $linkedId = (int) $row['linkedEntityId'];
            if ($row['linkedEntityType'] === 'resident_teachers') {
                database()->prepare('UPDATE resident_teachers SET status = ?, reviewedAt = NOW(), reviewedBy = ? WHERE id = ?')
                    ->execute([$status, $actor['id'], $linkedId]);
            } elseif ($row['linkedEntityType'] === 'alumni') {
                database()->prepare('UPDATE alumni SET status = ? WHERE id = ?')
                    ->execute([$status, $linkedId]);
            }
        }

        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$actor['id'], 'reviewed_form_submission', 'formSubmissions', $id, json_encode(['referenceNumber' => $row['referenceNumber'], 'status' => $status])]);

        $updated = database()->prepare('SELECT fs.*, u.name AS reviewerName FROM formSubmissions fs LEFT JOIN users u ON fs.reviewedBy = u.id WHERE fs.id = ? LIMIT 1');
        $updated->execute([$id]);
        $out = $updated->fetch();
        $out['payload'] = json_decode((string) $out['payloadJson'], true) ?: [];
        unset($out['payloadJson'], $out['editTokenHash'], $out['ipHash']);
        $out['attachments'] = loadSubmissionAttachments($id);
        respond($out);
    }

    if (preg_match('#^/admin/form-submissions/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        $stmt = database()->prepare('DELETE FROM formSubmissions WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) throw new ApiError(404, 'Form submission not found.');
        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$actor['id'], 'deleted_form_submission', 'formSubmissions', $id, json_encode(['deletedId' => $id])]);
        respond(['success' => true]);
    }

    if ($route === '/admin/banners' && $method === 'GET') {
        respond(database()->query('SELECT slug, eyebrow, title, description, imageUrl, imageAlt, imagePosition, isVisible, updatedAt FROM pageBanners ORDER BY slug ASC')->fetchAll());
    }
    if ($route === '/admin/banners' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $slug = inputString($data, 'slug', 80, true);
        $eyebrow = inputString($data, 'eyebrow', 120);
        $title = inputString($data, 'title', 255);
        $description = inputString($data, 'description', 1000);
        $imageUrl = inputString($data, 'imageUrl', 700);
        $imageAlt = inputString($data, 'imageAlt', 255);
        $imagePosition = inputString($data, 'imagePosition', 24);
        $isVisible = filter_var($data['isVisible'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        $allowedSlugs = ['home', 'about', 'network', 'impact', 'news', 'gallery', 'videos', 'alumni', 'resources', 'practices', 'partners', 'contact', 'team', 'residents', 'register-resident', 'resident-portal', 'community'];
        $allowedPositions = ['center', 'center 35%', 'center 65%', 'left center', 'right center'];
        if (!in_array($slug, $allowedSlugs, true)) throw new ApiError(400, 'Unknown public page banner.');
        if (!in_array($imagePosition, $allowedPositions, true)) throw new ApiError(400, 'Invalid banner image position.');
        if ($isVisible === null) throw new ApiError(400, 'Banner image visibility must be true or false.');
        if ($imageUrl !== '' && !cmsUrlIsValid($imageUrl)) throw new ApiError(400, 'Banner image URL must be a local path or an http/https URL.');

        $statement = database()->prepare(
            'INSERT INTO pageBanners (slug, eyebrow, title, description, imageUrl, imageAlt, imagePosition, isVisible, updatedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), title = VALUES(title), description = VALUES(description),
               imageUrl = VALUES(imageUrl), imageAlt = VALUES(imageAlt), imagePosition = VALUES(imagePosition),
               isVisible = VALUES(isVisible), updatedBy = VALUES(updatedBy)'
        );
        $statement->execute([$slug, $eyebrow, $title, $description, $imageUrl, $imageAlt, $imagePosition, $isVisible ? 1 : 0, $user['id']]);
        $fetch = database()->prepare('SELECT slug, eyebrow, title, description, imageUrl, imageAlt, imagePosition, isVisible, updatedAt FROM pageBanners WHERE slug = ?');
        $fetch->execute([$slug]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/banners/([a-zA-Z0-9_-]{1,80})$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        requireEditor();
        $allowedSlugs = ['home', 'about', 'network', 'impact', 'news', 'gallery', 'videos', 'alumni', 'resources', 'practices', 'partners', 'contact', 'team', 'residents', 'register-resident', 'resident-portal', 'community'];
        if (!in_array($matches[1], $allowedSlugs, true)) throw new ApiError(400, 'Unknown public page banner.');
        database()->prepare('DELETE FROM pageBanners WHERE slug = ?')->execute([$matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Page Slides & Appearance Management ----------
    if ($route === '/admin/appearance' && $method === 'GET') {
        requireEditor();
        $rows = database()->query('SELECT slug, transitionEffect, intervalMs, overlayOpacity, glassBlurPx, themePreset, updatedAt FROM pageAppearance ORDER BY slug ASC')->fetchAll();
        foreach ($rows as &$row) {
            $row['intervalMs'] = (int) $row['intervalMs'];
            $row['overlayOpacity'] = (float) $row['overlayOpacity'];
            $row['glassBlurPx'] = (int) $row['glassBlurPx'];
        }
        respond($rows);
    }

    if ($route === '/admin/appearance' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $slug = inputString($data, 'slug', 80, true);
        $allowedSlugs = ['home', 'about', 'network', 'impact', 'news', 'gallery', 'videos', 'alumni', 'resources', 'practices', 'partners', 'contact', 'team', 'residents', 'register-resident', 'resident-portal', 'community'];
        if (!in_array($slug, $allowedSlugs, true)) throw new ApiError(400, 'Unknown public page.');
        $effect = (string) ($data['transitionEffect'] ?? 'crossfade');
        if (!in_array($effect, ['crossfade', 'zoom', 'slide'], true)) throw new ApiError(400, 'Invalid transition effect.');
        $intervalMs = max(2500, min(20000, (int) ($data['intervalMs'] ?? 6500)));
        $overlayOpacity = max(0.20, min(0.95, (float) ($data['overlayOpacity'] ?? 0.72)));
        $glassBlurPx = max(0, min(32, (int) ($data['glassBlurPx'] ?? 18)));
        $themePreset = (string) ($data['themePreset'] ?? 'navy-institutional');
        if (!in_array($themePreset, ['navy-institutional', 'slate-editorial', 'teal-modern', 'warm-academic'], true)) {
            throw new ApiError(400, 'Invalid theme preset.');
        }

        $stmt = database()->prepare(
            'INSERT INTO pageAppearance (slug, transitionEffect, intervalMs, overlayOpacity, glassBlurPx, themePreset, updatedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE transitionEffect = VALUES(transitionEffect), intervalMs = VALUES(intervalMs),
               overlayOpacity = VALUES(overlayOpacity), glassBlurPx = VALUES(glassBlurPx),
               themePreset = VALUES(themePreset), updatedBy = VALUES(updatedBy)'
        );
        $stmt->execute([$slug, $effect, $intervalMs, $overlayOpacity, $glassBlurPx, $themePreset, $user['id']]);
        $fetch = database()->prepare('SELECT slug, transitionEffect, intervalMs, overlayOpacity, glassBlurPx, themePreset, updatedAt FROM pageAppearance WHERE slug = ? LIMIT 1');
        $fetch->execute([$slug]);
        $row = $fetch->fetch();
        $row['intervalMs'] = (int) $row['intervalMs'];
        $row['overlayOpacity'] = (float) $row['overlayOpacity'];
        $row['glassBlurPx'] = (int) $row['glassBlurPx'];
        respond($row);
    }

    if ($route === '/admin/slides' && $method === 'GET') {
        requireEditor();
        $slug = trim((string) ($_GET['slug'] ?? ''));
        if ($slug !== '') {
            $stmt = database()->prepare('SELECT * FROM pageSlides WHERE pageSlug = ? ORDER BY sortOrder ASC, id ASC');
            $stmt->execute([$slug]);
            respond($stmt->fetchAll());
        }
        respond(database()->query('SELECT * FROM pageSlides ORDER BY pageSlug ASC, sortOrder ASC, id ASC')->fetchAll());
    }

    if ($route === '/admin/slides' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        $pageSlug = inputString($data, 'pageSlug', 80, true);
        $allowedSlugs = ['home', 'about', 'network', 'impact', 'news', 'gallery', 'videos', 'alumni', 'resources', 'practices', 'partners', 'contact', 'team', 'residents', 'register-resident', 'resident-portal', 'community'];
        if (!in_array($pageSlug, $allowedSlugs, true)) throw new ApiError(400, 'Unknown public page.');
        $imageUrl = inputString($data, 'imageUrl', 700, true);
        if (!cmsUrlIsValid($imageUrl)) throw new ApiError(400, 'Slide image URL must be a local path or http/https URL.');
        $title = inputString($data, 'title', 255) ?? '';
        $caption = inputString($data, 'caption', 500) ?? '';
        $altText = inputString($data, 'altText', 255) ?? '';
        $imagePosition = inputString($data, 'imagePosition', 24) ?? 'center';
        $allowedPositions = ['center', 'center 25%', 'center 35%', 'center 40%', 'center 65%', 'left center', 'right center'];
        if (!in_array($imagePosition, $allowedPositions, true)) $imagePosition = 'center';
        $sortOrder = isset($data['sortOrder']) && is_numeric($data['sortOrder']) ? (int) $data['sortOrder'] : 0;
        $isEnabled = !array_key_exists('isEnabled', $data) || !empty($data['isEnabled']);

        if ($id > 0) {
            $stmt = database()->prepare('UPDATE pageSlides SET pageSlug=?, imageUrl=?, title=?, caption=?, altText=?, imagePosition=?, sortOrder=?, isEnabled=?, updatedBy=? WHERE id=?');
            $stmt->execute([$pageSlug, $imageUrl, $title, $caption, $altText, $imagePosition, $sortOrder, $isEnabled ? 1 : 0, $user['id'], $id]);
        } else {
            $stmt = database()->prepare('INSERT INTO pageSlides (pageSlug, imageUrl, title, caption, altText, imagePosition, sortOrder, isEnabled, updatedBy) VALUES (?,?,?,?,?,?,?,?,?)');
            $stmt->execute([$pageSlug, $imageUrl, $title, $caption, $altText, $imagePosition, $sortOrder, $isEnabled ? 1 : 0, $user['id']]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT * FROM pageSlides WHERE id = ?');
        $fetch->execute([$id]);
        respond($fetch->fetch(), $id > 0 ? 200 : 201);
    }

    if ($route === '/admin/slides/reorder' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $pageSlug = inputString($data, 'slug', 80, true);
        $slideIds = is_array($data['slideIds'] ?? null) ? $data['slideIds'] : [];
        $stmt = database()->prepare('UPDATE pageSlides SET sortOrder = ?, updatedBy = ? WHERE id = ? AND pageSlug = ?');
        foreach (array_values($slideIds) as $index => $rawId) {
            $sid = (int) $rawId;
            if ($sid > 0) {
                $stmt->execute([$index, $user['id'], $sid, $pageSlug]);
            }
        }
        $fetch = database()->prepare('SELECT * FROM pageSlides WHERE pageSlug = ? ORDER BY sortOrder ASC, id ASC');
        $fetch->execute([$pageSlug]);
        respond($fetch->fetchAll());
    }

    if (preg_match('#^/admin/slides/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        requireEditor();
        database()->prepare('DELETE FROM pageSlides WHERE id = ?')->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    if ($route === '/admin/overview' && $method === 'GET') {
        $row = database()->query("SELECT
            (13 + (SELECT COUNT(*) FROM siteContent WHERE status = 'published' AND slug NOT IN ('home','about','network','impact','news','gallery','alumni','resources','partners','contact','team','residents','register-resident'))) AS publicPageCount,
            ((SELECT COUNT(*) FROM siteContent) +
             (SELECT COUNT(*) FROM newsArticles) +
             (SELECT COUNT(*) FROM galleryItems) +
             (SELECT COUNT(*) FROM schools) +
             (SELECT COUNT(*) FROM teachers) +
             (SELECT COUNT(*) FROM alumni) +
             (SELECT COUNT(*) FROM bestPractices) +
             (SELECT COUNT(*) FROM coordinators) +
             (SELECT COUNT(*) FROM mentors) +
             (SELECT COUNT(*) FROM resident_teachers) +
             (SELECT COUNT(*) FROM resident_best_practices)) AS contentCount,
            ((SELECT COUNT(*) FROM siteContent WHERE status = 'published') +
             (SELECT COUNT(*) FROM newsArticles WHERE status = 'published') +
             (SELECT COUNT(*) FROM galleryItems WHERE status = 'approved') +
             (SELECT COUNT(*) FROM schools WHERE status = 'published') +
             (SELECT COUNT(*) FROM teachers WHERE status = 'approved') +
             (SELECT COUNT(*) FROM alumni WHERE status = 'approved') +
             (SELECT COUNT(*) FROM bestPractices WHERE status = 'published') +
             (SELECT COUNT(*) FROM coordinators WHERE status = 'published' AND isVisible = 1) +
             (SELECT COUNT(*) FROM mentors WHERE status = 'published' AND isVisible = 1) +
             (SELECT COUNT(*) FROM resident_teachers WHERE status IN ('approved','published'))) AS publishedCount,
            ((SELECT COUNT(*) FROM siteContent WHERE status = 'draft') +
             (SELECT COUNT(*) FROM newsArticles WHERE status = 'draft') +
             (SELECT COUNT(*) FROM galleryItems WHERE status = 'pending') +
             (SELECT COUNT(*) FROM schools WHERE status = 'draft') +
             (SELECT COUNT(*) FROM teachers WHERE status = 'pending') +
             (SELECT COUNT(*) FROM alumni WHERE status = 'pending') +
             (SELECT COUNT(*) FROM bestPractices WHERE status = 'draft') +
             (SELECT COUNT(*) FROM coordinators WHERE status = 'draft' OR isVisible = 0) +
             (SELECT COUNT(*) FROM mentors WHERE status = 'draft' OR isVisible = 0) +
             (SELECT COUNT(*) FROM resident_teachers WHERE status IN ('pending','unpublished'))) AS draftCount,
            (SELECT COUNT(*) FROM mediaAssets) AS mediaCount,
            (SELECT COUNT(*) FROM mediaAssets WHERE status = 'pending') AS pendingMediaCount,
            (SELECT COUNT(*) FROM contactMessages WHERE readAt IS NULL) AS unreadMessageCount,
            (SELECT COUNT(*) FROM users) AS userCount,
            (SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin')) AS adminCount,
            (SELECT COUNT(*) FROM schools) AS schoolCount,
            (SELECT COUNT(*) FROM teachers) AS teacherCount,
            (SELECT COUNT(*) FROM resident_teachers) AS residentTeacherCount,
            ((SELECT COUNT(*) FROM alumni) + (SELECT COUNT(*) FROM resident_teachers WHERE isAlumni = 1)) AS alumniCount,
            (SELECT COUNT(*) FROM newsArticles) AS newsCount,
            (SELECT COUNT(*) FROM galleryItems) AS galleryCount,
            (SELECT COUNT(*) FROM bestPractices) AS practiceCount,
            (SELECT COUNT(*) FROM teachers WHERE status = 'pending') AS pendingTeachers,
            (SELECT COUNT(*) FROM resident_teachers WHERE status = 'pending') AS pendingResidentTeachers,
            ((SELECT COUNT(*) FROM alumni WHERE status = 'pending') + (SELECT COUNT(*) FROM resident_teachers WHERE isAlumni = 1 AND status = 'pending')) AS pendingAlumni,
            (SELECT COUNT(*) FROM social_accounts WHERE status = 'connected') AS socialCount,
            (SELECT COUNT(*) FROM partners) AS partnerCount,
            (SELECT COUNT(*) FROM resources) AS resourceCount,
            (SELECT COUNT(*) FROM impactRecords) AS impactCount,
            (SELECT COUNT(*) FROM galleryAlbums) AS galleryAlbumCount,
            (SELECT COUNT(*) FROM resident_teachers WHERE status IN ('pending','under_review')) AS pendingResidentApplications,
            (SELECT COUNT(*) FROM resident_best_practices WHERE status IN ('pending_review','changes_requested')) AS pendingBestPractices,
            (SELECT COUNT(*) FROM resident_best_practices WHERE status = 'published') AS publishedBestPractices,
            (SELECT COUNT(*) FROM formSubmissions) AS formSubmissionCount,
            (SELECT COUNT(*) FROM formSubmissions WHERE status IN ('submitted','under_review')) AS pendingFormSubmissions,
            ((SELECT COUNT(*) FROM teachers WHERE status = 'pending') +
             (SELECT COUNT(*) FROM alumni WHERE status = 'pending') +
             (SELECT COUNT(*) FROM resident_teachers WHERE status = 'pending') +
             (SELECT COUNT(*) FROM mediaAssets WHERE status = 'pending') +
             (SELECT COUNT(*) FROM social_posts WHERE websiteStatus = 'pending') +
             (SELECT COUNT(*) FROM formSubmissions WHERE status IN ('submitted','under_review'))) AS attentionCount
        ")->fetch();
        respond(array_map('intval', $row));
    }
    if ($route === '/admin/recent-updates' && $method === 'GET') {
        $updates = database()->query("SELECT id, title, contentType, updatedAt FROM (
            SELECT id, title, 'Page' AS contentType, updatedAt FROM siteContent
            UNION ALL SELECT id, title, 'News', updatedAt FROM newsArticles
            UNION ALL SELECT id, title, 'Gallery', createdAt FROM galleryItems
            UNION ALL SELECT id, name, 'School', updatedAt FROM schools
            UNION ALL SELECT id, fullName, 'Coordinator', updatedAt FROM coordinators
            UNION ALL SELECT id, fullName, 'Mentor', updatedAt FROM mentors
            UNION ALL SELECT id, fullName, 'Resident teacher', updatedAt FROM resident_teachers
        ) recent ORDER BY updatedAt DESC LIMIT 10")->fetchAll();
        respond($updates);
    }

    // ---------- Content ----------
    if ($route === '/admin/content' && $method === 'GET') {
        respond(database()->query('SELECT * FROM siteContent ORDER BY updatedAt DESC')->fetchAll());
    }
    if ($route === '/admin/content' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor(); $data = jsonBody();
        $slug = inputString($data, 'slug', 120, true);
        $title = inputString($data, 'title', 255, true);
        $summary = inputString($data, 'summary', 500);
        $body = inputString($data, 'body', 1000000, true);
        $status = $data['status'] ?? '';
        if (!in_array($status, ['draft', 'published'], true)) throw new ApiError(400, 'Invalid content status.');
        $cmsPageSlugs = ['home', 'about', 'network', 'impact', 'news', 'gallery', 'alumni', 'resources', 'partners', 'contact', 'team', 'residents', 'register-resident'];
        if (in_array($slug, $cmsPageSlugs, true)) {
            $layout = json_decode($body, true);
            if (
                !is_array($layout)
                || !isset($layout['sections'])
                || !is_array($layout['sections'])
                || count($layout['sections']) > 100
                || !cmsTextIsValid($layout, 'eyebrow', 120)
                || !cmsTextIsValid($layout, 'heroImageAlt', 255)
                || !cmsTextIsValid($layout, 'heroImage', 2000)
                || !cmsUrlIsValid($layout['heroImage'] ?? '')
            ) {
                throw new ApiError(400, 'Page content must be a JSON layout with a sections array.');
            }
            foreach ($layout['sections'] as $section) {
                if (!is_array($section) || !in_array($section['type'] ?? '', ['text', 'image', 'cards', 'callout'], true)) {
                    throw new ApiError(400, 'Page content contains an unsupported section type.');
                }
                if (
                    !cmsTextIsValid($section, 'title', 255)
                    || !cmsTextIsValid($section, 'body', 20000)
                    || !cmsTextIsValid($section, 'imageAlt', 255)
                    || !cmsTextIsValid($section, 'buttonLabel', 120)
                    || !cmsTextIsValid($section, 'imageUrl', 2000)
                    || !cmsTextIsValid($section, 'buttonHref', 2000)
                    || !cmsUrlIsValid($section['imageUrl'] ?? '')
                    || !cmsUrlIsValid($section['buttonHref'] ?? '')
                ) {
                    throw new ApiError(400, 'Page section contains invalid text or links.');
                }
                if (isset($section['items'])) {
                    if (!is_array($section['items']) || count($section['items']) > 30) {
                        throw new ApiError(400, 'Card sections may contain at most 30 items.');
                    }
                    foreach ($section['items'] as $item) {
                        if (
                            !is_array($item)
                            || !cmsTextIsValid($item, 'title', 255, true)
                            || !cmsTextIsValid($item, 'body', 10000)
                            || !cmsTextIsValid($item, 'imageUrl', 2000)
                            || !cmsTextIsValid($item, 'href', 2000)
                            || !cmsUrlIsValid($item['imageUrl'] ?? '')
                            || !cmsUrlIsValid($item['href'] ?? '')
                        ) {
                            throw new ApiError(400, 'Page content contains an invalid card item.');
                        }
                    }
                }
            }
        }
        $statement = database()->prepare('INSERT INTO siteContent (slug, title, summary, body, status, updatedBy) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title), summary = VALUES(summary), body = VALUES(body), status = VALUES(status), updatedBy = VALUES(updatedBy)');
        $statement->execute([$slug, $title, $summary, $body, $status, $user['id']]);
        $fetch = database()->prepare('SELECT * FROM siteContent WHERE slug = ? LIMIT 1'); $fetch->execute([$slug]);
        if (($data['status'] ?? '') === 'published') {
            notifyAdmins('content_publish', 'Content published', ($title ?? '') . ' published the ' . $slug . ' page content.', '/admin/content');
        }
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/content/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        requireEditor();
        $statement = database()->prepare('DELETE FROM siteContent WHERE id = ?'); $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Website settings ----------
    if ($route === '/admin/settings' && $method === 'GET') {
        respond(database()->query('SELECT settingKey, settingValue, updatedBy, updatedAt FROM websiteSettings ORDER BY settingKey ASC')->fetchAll());
    }
    if ($route === '/admin/settings' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser();
        $data = jsonBody();
        $settingKey = inputString($data, 'settingKey', 100, true);
        $settingValue = inputString($data, 'settingValue', 50000, true);
        if (!preg_match('/^[a-z][a-z0-9._-]{0,99}$/', $settingKey)) throw new ApiError(400, 'Invalid setting key.');
        if (isSensitiveSettingKey($settingKey)) throw new ApiError(400, 'Sensitive credentials must be configured in server-only environment settings.');
        $statement = database()->prepare('INSERT INTO websiteSettings (settingKey, settingValue, updatedBy) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedBy = VALUES(updatedBy)');
        $statement->execute([$settingKey, $settingValue, $user['id']]);
        $fetch = database()->prepare('SELECT settingKey, settingValue, updatedBy, updatedAt FROM websiteSettings WHERE settingKey = ?');
        $fetch->execute([$settingKey]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/settings/([a-z][a-z0-9._-]{0,99})$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        database()->prepare('DELETE FROM websiteSettings WHERE settingKey = ?')->execute([$matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Website navigation ----------
    if ($route === '/admin/navigation' && $method === 'GET') {
        respond(database()->query('SELECT * FROM navigationItems ORDER BY sortOrder ASC, id ASC')->fetchAll());
    }
    if ($route === '/admin/navigation' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $label = inputString($data, 'label', 120, true);
        $href = inputString($data, 'href', 500, true);
        $parentId = isset($data['parentId']) && $data['parentId'] !== '' ? (int) $data['parentId'] : null;
        $sortOrder = filter_var($data['sortOrder'] ?? 0, FILTER_VALIDATE_INT);
        $isVisible = !empty($data['isVisible']);
        $status = $data['status'] ?? '';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if (!preg_match('/^(\/(?!\/)[a-zA-Z0-9_\/-]*|https?:\/\/[^\s]+)$/', $href)) throw new ApiError(400, 'Navigation links must be local paths or use http/https.');
        if ($sortOrder === false || $sortOrder < 0 || $sortOrder > 9999) throw new ApiError(400, 'Invalid navigation order.');
        if (!in_array($status, ['draft', 'published'], true)) throw new ApiError(400, 'Invalid navigation status.');
        if ($parentId !== null) {
            $parent = database()->prepare('SELECT id, parentId FROM navigationItems WHERE id = ?');
            $parent->execute([$parentId]);
            $parentRow = $parent->fetch();
            if (!$parentRow || $parentRow['parentId'] !== null || $parentId === $id) throw new ApiError(400, 'Dropdown items must reference an existing top-level navigation item.');
        }
        if ($id > 0) {
            $statement = database()->prepare('UPDATE navigationItems SET label=?, href=?, parentId=?, sortOrder=?, isVisible=?, status=?, updatedBy=? WHERE id=?');
            $statement->execute([$label, $href, $parentId, $sortOrder, $isVisible ? 1 : 0, $status, $user['id'], $id]);
        } else {
            $statement = database()->prepare('INSERT INTO navigationItems (label, href, parentId, sortOrder, isVisible, status, updatedBy) VALUES (?,?,?,?,?,?,?)');
            $statement->execute([$label, $href, $parentId, $sortOrder, $isVisible ? 1 : 0, $status, $user['id']]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT * FROM navigationItems WHERE id = ?');
        $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/navigation/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        requireEditor();
        database()->prepare('DELETE FROM navigationItems WHERE id = ?')->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Media ----------
    if ($route === '/admin/media' && $method === 'GET') {
        respond(database()->query('SELECT * FROM mediaAssets ORDER BY createdAt DESC')->fetchAll());
    }
    if ($route === '/admin/media/upload' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor(); $data = jsonBody();
        $filename = inputString($data, 'filename', 255, true);
        $mimeType = inputString($data, 'mimeType', 120, true);
        $altText = inputString($data, 'altText', 255);
        $base64 = inputString($data, 'base64', 14000000, true);
        $bytes = base64_decode($base64, true);
        if ($bytes === false || strlen($bytes) !== (int) ($data['size'] ?? -1) || strlen($bytes) > 10485760) throw new ApiError(400, 'Upload size validation failed.');
        $finfo = new finfo(FILEINFO_MIME_TYPE); $detected = $finfo->buffer($bytes) ?: '';
        $allowed = ['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','video/mp4','video/webm','application/pdf','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'];
        if (!in_array($mimeType, $allowed, true) || ($detected !== $mimeType && !($mimeType === 'image/svg+xml' && $detected === 'text/plain'))) throw new ApiError(400, 'Unsupported or mismatched upload type.');
        $directory = uploadDirectory();
        if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) throw new ApiError(500, 'Upload directory is unavailable.');
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        $key = bin2hex(random_bytes(16)) . ($extension !== '' ? '.' . preg_replace('/[^a-z0-9]/', '', $extension) : '');
        if (file_put_contents($directory . '/' . $key, $bytes, LOCK_EX) === false) throw new ApiError(500, 'Could not save uploaded file.');
        $url = publicApiUrl(basePath() . '/uploads/' . rawurlencode($key));
        $statement = database()->prepare('INSERT INTO mediaAssets (filename, storageKey, url, mimeType, size, altText, status, uploadedBy) VALUES (?, ?, ?, ?, ?, ?, \'approved\', ?)');
        $statement->execute([basename($filename), $key, $url, $mimeType, strlen($bytes), $altText, $user['id']]);
        $fetch = database()->prepare('SELECT * FROM mediaAssets WHERE id = ?'); $fetch->execute([(int) database()->lastInsertId()]);
        respond($fetch->fetch(), 201);
    }
    if (preg_match('#^/admin/media/(\d+)$#', $route, $matches) && $method === 'PUT') {
        requireSameOrigin();
        requireEditor();
        $data = jsonBody(); $updates = []; $values = [];
        if (array_key_exists('altText', $data)) { $updates[] = 'altText = ?'; $values[] = inputString($data, 'altText', 255); }
        if (array_key_exists('status', $data)) {
            if (!in_array($data['status'], ['pending', 'approved', 'archived'], true)) throw new ApiError(400, 'Invalid media status.');
            $updates[] = 'status = ?'; $values[] = $data['status'];
        }
        if (!$updates) throw new ApiError(400, 'No media fields to update.');
        $values[] = (int) $matches[1];
        $statement = database()->prepare('UPDATE mediaAssets SET ' . implode(', ', $updates) . ' WHERE id = ?'); $statement->execute($values);
        $fetch = database()->prepare('SELECT * FROM mediaAssets WHERE id = ?'); $fetch->execute([(int) $matches[1]]);
        respond($fetch->fetch() ?: null);
    }

    if (preg_match('#^/admin/media/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $actor = requireAdmin();
        $mediaId = (int) $matches[1];
        $stmt = database()->prepare('SELECT * FROM mediaAssets WHERE id = ? LIMIT 1');
        $stmt->execute([$mediaId]);
        $asset = $stmt->fetch();
        if (!$asset) throw new ApiError(404, 'Media asset not found.');
        $storageKey = basename((string) ($asset['storageKey'] ?? ''));
        if ($storageKey !== '') {
            $filePath = uploadDirectory() . '/' . $storageKey;
            if (is_file($filePath)) @unlink($filePath);
        }
        database()->prepare('DELETE FROM mediaAssets WHERE id = ?')->execute([$mediaId]);
        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$actor['id'], 'deleted_media_asset', 'mediaAssets', $mediaId, json_encode(['filename' => $asset['filename']])]);
        respond(['success' => true]);
    }

    // ---------- Users & Roles ----------
    if ($route === '/admin/users' && $method === 'GET') {
        requireAdmin();
        $actor = currentUser();
        $search = $_GET['search'] ?? null;
        $role = $_GET['role'] ?? null;
        $status = $_GET['status'] ?? null;
        $type = $_GET['type'] ?? null;
        $limit = queryLimit(50, 200);
        $offset = (int) max(0, $_GET['offset'] ?? 0);

        $sql = "SELECT u.id, u.name, u.email, u.role, u.account_status, u.account_type, u.loginMethod, u.createdAt, u.lastSignedIn,
                       u.openId,
                       (SELECT COUNT(*) FROM resident_teachers rt WHERE LOWER(rt.email) = LOWER(u.email) LIMIT 1) AS is_resident_teacher
                FROM users u WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (u.name LIKE ? OR u.email LIKE ?)";
            $like = "%$search%";
            $params[] = $like; $params[] = $like;
        }
        if ($role) { $sql .= " AND u.role = ?"; $params[] = $role; }
        if ($status) { $sql .= " AND u.account_status = ?"; $params[] = $status; }
        if ($type) { $sql .= " AND u.account_type = ?"; $params[] = $type; }
        $sql .= " ORDER BY u.createdAt DESC LIMIT ? OFFSET ?";
        $params[] = $limit; $params[] = $offset;

        $statement = database()->prepare($sql);
        $statement->execute($params);
        $rows = $statement->fetchAll();

        // Determine account_type for users without explicit type based on resident_teachers match
        foreach ($rows as &$row) {
            if ($row['account_type'] === 'public' && $row['is_resident_teacher']) {
                $row['account_type'] = 'resident_teacher';
            }
            unset($row['is_resident_teacher']);
            unset($row['openId']);
        }
        unset($row);

        respond($rows);
    }

    if ($route === '/admin/users/stats' && $method === 'GET') {
        requireAdmin();
        $stats = database()->query("SELECT
            (SELECT COUNT(*) FROM users) AS totalUsers,
            (SELECT COUNT(*) FROM users WHERE account_status = 'active') AS activeUsers,
            (SELECT COUNT(*) FROM users WHERE account_status = 'inactive') AS inactiveUsers,
            (SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin')) AS adminUsers,
            (SELECT COUNT(*) FROM users WHERE role = 'editor') AS editorUsers,
            (SELECT COUNT(*) FROM users WHERE role = 'user') AS publicUsers,
            (SELECT COUNT(*) FROM users WHERE account_type = 'resident_teacher') AS residentTeacherUsers,
            (SELECT COUNT(*) FROM users WHERE createdAt >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS recentUsers
        ")->fetch();
        respond(array_map('intval', $stats));
    }

    if ($route === '/admin/users' && $method === 'POST') {
        requireSameOrigin();
        $actor = currentUser();
        $data = jsonBody();
        $name = inputString($data, 'name', 255, true);
        $email = strtolower((string) inputString($data, 'email', 320, true));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError(400, 'Valid email required.');
        $password = (string) ($data['password'] ?? '');
        if (strlen($password) < 8) throw new ApiError(400, 'Password must be at least 8 characters.');
        $role = $data['role'] ?? 'user';
        if (!in_array($role, ['user', 'editor', 'admin', 'super_admin'], true)) throw new ApiError(400, 'Invalid role.');
        if ($role === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can create another super administrator.');
        }
        $accountType = $data['account_type'] ?? 'public';
        if (!in_array($accountType, ['public', 'resident_teacher', 'admin'], true)) throw new ApiError(400, 'Invalid account type.');
        $accountStatus = $data['account_status'] ?? 'active';
        if (!in_array($accountStatus, ['active', 'inactive'], true)) throw new ApiError(400, 'Invalid account status.');

        $check = database()->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) throw new ApiError(409, 'User with this email already exists.');

        $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        $stmt = database()->prepare('INSERT INTO users (name, email, passwordHash, role, account_type, account_status, loginMethod) VALUES (?, ?, ?, ?, ?, ?, \'local\')');
        $stmt->execute([$name, $email, $passwordHash, $role, $accountType, $accountStatus]);
        $id = (int) database()->lastInsertId();

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'created_user', 'user', $id, json_encode(['name' => $name, 'email' => $email, 'role' => $role, 'account_type' => $accountType])]);

        $fetch = database()->prepare('SELECT id, name, email, role, account_status, account_type, loginMethod, createdAt, lastSignedIn FROM users WHERE id = ?');
        $fetch->execute([$id]);
        respond($fetch->fetch(), 201);
    }

    if (preg_match('#^/admin/users/(\d+)$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = currentUser();
        $targetId = (int) $matches[1];
        if ($targetId === (int) $actor['id']) throw new ApiError(400, 'Cannot modify your own account from this endpoint.');
        $targetStatement = database()->prepare('SELECT role, account_status FROM users WHERE id = ?');
        $targetStatement->execute([$targetId]);
        $target = $targetStatement->fetch();
        if (!$target) throw new ApiError(404, 'User not found.');
        if ($target['role'] === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can modify a super-administrator account.');
        }
        $data = jsonBody();
        $updates = [];
        $values = [];

        if (array_key_exists('name', $data)) {
            $updates[] = 'name = ?';
            $values[] = inputString($data, 'name', 255, true);
        }
        if (array_key_exists('email', $data)) {
            $email = strtolower((string) inputString($data, 'email', 320, true));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError(400, 'Valid email required.');
            $dup = database()->prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1');
            $dup->execute([$email, $targetId]);
            if ($dup->fetch()) throw new ApiError(409, 'Email already in use by another account.');
            $updates[] = 'email = ?';
            $values[] = $email;
        }
        if (array_key_exists('role', $data)) {
            $role = $data['role'];
            if (!in_array($role, ['user', 'editor', 'admin', 'super_admin'], true)) throw new ApiError(400, 'Invalid role.');
            if ($role === 'super_admin' && $actor['role'] !== 'super_admin') {
                throw new ApiError(403, 'Only a super administrator can assign the super-administrator role.');
            }
            if ($target['account_status'] === 'active' && isAdminRole($target['role']) && !isAdminRole($role)) {
                $adminCount = (int) database()->query("SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'")->fetchColumn();
                if ($adminCount <= 1) {
                    throw new ApiError(400, 'The last active administrator cannot be demoted.');
                }
            }
            $updates[] = 'role = ?';
            $values[] = $role;
        }
        if (array_key_exists('account_status', $data)) {
            $status = $data['account_status'];
            if (!in_array($status, ['active', 'inactive'], true)) throw new ApiError(400, 'Invalid account status.');
            if ($status === 'inactive' && $target['account_status'] === 'active' && isAdminRole($target['role'])) {
                $adminCount = (int) database()->query("SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'")->fetchColumn();
                if ($adminCount <= 1) {
                    throw new ApiError(400, 'The last active administrator cannot be deactivated.');
                }
            }
            $updates[] = 'account_status = ?';
            $values[] = $status;
        }
        if (array_key_exists('account_type', $data)) {
            $type = $data['account_type'];
            if (!in_array($type, ['public', 'resident_teacher', 'admin'], true)) throw new ApiError(400, 'Invalid account type.');
            $updates[] = 'account_type = ?';
            $values[] = $type;
        }

        if (!$updates) throw new ApiError(400, 'No fields to update.');
        $values[] = $targetId;
        $statement = database()->prepare('UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?');
        $statement->execute($values);

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'updated_user', 'user', $targetId, json_encode($data)]);

        $fetch = database()->prepare('SELECT id, name, email, role, account_status, account_type, loginMethod, createdAt, lastSignedIn FROM users WHERE id = ?');
        $fetch->execute([$targetId]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/users/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = currentUser();
        $targetId = (int) $matches[1];
        if ($targetId === (int) $actor['id']) throw new ApiError(400, 'Cannot deactivate your own account.');
        $userStatement = database()->prepare('SELECT role, account_status FROM users WHERE id = ?');
        $userStatement->execute([$targetId]);
        $user = $userStatement->fetch();
        if (!$user) throw new ApiError(404, 'User not found.');
        if ($user['role'] === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can modify a super-administrator account.');
        }
        $data = jsonBody();
        $status = $data['account_status'] ?? '';
        if (!in_array($status, ['active', 'inactive'], true)) throw new ApiError(400, 'Invalid account status.');

        // Prevent deactivating the last active admin
        if ($status === 'inactive' && $user['account_status'] === 'active' && isAdminRole($user['role'])) {
            $adminCount = (int) database()->query("SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'")->fetchColumn();
            if ($adminCount <= 1) {
                throw new ApiError(400, 'The last active administrator cannot be deactivated.');
            }
        }

        $statement = database()->prepare('UPDATE users SET account_status = ? WHERE id = ?');
        $statement->execute([$status, $targetId]);

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'status_changed_user', 'user', $targetId, json_encode(['account_status' => $status])]);

        respond(['success' => true, 'message' => 'Account status updated to ' . $status . '.']);
    }

    if (preg_match('#^/admin/users/(\d+)/role$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = currentUser();
        $data = jsonBody();
        $role = $data['role'] ?? '';
        $targetId = (int) $matches[1];
        if (!in_array($role, ['user', 'editor', 'admin', 'super_admin'], true)) throw new ApiError(400, 'Invalid role.');
        if ($role === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can assign the super-administrator role.');
        }
        $targetStatement = database()->prepare('SELECT role, account_status FROM users WHERE id = ?');
        $targetStatement->execute([$targetId]);
        $target = $targetStatement->fetch();
        if (!$target) throw new ApiError(404, 'User not found.');
        if ($target['role'] === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can modify a super-administrator account.');
        }
        if ($target['account_status'] === 'active' && isAdminRole($target['role']) && !isAdminRole($role)) {
            $adminCount = (int) database()->query("SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'")->fetchColumn();
            if ($adminCount <= 1) {
                throw new ApiError(400, 'The last active administrator cannot be demoted.');
            }
        }
        $statement = database()->prepare('UPDATE users SET role = ? WHERE id = ?');
        $statement->execute([$role, $targetId]);

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'role_changed_user', 'user', $targetId, json_encode(['role' => $role])]);

        respond(['success' => true]);
    }

    if (preg_match('#^/admin/users/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $actor = currentUser();
        $targetId = (int) $matches[1];
        if ($targetId === (int) $actor['id']) throw new ApiError(400, 'Cannot delete your own account.');
        // Protect the last active admin
        $userStatement = database()->prepare('SELECT role, account_status FROM users WHERE id = ?');
        $userStatement->execute([$targetId]);
        $user = $userStatement->fetch();
        if (!$user) throw new ApiError(404, 'User not found.');
        if ($user['role'] === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can delete a super-administrator account.');
        }
        if (isAdminRole($user['role']) && $user['account_status'] === 'active') {
            $adminCount = (int) database()->query("SELECT COUNT(*) FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'")->fetchColumn();
            if ($adminCount <= 1) {
                throw new ApiError(400, 'The last active administrator cannot be deleted.');
            }
        }
        database()->prepare('DELETE FROM users WHERE id = ?')->execute([$targetId]);

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'deleted_user', 'user', $targetId, json_encode(['email' => $user['email'] ?? 'unknown'])]);

        respond(['success' => true]);
    }

    if (preg_match('#^/admin/users/(\d+)/reset-password$#', $route, $matches) && $method === 'POST') {
        requireSameOrigin();
        $targetId = (int) $matches[1];
        $actor = currentUser();
        $targetStatement = database()->prepare('SELECT role FROM users WHERE id = ?');
        $targetStatement->execute([$targetId]);
        $targetRole = $targetStatement->fetchColumn();
        if ($targetRole === false) throw new ApiError(404, 'User not found.');
        if ($targetRole === 'super_admin' && $actor['role'] !== 'super_admin') {
            throw new ApiError(403, 'Only a super administrator can reset a super-administrator password.');
        }
        $data = jsonBody();
        $password = (string) ($data['password'] ?? '');
        if (strlen($password) < 8) throw new ApiError(400, 'Password must be at least 8 characters.');
        $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        database()->prepare('UPDATE users SET passwordHash = ?, resetToken = NULL, resetTokenExpires = NULL WHERE id = ?')->execute([$hash, $targetId]);

        // Log activity
        $logStmt = database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)');
        $logStmt->execute([$actor['id'], 'reset_password_user', 'user', $targetId, json_encode([])]);

        respond(['success' => true, 'message' => 'User password updated successfully.']);
    }

    // ---------- Admin Activity Logs ----------
    if ($route === '/admin/activity-logs' && $method === 'GET') {
        requireAdmin();
        $limit = queryLimit(50, 200);
        $rows = database()->query(
            "SELECT al.*, u.name AS adminName, u.email AS adminEmail
             FROM admin_activity_logs al
             JOIN users u ON al.adminId = u.id
             ORDER BY al.createdAt DESC LIMIT $limit"
        )->fetchAll();
        respond($rows);
    }

    // ---------- Admin Notifications ----------
    if ($route === '/admin/notifications' && $method === 'GET') {
        requireAdmin();
        $limit = queryLimit(50, 200);
        $actor = currentUser();
        $statement = database()->prepare('SELECT id, userId, type, title, message, link, readAt, createdAt FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT ?');
        $statement->execute([$actor['id'], $limit]);
        respond($statement->fetchAll());
    }
    if (preg_match('#^/admin/notifications/(\d+)/read$#', $route, $matches) && $method === 'PATCH') {
        requireAdmin();
        $actor = currentUser();
        $targetId = (int) $matches[1];
        $statement = database()->prepare('SELECT id, userId FROM notifications WHERE id = ?');
        $statement->execute([$targetId]);
        $notification = $statement->fetch();
        if (!$notification) throw new ApiError(404, 'Notification not found.');
        if ((int) $notification['userId'] !== (int) $actor['id']) throw new ApiError(403, 'You can only read your own notifications.');
        database()->prepare('UPDATE notifications SET readAt = NOW() WHERE id = ?')->execute([$targetId]);
        respond(['success' => true, 'message' => 'Notification marked as read.']);
    }
    if ($route === '/admin/notifications/read-all' && $method === 'POST') {
        requireAdmin();
        $actor = currentUser();
        database()->prepare('UPDATE notifications SET readAt = NOW() WHERE userId = ? AND readAt IS NULL')->execute([$actor['id']]);
        respond(['success' => true, 'message' => 'All notifications marked as read.']);
    }

    // ---------- Analytics ----------
    if ($route === '/admin/analytics' && $method === 'GET') {
        requireAdmin();
        $totals = database()->query('SELECT COUNT(*) AS totalViews, COALESCE(SUM(CASE WHEN createdAt >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END), 0) AS viewsLast7Days, COUNT(DISTINCT path) AS trackedPaths FROM page_views')->fetch();
        $top = database()->prepare('SELECT path, COUNT(*) AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 10');
        $top->execute();
        respond([
            'totalViews' => (int) $totals['totalViews'],
            'viewsLast7Days' => (int) $totals['viewsLast7Days'],
            'trackedPaths' => (int) $totals['trackedPaths'],
            'topPages' => $top->fetchAll(),
        ]);
    }

    // ---------- Schools ----------
    if ($route === '/admin/schools' && $method === 'GET') {
        $rows = database()->query('SELECT * FROM schools ORDER BY name ASC')->fetchAll();
        foreach ($rows as &$r) {
            $r['galleryImages'] = !empty($r['galleryImagesJson']) ? (json_decode((string) $r['galleryImagesJson'], true) ?: []) : [];
        }
        respond($rows);
    }
    if (preg_match('#^/admin/schools/(\d+)$#', $route, $matches) && $method === 'GET') {
        $stmt = database()->prepare('SELECT * FROM schools WHERE id = ? LIMIT 1');
        $stmt->execute([(int) $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'School not found.');
        $row['galleryImages'] = !empty($row['galleryImagesJson']) ? (json_decode((string) $row['galleryImagesJson'], true) ?: []) : [];
        respond($row);
    }
    if ($route === '/admin/schools' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $name = inputString($data, 'name', 255, true);
        $district = inputString($data, 'district', 120, true);
        $sector = inputString($data, 'sector', 120);
        $ttc = inputString($data, 'ttc', 120);
        $contactInfo = inputString($data, 'contactInfo', 255);
        $description = inputString($data, 'description', 5000);
        $imageUrl = inputString($data, 'imageUrl', 700);
        $galleryImagesJson = is_array($data['galleryImages'] ?? null) ? json_encode(array_values($data['galleryImages']), JSON_UNESCAPED_SLASHES) : null;
        $latitude = (isset($data['latitude']) && $data['latitude'] !== '') ? (float) $data['latitude'] : null;
        $longitude = (isset($data['longitude']) && $data['longitude'] !== '') ? (float) $data['longitude'] : null;
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid school status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare("UPDATE schools SET name=?, district=?, sector=?, ttc=?, contactInfo=?, description=?, imageUrl=?, galleryImagesJson=COALESCE(?, galleryImagesJson), latitude=?, longitude=?, status=?, archivedAt=$archivedAtSql WHERE id=?");
            $statement->execute([$name, $district, $sector, $ttc, $contactInfo, $description, $imageUrl, $galleryImagesJson, $latitude, $longitude, $status, $id]);
            logAdminActivity((int) $actor['id'], 'updated_school', 'schools', $id, ['name' => $name, 'status' => $status]);
        } else {
            $statement = database()->prepare("INSERT INTO schools (name, district, sector, ttc, contactInfo, description, imageUrl, galleryImagesJson, latitude, longitude, status, archivedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,$archivedAtSql)");
            $statement->execute([$name, $district, $sector, $ttc, $contactInfo, $description, $imageUrl, $galleryImagesJson, $latitude, $longitude, $status]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $actor['id'], 'created_school', 'schools', $id, ['name' => $name]);
        }
        $fetch = database()->prepare('SELECT * FROM schools WHERE id = ?'); $fetch->execute([$id]);
        $row = $fetch->fetch();
        $row['galleryImages'] = !empty($row['galleryImagesJson']) ? (json_decode((string) $row['galleryImagesJson'], true) ?: []) : [];
        respond($row);
    }
    if (preg_match('#^/admin/schools/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid school status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE schools SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_school', 'schools', $id, ['status' => $status]);
        $fetch = database()->prepare('SELECT * FROM schools WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch() ?: ['success' => true]);
    }
    if (preg_match('#^/admin/schools/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        $force = ($_GET['force'] ?? '') === '1';
        $schoolStmt = database()->prepare('SELECT name FROM schools WHERE id = ? LIMIT 1');
        $schoolStmt->execute([$id]);
        $schoolRow = $schoolStmt->fetch();
        if (!$schoolRow) throw new ApiError(404, 'School not found.');
        $depStmt = database()->prepare('SELECT (SELECT COUNT(*) FROM teachers WHERE schoolId = ?) + (SELECT COUNT(*) FROM alumni WHERE schoolId = ?) + (SELECT COUNT(*) FROM resident_teachers WHERE LOWER(modelSchool) = LOWER(?))');
        $depStmt->execute([$id, $id, $schoolRow['name']]);
        $deps = (int) $depStmt->fetchColumn();
        if ($deps > 0 && !$force) {
            throw new ApiError(409, "This school is referenced by $deps educator/alumni record(s). Archive it instead or confirm forced deletion.");
        }
        $statement = database()->prepare('DELETE FROM schools WHERE id = ?'); $statement->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_school', 'schools', $id, ['name' => $schoolRow['name'], 'force' => $force]);
        respond(['success' => true]);
    }

    // ---------- Teachers ----------
    if ($route === '/admin/teachers' && $method === 'GET') {
        respond(database()->query('SELECT t.*, s.name AS schoolName FROM teachers t LEFT JOIN schools s ON s.id = t.schoolId ORDER BY t.fullName ASC')->fetchAll());
    }
    if ($route === '/admin/teachers' && $method === 'POST') {
        requireSameOrigin(); $data = jsonBody();
        $fullName = inputString($data, 'fullName', 255, true);
        $email = inputString($data, 'email', 320);
        $phone = inputString($data, 'phone', 64);
        $schoolId = (isset($data['schoolId']) && $data['schoolId'] !== '') ? (int) $data['schoolId'] : null;
        $bio = inputString($data, 'bio', 5000);
        $photoUrl = inputString($data, 'photoUrl', 700);
        $status = $data['status'] ?? 'pending';
        if (!in_array($status, ['pending', 'approved', 'inactive'], true)) throw new ApiError(400, 'Invalid teacher status.');
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare('UPDATE teachers SET fullName=?, email=?, phone=?, schoolId=?, bio=?, photoUrl=?, status=? WHERE id=?');
            $statement->execute([$fullName, $email, $phone, $schoolId, $bio, $photoUrl, $status, $id]);
        } else {
            $statement = database()->prepare('INSERT INTO teachers (fullName, email, phone, schoolId, bio, photoUrl, status) VALUES (?,?,?,?,?,?,?)');
            $statement->execute([$fullName, $email, $phone, $schoolId, $bio, $photoUrl, $status]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT t.*, s.name AS schoolName FROM teachers t LEFT JOIN schools s ON s.id = t.schoolId WHERE t.id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/teachers/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM teachers WHERE id = ?'); $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Alumni ----------
    if ($route === '/admin/alumni' && $method === 'GET') {
        respond(database()->query('SELECT a.*, s.name AS schoolName FROM alumni a LEFT JOIN schools s ON s.id = a.schoolId ORDER BY a.fullName ASC')->fetchAll());
    }
    if ($route === '/admin/alumni' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $fullName = inputString($data, 'fullName', 255, true);
        $email = inputString($data, 'email', 320);
        $phone = inputString($data, 'phone', 64);
        $graduationYear = (isset($data['graduationYear']) && $data['graduationYear'] !== '') ? (int) $data['graduationYear'] : null;
        $cohort = inputString($data, 'cohort', 80);
        $position = inputString($data, 'position', 255);
        $schoolId = (isset($data['schoolId']) && $data['schoolId'] !== '') ? (int) $data['schoolId'] : null;
        $bio = inputString($data, 'bio', 5000);
        $photoUrl = inputString($data, 'photoUrl', 700);
        $status = $data['status'] ?? 'pending';
        if (!in_array($status, ['pending', 'approved', 'rejected', 'archived'], true)) throw new ApiError(400, 'Invalid alumni status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare("UPDATE alumni SET fullName=?, email=?, phone=?, graduationYear=?, cohort=?, position=?, schoolId=?, bio=?, photoUrl=?, status=?, archivedAt=$archivedAtSql WHERE id=?");
            $statement->execute([$fullName, $email, $phone, $graduationYear, $cohort, $position, $schoolId, $bio, $photoUrl, $status, $id]);
            logAdminActivity((int) $actor['id'], 'updated_alumni', 'alumni', $id, ['fullName' => $fullName, 'status' => $status]);
        } else {
            $statement = database()->prepare("INSERT INTO alumni (fullName, email, phone, graduationYear, cohort, position, schoolId, bio, photoUrl, status, archivedAt) VALUES (?,?,?,?,?,?,?,?,?,?,$archivedAtSql)");
            $statement->execute([$fullName, $email, $phone, $graduationYear, $cohort, $position, $schoolId, $bio, $photoUrl, $status]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $actor['id'], 'created_alumni', 'alumni', $id, ['fullName' => $fullName]);
        }
        $fetch = database()->prepare('SELECT a.*, s.name AS schoolName FROM alumni a LEFT JOIN schools s ON s.id = a.schoolId WHERE a.id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/alumni/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['pending', 'approved', 'rejected', 'archived'], true)) throw new ApiError(400, 'Invalid alumni status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE alumni SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_alumni', 'alumni', $id, ['status' => $status]);
        respond(['success' => true, 'status' => $status]);
    }
    if (preg_match('#^/admin/alumni/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        $statement = database()->prepare('DELETE FROM alumni WHERE id = ?'); $statement->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_alumni', 'alumni', $id);
        respond(['success' => true]);
    }

    // ---------- News ----------
    if ($route === '/admin/news' && $method === 'GET') {
        respond(database()->query('SELECT * FROM newsArticles ORDER BY COALESCE(publishedAt, createdAt) DESC')->fetchAll());
    }
    if ($route === '/admin/news' && $method === 'POST') {
        requireSameOrigin(); $user = currentUser(); $data = jsonBody();
        $slug = inputString($data, 'slug', 120, true);
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 80, true);
        $excerpt = inputString($data, 'excerpt', 1000);
        $body = inputString($data, 'body', 100000, true);
        $imageUrl = inputString($data, 'imageUrl', 700);
        $sourceName = inputString($data, 'sourceName', 160);
        $sourceUrl = inputString($data, 'sourceUrl', 700);
        $status = $data['status'] ?? 'draft';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid news status.');
        $publishedAt = ($status === 'published') ? date('Y-m-d H:i:s') : null;
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare("UPDATE newsArticles SET slug=?, title=?, category=?, excerpt=?, body=?, imageUrl=?, sourceName=?, sourceUrl=?, status=?, publishedAt=COALESCE(publishedAt, ?), archivedAt=$archivedAtSql WHERE id=?");
            $statement->execute([$slug, $title, $category, $excerpt, $body, $imageUrl, $sourceName, $sourceUrl, $status, $publishedAt, $id]);
            logAdminActivity((int) $user['id'], 'updated_news', 'newsArticles', $id, ['title' => $title, 'status' => $status]);
        } else {
            $statement = database()->prepare("INSERT INTO newsArticles (slug, title, category, excerpt, body, imageUrl, sourceName, sourceUrl, status, publishedAt, archivedAt, createdBy) VALUES (?,?,?,?,?,?,?,?,?,?,$archivedAtSql,?)");
            $statement->execute([$slug, $title, $category, $excerpt, $body, $imageUrl, $sourceName, $sourceUrl, $status, $publishedAt, $user['id']]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $user['id'], 'created_news', 'newsArticles', $id, ['title' => $title]);
        }
        $fetch = database()->prepare('SELECT * FROM newsArticles WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/news/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid news status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $pubSql = $status === 'published' ? ', publishedAt = COALESCE(publishedAt, NOW())' : '';
        database()->prepare("UPDATE newsArticles SET status = ?, archivedAt = $archivedAtSql $pubSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_news', 'newsArticles', $id, ['status' => $status]);
        respond(['success' => true, 'status' => $status]);
    }
    if (preg_match('#^/admin/news/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        $statement = database()->prepare('DELETE FROM newsArticles WHERE id = ?'); $statement->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_news', 'newsArticles', $id);
        respond(['success' => true]);
    }

    // ---------- Gallery Albums & Gallery Items ----------
    if ($route === '/admin/gallery-albums' && $method === 'GET') {
        respond(database()->query(
            "SELECT ga.*, (SELECT COUNT(*) FROM galleryItems gi WHERE gi.albumSlug = ga.slug) AS photoCount
             FROM galleryAlbums ga ORDER BY ga.displayOrder ASC, ga.id ASC"
        )->fetchAll());
    }
    if ($route === '/admin/gallery-albums' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $slug = inputString($data, 'slug', 120, true);
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 120);
        $location = inputString($data, 'location', 255);
        $eventDate = inputString($data, 'eventDate', 120);
        $description = inputString($data, 'description', 5000);
        $coverImageUrl = inputString($data, 'coverImageUrl', 700);
        $videoUrl = inputString($data, 'videoUrl', 700);
        $credit = inputString($data, 'credit', 255);
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : 0;
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid album status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            database()->prepare("UPDATE galleryAlbums SET slug=?, title=?, category=?, location=?, eventDate=?, description=?, coverImageUrl=?, videoUrl=?, credit=?, displayOrder=?, status=?, archivedAt=$archivedAtSql WHERE id=?")
                ->execute([$slug, $title, $category, $location, $eventDate, $description, $coverImageUrl, $videoUrl, $credit, $displayOrder, $status, $id]);
        } else {
            database()->prepare("INSERT INTO galleryAlbums (slug, title, category, location, eventDate, description, coverImageUrl, videoUrl, credit, displayOrder, status, archivedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,$archivedAtSql)")
                ->execute([$slug, $title, $category, $location, $eventDate, $description, $coverImageUrl, $videoUrl, $credit, $displayOrder, $status]);
            $id = (int) database()->lastInsertId();
        }
        logAdminActivity((int) $actor['id'], 'saved_gallery_album', 'galleryAlbums', $id, ['title' => $title, 'status' => $status]);
        $fetch = database()->prepare('SELECT * FROM galleryAlbums WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/gallery-albums/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid album status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE galleryAlbums SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_gallery_album', 'galleryAlbums', $id, ['status' => $status]);
        respond(['success' => true, 'status' => $status]);
    }
    if (preg_match('#^/admin/gallery-albums/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        database()->prepare('DELETE FROM galleryAlbums WHERE id = ?')->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_gallery_album', 'galleryAlbums', $id);
        respond(['success' => true]);
    }

    if ($route === '/admin/gallery' && $method === 'GET') {
        respond(database()->query('SELECT * FROM galleryItems ORDER BY displayOrder ASC, createdAt DESC')->fetchAll());
    }
    if ($route === '/admin/gallery' && $method === 'POST') {
        requireSameOrigin(); $user = currentUser(); $data = jsonBody();
        $title = inputString($data, 'title', 255, true);
        $caption = inputString($data, 'caption', 1000);
        $url = inputString($data, 'url', 700, true);
        $mediaType = $data['mediaType'] ?? 'image';
        if (!in_array($mediaType, ['image', 'video'], true)) throw new ApiError(400, 'Invalid media type.');
        $category = inputString($data, 'category', 80);
        $albumSlug = inputString($data, 'albumSlug', 120);
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : 0;
        $status = $data['status'] ?? 'approved';
        if (!in_array($status, ['pending', 'approved', 'archived'], true)) throw new ApiError(400, 'Invalid gallery status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare("UPDATE galleryItems SET title=?, caption=?, url=?, mediaType=?, category=?, albumSlug=?, displayOrder=?, status=?, archivedAt=$archivedAtSql WHERE id=?");
            $statement->execute([$title, $caption, $url, $mediaType, $category, $albumSlug, $displayOrder, $status, $id]);
        } else {
            $statement = database()->prepare("INSERT INTO galleryItems (title, caption, url, mediaType, category, albumSlug, displayOrder, status, archivedAt, createdBy) VALUES (?,?,?,?,?,?,?,?, $archivedAtSql, ?)");
            $statement->execute([$title, $caption, $url, $mediaType, $category, $albumSlug, $displayOrder, $status, $user['id']]);
            $id = (int) database()->lastInsertId();
        }
        logAdminActivity((int) $user['id'], 'saved_gallery_item', 'galleryItems', $id, ['title' => $title, 'status' => $status]);
        $fetch = database()->prepare('SELECT * FROM galleryItems WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/gallery/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['pending', 'approved', 'archived'], true)) throw new ApiError(400, 'Invalid gallery status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE galleryItems SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_gallery', 'galleryItems', $id, ['status' => $status]);
        respond(['success' => true, 'status' => $status]);
    }
    if ($route === '/admin/gallery/reorder' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $itemIds = is_array($data['itemIds'] ?? null) ? $data['itemIds'] : [];
        $stmt = database()->prepare('UPDATE galleryItems SET displayOrder = ? WHERE id = ?');
        foreach (array_values($itemIds) as $index => $rawId) {
            $gid = (int) $rawId;
            if ($gid > 0) $stmt->execute([$index, $gid]);
        }
        logAdminActivity((int) $actor['id'], 'reordered_gallery', 'galleryItems', null, ['count' => count($itemIds)]);
        respond(database()->query('SELECT * FROM galleryItems ORDER BY displayOrder ASC, createdAt DESC')->fetchAll());
    }
    if (preg_match('#^/admin/gallery/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        $statement = database()->prepare('DELETE FROM galleryItems WHERE id = ?'); $statement->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_gallery_item', 'galleryItems', $id);
        respond(['success' => true]);
    }

    // ---------- Partners (Full CRUD) ----------
    if ($route === '/admin/partners' && $method === 'GET') {
        respond(database()->query('SELECT * FROM partners ORDER BY displayOrder ASC, name ASC')->fetchAll());
    }
    if (preg_match('#^/admin/partners/(\d+)$#', $route, $matches) && $method === 'GET') {
        $stmt = database()->prepare('SELECT * FROM partners WHERE id = ? LIMIT 1');
        $stmt->execute([(int) $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'Partner not found.');
        respond($row);
    }
    if ($route === '/admin/partners' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $name = inputString($data, 'name', 255, true);
        $shortName = inputString($data, 'shortName', 80, true);
        $role = inputString($data, 'role', 255, true);
        $category = inputString($data, 'category', 80) ?: 'Institutional Partner';
        $description = inputString($data, 'description', 5000);
        $logoUrl = inputString($data, 'logoUrl', 700);
        $websiteUrl = inputString($data, 'websiteUrl', 700);
        $contactEmail = inputString($data, 'contactEmail', 320);
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : 0;
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid partner status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            database()->prepare("UPDATE partners SET name=?, shortName=?, role=?, category=?, description=?, logoUrl=?, websiteUrl=?, contactEmail=?, displayOrder=?, status=?, archivedAt=$archivedAtSql WHERE id=?")
                ->execute([$name, $shortName, $role, $category, $description, $logoUrl, $websiteUrl, $contactEmail, $displayOrder, $status, $id]);
            logAdminActivity((int) $actor['id'], 'updated_partner', 'partners', $id, ['name' => $name, 'status' => $status]);
        } else {
            database()->prepare("INSERT INTO partners (name, shortName, role, category, description, logoUrl, websiteUrl, contactEmail, displayOrder, status, archivedAt) VALUES (?,?,?,?,?,?,?,?,?,?,$archivedAtSql)")
                ->execute([$name, $shortName, $role, $category, $description, $logoUrl, $websiteUrl, $contactEmail, $displayOrder, $status]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $actor['id'], 'created_partner', 'partners', $id, ['name' => $name]);
        }
        $fetch = database()->prepare('SELECT * FROM partners WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/partners/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid partner status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE partners SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_partner', 'partners', $id, ['status' => $status]);
        $fetch = database()->prepare('SELECT * FROM partners WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch() ?: ['success' => true]);
    }
    if (preg_match('#^/admin/partners/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        database()->prepare('DELETE FROM partners WHERE id = ?')->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_partner', 'partners', $id);
        respond(['success' => true]);
    }

    // ---------- Resources (Full CRUD) ----------
    if ($route === '/admin/resources' && $method === 'GET') {
        respond(database()->query('SELECT * FROM resources ORDER BY displayOrder ASC, title ASC')->fetchAll());
    }
    if (preg_match('#^/admin/resources/(\d+)$#', $route, $matches) && $method === 'GET') {
        $stmt = database()->prepare('SELECT * FROM resources WHERE id = ? LIMIT 1');
        $stmt->execute([(int) $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'Resource not found.');
        respond($row);
    }
    if ($route === '/admin/resources' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 120, true);
        $fileType = inputString($data, 'fileType', 40) ?: 'Guide';
        $description = inputString($data, 'description', 5000);
        $fileLabel = inputString($data, 'fileLabel', 120);
        $fileUrl = inputString($data, 'fileUrl', 700, true);
        $accessLevel = $data['accessLevel'] ?? 'public';
        if (!in_array($accessLevel, ['public', 'residents_only'], true)) throw new ApiError(400, 'Invalid access level.');
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : 0;
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid resource status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            database()->prepare("UPDATE resources SET title=?, category=?, fileType=?, description=?, fileLabel=?, fileUrl=?, accessLevel=?, displayOrder=?, status=?, archivedAt=$archivedAtSql WHERE id=?")
                ->execute([$title, $category, $fileType, $description, $fileLabel, $fileUrl, $accessLevel, $displayOrder, $status, $id]);
            logAdminActivity((int) $actor['id'], 'updated_resource', 'resources', $id, ['title' => $title, 'status' => $status]);
        } else {
            database()->prepare("INSERT INTO resources (title, category, fileType, description, fileLabel, fileUrl, accessLevel, displayOrder, status, archivedAt, uploadedBy) VALUES (?,?,?,?,?,?,?,?,?,$archivedAtSql,?)")
                ->execute([$title, $category, $fileType, $description, $fileLabel, $fileUrl, $accessLevel, $displayOrder, $status, (int) $actor['id']]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $actor['id'], 'created_resource', 'resources', $id, ['title' => $title]);
        }
        $fetch = database()->prepare('SELECT * FROM resources WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/resources/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid resource status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE resources SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_resource', 'resources', $id, ['status' => $status]);
        $fetch = database()->prepare('SELECT * FROM resources WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch() ?: ['success' => true]);
    }
    if (preg_match('#^/admin/resources/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        database()->prepare('DELETE FROM resources WHERE id = ?')->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_resource', 'resources', $id);
        respond(['success' => true]);
    }

    // ---------- Impact & Achievements (Full CRUD) ----------
    if ($route === '/admin/impact' && $method === 'GET') {
        respond(database()->query('SELECT * FROM impactRecords ORDER BY displayOrder ASC, id ASC')->fetchAll());
    }
    if (preg_match('#^/admin/impact/(\d+)$#', $route, $matches) && $method === 'GET') {
        $stmt = database()->prepare('SELECT * FROM impactRecords WHERE id = ? LIMIT 1');
        $stmt->execute([(int) $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'Impact record not found.');
        respond($row);
    }
    if ($route === '/admin/impact' && $method === 'POST') {
        requireSameOrigin(); $actor = currentUser(); $data = jsonBody();
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 100) ?: 'Programme Milestone';
        $metricValue = inputString($data, 'metricValue', 80);
        $metricLabel = inputString($data, 'metricLabel', 160);
        $description = inputString($data, 'description', 5000, true);
        $period = inputString($data, 'period', 80);
        $sourceNote = inputString($data, 'sourceNote', 255);
        $imageUrl = inputString($data, 'imageUrl', 700);
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : 0;
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid impact status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            database()->prepare("UPDATE impactRecords SET title=?, category=?, metricValue=?, metricLabel=?, description=?, period=?, sourceNote=?, imageUrl=?, displayOrder=?, status=?, archivedAt=$archivedAtSql WHERE id=?")
                ->execute([$title, $category, $metricValue, $metricLabel, $description, $period, $sourceNote, $imageUrl, $displayOrder, $status, $id]);
            logAdminActivity((int) $actor['id'], 'updated_impact', 'impactRecords', $id, ['title' => $title, 'status' => $status]);
        } else {
            database()->prepare("INSERT INTO impactRecords (title, category, metricValue, metricLabel, description, period, sourceNote, imageUrl, displayOrder, status, archivedAt) VALUES (?,?,?,?,?,?,?,?,?,?,$archivedAtSql)")
                ->execute([$title, $category, $metricValue, $metricLabel, $description, $period, $sourceNote, $imageUrl, $displayOrder, $status]);
            $id = (int) database()->lastInsertId();
            logAdminActivity((int) $actor['id'], 'created_impact', 'impactRecords', $id, ['title' => $title]);
        }
        $fetch = database()->prepare('SELECT * FROM impactRecords WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/impact/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1]; $data = jsonBody();
        $status = (string) ($data['status'] ?? '');
        if (!in_array($status, ['draft', 'published', 'archived'], true)) throw new ApiError(400, 'Invalid impact status.');
        $archivedAtSql = $status === 'archived' ? 'NOW()' : 'NULL';
        database()->prepare("UPDATE impactRecords SET status = ?, archivedAt = $archivedAtSql WHERE id = ?")->execute([$status, $id]);
        logAdminActivity((int) $actor['id'], 'status_changed_impact', 'impactRecords', $id, ['status' => $status]);
        $fetch = database()->prepare('SELECT * FROM impactRecords WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch() ?: ['success' => true]);
    }
    if (preg_match('#^/admin/impact/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin(); $actor = currentUser(); $id = (int) $matches[1];
        database()->prepare('DELETE FROM impactRecords WHERE id = ?')->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_impact', 'impactRecords', $id);
        respond(['success' => true]);
    }

    // ---------- Best practices ----------
    if ($route === '/admin/best-practices' && $method === 'GET') {
        respond(database()->query('SELECT * FROM bestPractices ORDER BY updatedAt DESC')->fetchAll());
    }
    if ($route === '/admin/best-practices' && $method === 'POST') {
        requireSameOrigin(); $data = jsonBody();
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 80, true);
        $summary = inputString($data, 'summary', 1000);
        $body = inputString($data, 'body', 100000, true);
        $documentUrl = inputString($data, 'documentUrl', 700);
        $imageUrl = inputString($data, 'imageUrl', 700);
        $status = $data['status'] ?? 'draft';
        if (!in_array($status, ['draft', 'published'], true)) throw new ApiError(400, 'Invalid practice status.');
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare('UPDATE bestPractices SET title=?, category=?, summary=?, body=?, documentUrl=?, imageUrl=?, status=? WHERE id=?');
            $statement->execute([$title, $category, $summary, $body, $documentUrl, $imageUrl, $status, $id]);
        } else {
            $statement = database()->prepare('INSERT INTO bestPractices (title, category, summary, body, documentUrl, imageUrl, status) VALUES (?,?,?,?,?,?,?)');
            $statement->execute([$title, $category, $summary, $body, $documentUrl, $imageUrl, $status]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT * FROM bestPractices WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/best-practices/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM bestPractices WHERE id = ?'); $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Program Coordinators (admin) ----------
    if ($route === '/admin/coordinators' && $method === 'GET') {
        respond(database()->query('SELECT * FROM coordinators ORDER BY displayOrder ASC, fullName ASC')->fetchAll());
    }
    if ($route === '/admin/coordinators' && $method === 'POST') {
        requireSameOrigin(); $data = jsonBody();
        $fullName = inputString($data, 'fullName', 255, true);
        $organization = inputString($data, 'organization', 255, true);
        $email = inputString($data, 'email', 320);
        $phone = inputString($data, 'phone', 64);
        $photoUrl = inputString($data, 'photoUrl', 700);
        $bio = inputString($data, 'bio', 5000);
        $responsibilities = inputString($data, 'responsibilities', 5000);
        $displayOrder = (isset($data['displayOrder']) && is_numeric($data['displayOrder'])) ? (int) $data['displayOrder'] : 0;
        $isVisible = !empty($data['isVisible']);
        $status = $data['status'] ?? 'published';
        if (!in_array($status, ['draft', 'published'], true)) throw new ApiError(400, 'Invalid coordinator status.');
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare('UPDATE coordinators SET fullName=?, organization=?, email=?, phone=?, photoUrl=?, bio=?, responsibilities=?, displayOrder=?, isVisible=?, status=? WHERE id=?');
            $statement->execute([$fullName, $organization, $email, $phone, $photoUrl, $bio, $responsibilities, $displayOrder, $isVisible ? 1 : 0, $status, $id]);
        } else {
            $statement = database()->prepare('INSERT INTO coordinators (fullName, organization, email, phone, photoUrl, bio, responsibilities, displayOrder, isVisible, status) VALUES (?,?,?,?,?,?,?,?,?,?)');
            $statement->execute([$fullName, $organization, $email, $phone, $photoUrl, $bio, $responsibilities, $displayOrder, $isVisible ? 1 : 0, $status]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT * FROM coordinators WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/coordinators/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM coordinators WHERE id = ?'); $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // ---------- Program Mentors (admin) ----------
    if ($route === '/admin/mentors' && $method === 'GET') {
        respond(database()->query('SELECT * FROM mentors ORDER BY displayOrder ASC, fullName ASC')->fetchAll());
    }
    if ($route === '/admin/mentors' && $method === 'POST') {
        requireSameOrigin(); $data = jsonBody();
        $fullName = inputString($data, 'fullName', 255, true);
        $organization = inputString($data, 'organization', 255, true);
        $email = inputString($data, 'email', 320);
        $phone = inputString($data, 'phone', 64);
        $photoUrl = inputString($data, 'photoUrl', 700);
        $bio = inputString($data, 'bio', 5000);
        $responsibilities = inputString($data, 'responsibilities', 5000);
        $displayOrder = (isset($data['displayOrder']) && is_numeric($data['displayOrder'])) ? (int) $data['displayOrder'] : 0;
        $isVisible = !empty($data['isVisible']);
        $status = $data['status'] ?? 'draft';
        if (!in_array($status, ['draft', 'published'], true)) throw new ApiError(400, 'Invalid mentor status.');
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        if ($id > 0) {
            $statement = database()->prepare('UPDATE mentors SET fullName=?, organization=?, email=?, phone=?, photoUrl=?, bio=?, responsibilities=?, displayOrder=?, isVisible=?, status=? WHERE id=?');
            $statement->execute([$fullName, $organization, $email, $phone, $photoUrl, $bio, $responsibilities, $displayOrder, $isVisible ? 1 : 0, $status, $id]);
        } else {
            $statement = database()->prepare('INSERT INTO mentors (fullName, organization, email, phone, photoUrl, bio, responsibilities, displayOrder, isVisible, status) VALUES (?,?,?,?,?,?,?,?,?,?)');
            $statement->execute([$fullName, $organization, $email, $phone, $photoUrl, $bio, $responsibilities, $displayOrder, $isVisible ? 1 : 0, $status]);
            $id = (int) database()->lastInsertId();
        }
        $fetch = database()->prepare('SELECT * FROM mentors WHERE id = ?'); $fetch->execute([$id]);
        respond($fetch->fetch());
    }
    if (preg_match('#^/admin/mentors/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM mentors WHERE id = ?'); $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    // =========================================================================
    // Resident Teacher Profiles - Public endpoints (Privacy & Consent Aware)
    // =========================================================================
    if ($route === '/resident-teachers' && $method === 'GET') {
        try {
            $limit = queryLimit(50, 200);
            $offset = (int) max(0, $_GET['offset'] ?? 0);
            $search = $_GET['search'] ?? null;
            $school = $_GET['school'] ?? null;
            $district = $_GET['district'] ?? null;
            $cohort = $_GET['cohort'] ?? null;
            $practice = $_GET['practice'] ?? null;
            $role = $_GET['role'] ?? null;
            $featured = $_GET['featured'] ?? null;

            $sql = "SELECT * FROM resident_teachers WHERE status = 'published' AND COALESCE(publicConsent, 1) = 1";
            $params = [];
            if ($search) {
                $sql .= " AND (fullName LIKE ? OR bio LIKE ? OR contributions LIKE ? OR subjects LIKE ?)";
                $like = "%$search%";
                array_push($params, $like, $like, $like, $like);
            }
            if ($school) { $sql .= " AND modelSchool = ?"; $params[] = $school; }
            if ($district) { $sql .= " AND district = ?"; $params[] = $district; }
            if ($cohort) { $sql .= " AND cohort = ?"; $params[] = $cohort; }
            if ($practice) { $sql .= " AND bestPractice = ?"; $params[] = $practice; }
            if ($role) { $sql .= " AND position = ?"; $params[] = $role; }
            if ($featured === '1' || $featured === 'true') { $sql .= " AND isFeatured = 1"; }
            $sql .= " ORDER BY isFeatured DESC, displayOrder ASC, fullName ASC LIMIT ? OFFSET ?";
            $params[] = $limit;
            $params[] = $offset;

            $statement = database()->prepare($sql);
            $statement->execute($params);
            $rows = $statement->fetchAll();
            foreach ($rows as &$r) {
                $pf = !empty($r['publicFieldsJson']) ? (json_decode((string) $r['publicFieldsJson'], true) ?: []) : [];
                if (isset($pf['showEmail']) && !$pf['showEmail']) $r['email'] = '';
                if (isset($pf['showPhone']) && !$pf['showPhone']) $r['phone'] = null;
                if (isset($pf['showPhoto']) && !$pf['showPhoto']) $r['photoUrl'] = null;
                if (isset($pf['showBio']) && !$pf['showBio']) $r['bio'] = null;
                if (isset($pf['showSchool']) && !$pf['showSchool']) $r['modelSchool'] = null;
                unset($r['supportingDocsJson'], $r['pendingProfileChangesJson'], $r['rejectionReason'], $r['infoRequestNote'], $r['publicFieldsJson']);
            }
            respond($rows);
        } catch (Throwable $error) {
            error_log('PTRP resident-teachers endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    if (preg_match('#^/resident-teachers/(\d+)$#', $route, $matches) && $method === 'GET') {
        try {
            $statement = database()->prepare("SELECT * FROM resident_teachers WHERE id = ? AND status = 'published' AND COALESCE(publicConsent, 1) = 1 LIMIT 1");
            $statement->execute([(int) $matches[1]]);
            $teacher = $statement->fetch();
            if (!$teacher) throw new ApiError(404, 'Resident teacher not found.');
            $pf = !empty($teacher['publicFieldsJson']) ? (json_decode((string) $teacher['publicFieldsJson'], true) ?: []) : [];
            if (isset($pf['showEmail']) && !$pf['showEmail']) $teacher['email'] = '';
            if (isset($pf['showPhone']) && !$pf['showPhone']) $teacher['phone'] = null;
            if (isset($pf['showPhoto']) && !$pf['showPhoto']) $teacher['photoUrl'] = null;
            if (isset($pf['showBio']) && !$pf['showBio']) $teacher['bio'] = null;
            if (isset($pf['showSchool']) && !$pf['showSchool']) $teacher['modelSchool'] = null;
            unset($teacher['supportingDocsJson'], $teacher['pendingProfileChangesJson'], $teacher['rejectionReason'], $teacher['infoRequestNote'], $teacher['publicFieldsJson']);

            $bpStmt = database()->prepare("SELECT * FROM resident_best_practices WHERE teacherId = ? AND status = 'published' ORDER BY COALESCE(publishedAt, createdAt) DESC");
            $bpStmt->execute([(int) $matches[1]]);
            $teacher['bestPractices'] = $bpStmt->fetchAll();
            respond($teacher);
        } catch (ApiError $error) {
            throw $error;
        } catch (Throwable $error) {
            error_log('PTRP resident-teacher detail endpoint failure: ' . $error->getMessage());
            throw new ApiError(404, 'Resident teacher not found.');
        }
    }

    if ($route === '/resident-best-practices' && $method === 'GET') {
        try {
            $limit = queryLimit(50, 200);
            $category = $_GET['category'] ?? null;
            $teacherId = $_GET['teacherId'] ?? null;

            $sql = "SELECT rbp.*, rt.fullName AS teacherName, COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS modelSchool
                    FROM resident_best_practices rbp
                    JOIN resident_teachers rt ON rbp.teacherId = rt.id
                    WHERE rbp.status = 'published' AND rt.status IN ('approved','published')";
            $params = [];
            if ($category) {
                $sql .= " AND rbp.category = ?";
                $params[] = $category;
            }
            if ($teacherId) {
                $sql .= " AND rbp.teacherId = ?";
                $params[] = (int) $teacherId;
            }
            $sql .= " ORDER BY COALESCE(rbp.publishedAt, rbp.updatedAt) DESC LIMIT ?";
            $params[] = $limit;

            $statement = database()->prepare($sql);
            $statement->execute($params);
            respond($statement->fetchAll());
        } catch (Throwable $error) {
            error_log('PTRP resident-best-practices endpoint failure: ' . $error->getMessage());
            respond([]);
        }
    }

    // Resident Teacher Registration (public)
    if ($route === '/resident-teachers/register' && $method === 'POST') {
        requireSameOrigin();
        $data = jsonBody();
        $created = registerResidentApplication($data, null, false);
        respond($created, 201);
    }

    // =========================================================================
    // Resident Applications Management & Best Practices Moderation (Admin / Editor)
    // =========================================================================
    if ($route === '/admin/resident-applications' && $method === 'GET') {
        requireAdmin();
        $status = trim((string) ($_GET['status'] ?? ''));
        $school = trim((string) ($_GET['school'] ?? ''));
        $cohort = trim((string) ($_GET['cohort'] ?? ''));
        $search = trim((string) ($_GET['search'] ?? ''));
        $sql = "SELECT rt.*, u.name AS reviewerName, lu.account_status AS userAccountStatus, lu.lastSignedIn AS userLastSignedIn,
                       (SELECT COUNT(*) FROM resident_best_practices rbp WHERE rbp.teacherId = rt.id) AS practiceCount
                FROM resident_teachers rt
                LEFT JOIN users u ON rt.reviewedBy = u.id
                LEFT JOIN users lu ON rt.userId = lu.id";
        $where = [];
        $params = [];
        if ($status !== '' && $status !== 'all') { $where[] = 'rt.status = ?'; $params[] = $status; }
        if ($school !== '' && $school !== 'all') { $where[] = 'rt.modelSchool = ?'; $params[] = $school; }
        if ($cohort !== '' && $cohort !== 'all') { $where[] = 'rt.cohort = ?'; $params[] = $cohort; }
        if ($search !== '') {
            $where[] = '(rt.fullName LIKE ? OR rt.email LIKE ? OR rt.modelSchool LIKE ? OR rt.district LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like, $like);
        }
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY CASE rt.status WHEN \'pending\' THEN 0 WHEN \'under_review\' THEN 1 ELSE 2 END, rt.submittedAt DESC, rt.createdAt DESC';
        $stmt = database()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$r) {
            $r['supportingDocs'] = !empty($r['supportingDocsJson']) ? (json_decode((string) $r['supportingDocsJson'], true) ?: []) : [];
            $r['pendingProfileChanges'] = !empty($r['pendingProfileChangesJson']) ? (json_decode((string) $r['pendingProfileChangesJson'], true) ?: null) : null;
            unset($r['supportingDocsJson'], $r['pendingProfileChangesJson']);
        }
        respond($rows);
    }

    if ($route === '/admin/resident-applications/export' && $method === 'GET') {
        requireAdmin();
        $rows = database()->query("SELECT id, fullName, email, phone, gender, district, sector, modelSchool, hostTtc, cohort, participationYear, position, status, submittedAt, reviewedAt FROM resident_teachers ORDER BY submittedAt DESC")->fetchAll();
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="ptrp-resident-applications-' . date('Y-m-d') . '.csv"');
        $out = fopen('php://output', 'w');
        fputcsv($out, ['ID', 'Full Name', 'Email', 'Phone', 'Gender', 'District', 'Sector', 'Model School', 'Host TTC', 'Cohort', 'Year', 'Position', 'Status', 'Submitted At', 'Reviewed At']);
        foreach ($rows as $row) {
            fputcsv($out, [$row['id'], $row['fullName'], $row['email'], $row['phone'], $row['gender'], $row['district'], $row['sector'], $row['modelSchool'], $row['hostTtc'], $row['cohort'], $row['participationYear'], $row['position'], $row['status'], $row['submittedAt'], $row['reviewedAt']]);
        }
        fclose($out);
        exit;
    }

    if (preg_match('#^/admin/resident-applications/(\d+)$#', $route, $matches) && $method === 'GET') {
        requireAdmin();
        $id = (int) $matches[1];
        $stmt = database()->prepare(
            "SELECT rt.*, u.name AS reviewerName, lu.account_status AS userAccountStatus, lu.lastSignedIn AS userLastSignedIn
             FROM resident_teachers rt
             LEFT JOIN users u ON rt.reviewedBy = u.id
             LEFT JOIN users lu ON rt.userId = lu.id
             WHERE rt.id = ? LIMIT 1"
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) throw new ApiError(404, 'Resident application not found.');
        $row['supportingDocs'] = !empty($row['supportingDocsJson']) ? (json_decode((string) $row['supportingDocsJson'], true) ?: []) : [];
        $row['pendingProfileChanges'] = !empty($row['pendingProfileChangesJson']) ? (json_decode((string) $row['pendingProfileChangesJson'], true) ?: null) : null;
        unset($row['supportingDocsJson'], $row['pendingProfileChangesJson']);

        $histStmt = database()->prepare(
            "SELECT rah.*, u.name AS actorName FROM resident_application_history rah LEFT JOIN users u ON rah.actorUserId = u.id WHERE rah.residentTeacherId = ? ORDER BY rah.createdAt DESC, rah.id DESC"
        );
        $histStmt->execute([$id]);
        $row['history'] = $histStmt->fetchAll();

        $fsStmt = database()->prepare("SELECT id, referenceNumber, submittedAt, status FROM formSubmissions WHERE linkedEntityType = 'resident_teachers' AND linkedEntityId = ? ORDER BY id DESC LIMIT 1");
        $fsStmt->execute([$id]);
        $fsRow = $fsStmt->fetch();
        $row['formSubmission'] = $fsRow ?: null;
        $row['attachments'] = $fsRow ? loadSubmissionAttachments((int) $fsRow['id']) : [];

        $bpStmt = database()->prepare('SELECT id, title, category, status, createdAt FROM resident_best_practices WHERE teacherId = ? ORDER BY updatedAt DESC');
        $bpStmt->execute([$id]);
        $row['bestPractices'] = $bpStmt->fetchAll();

        respond($row);
    }

    if (preg_match('#^/admin/resident-applications/(\d+)/decision$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        $data = jsonBody();
        $action = (string) ($data['action'] ?? '');
        $note = inputString($data, 'note', 4000) ?? inputString($data, 'reason', 4000) ?? '';
        $validActions = ['under_review', 'approve', 'publish', 'reject', 'request_info', 'suspend', 'reinstate', 'approve_profile_changes'];
        if (!in_array($action, $validActions, true)) {
            throw new ApiError(400, 'Invalid application decision action.');
        }
        if (in_array($action, ['reject', 'request_info'], true) && trim($note) === '') {
            throw new ApiError(400, $action === 'reject' ? 'Please provide a rejection reason.' : 'Please specify what additional information is requested.');
        }

        $pdo = database();
        $pdo->beginTransaction();
        try {
            $find = $pdo->prepare('SELECT * FROM resident_teachers WHERE id = ? LIMIT 1 FOR UPDATE');
            $find->execute([$id]);
            $resident = $find->fetch();
            if (!$resident) throw new ApiError(404, 'Resident application not found.');

            $fromStatus = (string) $resident['status'];
            $toStatus = $fromStatus;
            $linkedUserId = !empty($resident['userId']) ? (int) $resident['userId'] : null;

            if (!$linkedUserId) {
                $uFind = $pdo->prepare('SELECT id, role FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1 FOR UPDATE');
                $uFind->execute([(string) $resident['email']]);
                $uRow = $uFind->fetch();
                if ($uRow) {
                    $linkedUserId = (int) $uRow['id'];
                } elseif (in_array($action, ['approve', 'publish', 'reinstate'], true)) {
                    $pdo->prepare("INSERT INTO users (name, email, role, account_status, account_type, loginMethod) VALUES (?, ?, 'user', 'active', 'resident_teacher', 'local')")
                        ->execute([$resident['fullName'], strtolower((string) $resident['email'])]);
                    $linkedUserId = (int) $pdo->lastInsertId();
                }
            }

            if ($action === 'under_review') {
                $toStatus = 'under_review';
                $pdo->prepare("UPDATE resident_teachers SET status='under_review', userId=COALESCE(userId, ?), reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$linkedUserId, $actor['id'], $id]);
            } elseif ($action === 'approve' || $action === 'publish') {
                $toStatus = $action === 'publish' ? 'published' : 'approved';
                $pubAtSql = $action === 'publish' ? 'COALESCE(publishedAt, NOW())' : 'publishedAt';
                $pdo->prepare("UPDATE resident_teachers SET status=?, userId=?, rejectionReason=NULL, infoRequestNote=NULL, reviewedAt=NOW(), reviewedBy=?, publishedAt=$pubAtSql WHERE id=?")
                    ->execute([$toStatus, $linkedUserId, $actor['id'], $id]);
                if ($linkedUserId) {
                    $pdo->prepare("UPDATE users SET account_status='active', account_type=IF(role IN ('admin','super_admin'), account_type, 'resident_teacher') WHERE id=?")
                        ->execute([$linkedUserId]);
                }
            } elseif ($action === 'reject') {
                $toStatus = 'rejected';
                $pdo->prepare("UPDATE resident_teachers SET status='rejected', rejectionReason=?, reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$note, $actor['id'], $id]);
                if ($linkedUserId) {
                    $pdo->prepare("UPDATE users SET account_status='inactive' WHERE id=? AND role='user'")->execute([$linkedUserId]);
                }
            } elseif ($action === 'request_info') {
                $toStatus = 'under_review';
                $pdo->prepare("UPDATE resident_teachers SET status='under_review', infoRequestNote=?, reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$note, $actor['id'], $id]);
            } elseif ($action === 'suspend') {
                $toStatus = 'suspended';
                $pdo->prepare("UPDATE resident_teachers SET status='suspended', infoRequestNote=COALESCE(NULLIF(?, ''), infoRequestNote), reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$note, $actor['id'], $id]);
                if ($linkedUserId) {
                    $pdo->prepare("UPDATE users SET account_status='inactive' WHERE id=? AND role='user'")->execute([$linkedUserId]);
                }
            } elseif ($action === 'reinstate') {
                $toStatus = 'approved';
                $pdo->prepare("UPDATE resident_teachers SET status='approved', rejectionReason=NULL, infoRequestNote=NULL, reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$actor['id'], $id]);
                if ($linkedUserId) {
                    $pdo->prepare("UPDATE users SET account_status='active' WHERE id=?")->execute([$linkedUserId]);
                }
            } elseif ($action === 'approve_profile_changes') {
                $pending = !empty($resident['pendingProfileChangesJson']) ? (json_decode((string) $resident['pendingProfileChangesJson'], true) ?: []) : [];
                $newSchool = $pending['modelSchool'] ?? $resident['modelSchool'];
                $newCohort = $pending['cohort'] ?? $resident['cohort'];
                $pdo->prepare("UPDATE resident_teachers SET modelSchool=?, cohort=?, pendingProfileChangesJson=NULL, reviewedAt=NOW(), reviewedBy=? WHERE id=?")
                    ->execute([$newSchool, $newCohort, $actor['id'], $id]);
            }

            $pdo->prepare("UPDATE formSubmissions SET status=?, reviewNotes=COALESCE(NULLIF(?, ''), reviewNotes), reviewedAt=NOW(), reviewedBy=? WHERE linkedEntityType='resident_teachers' AND linkedEntityId=?")
                ->execute([in_array($toStatus, ['approved', 'published'], true) ? 'approved' : ($toStatus === 'rejected' ? 'rejected' : 'under_review'), $note, $actor['id'], $id]);

            $pdo->prepare('INSERT INTO resident_application_history (residentTeacherId, actorUserId, action, fromStatus, toStatus, note) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$id, $actor['id'], $action, $fromStatus, $toStatus, $note ?: null]);

            $pdo->commit();
        } catch (Throwable $err) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $err;
        }

        logAdminActivity((int) $actor['id'], 'resident_application_' . $action, 'resident_teachers', $id, ['from' => $fromStatus, 'to' => $toStatus, 'note' => $note]);

        if (!empty($linkedUserId)) {
            $notifMessages = [
                'approve' => ['Application Approved', 'Your PTRP resident teacher registration has been approved. You can now sign in to the Residents Portal.', '/resident-portal'],
                'publish' => ['Application Approved & Published', 'Your PTRP resident profile is approved and now visible in the directory. Welcome to the Residents Portal!', '/resident-portal'],
                'reject' => ['Application Decision', 'Your resident registration was not approved. Reason: ' . $note, '/portal'],
                'request_info' => ['Additional Information Requested', 'An administrator requested more information on your application: ' . $note, '/portal'],
                'suspend' => ['Residents Portal Account Suspended', 'Your Residents Portal access has been suspended. Please contact an administrator.', '/portal'],
                'reinstate' => ['Residents Portal Access Reinstated', 'Your Residents Portal access has been restored.', '/resident-portal'],
                'approve_profile_changes' => ['Profile Change Approved', 'Your requested school/cohort update has been approved.', '/resident-portal'],
            ];
            if (isset($notifMessages[$action])) {
                createNotification((int) $linkedUserId, 'resident_status_' . $action, $notifMessages[$action][0], $notifMessages[$action][1], $notifMessages[$action][2]);
                sendResidentStatusEmail((string) $resident['email'], 'PTR Alumni Network: ' . $notifMessages[$action][0], $notifMessages[$action][1]);
            }
        }

        $fetch = database()->prepare('SELECT * FROM resident_teachers WHERE id = ? LIMIT 1');
        $fetch->execute([$id]);
        respond($fetch->fetch());
    }

    if ($route === '/admin/resident-teachers' && $method === 'GET') {
        requireAdmin();
        $status = $_GET['status'] ?? null;
        $search = $_GET['search'] ?? null;
        $sql = "SELECT rt.*, u.name AS reviewerName FROM resident_teachers rt LEFT JOIN users u ON rt.reviewedBy = u.id";
        $params = [];
        $where = [];
        if ($status) { $where[] = 'rt.status = ?'; $params[] = $status; }
        if ($search) { $where[] = '(rt.fullName LIKE ? OR rt.email LIKE ? OR rt.modelSchool LIKE ?)'; $like = "%$search%"; $params[] = $like; $params[] = $like; $params[] = $like; }
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY rt.createdAt DESC';
        $statement = database()->prepare($sql);
        $statement->execute($params);
        respond($statement->fetchAll());
    }

    if ($route === '/admin/resident-teachers' && $method === 'POST') {
        requireSameOrigin();
        $user = requireAdmin();
        $data = jsonBody();
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        $fullName = inputString($data, 'fullName', 255, true);
        $email = strtolower((string) inputString($data, 'email', 320, true));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError(400, 'Please provide a valid email address.');
        $phone = inputString($data, 'phone', 64);
        $gender = $data['gender'] ?? null;
        $district = inputString($data, 'district', 120);
        $sector = inputString($data, 'sector', 120);
        $modelSchool = inputString($data, 'modelSchool', 255);
        $hostTtc = inputString($data, 'hostTtc', 160);
        $cohort = inputString($data, 'cohort', 80);
        $participationYear = inputString($data, 'participationYear', 40);
        $teachingExperience = inputString($data, 'teachingExperience', 120);
        $qualifications = inputString($data, 'qualifications', 4000);
        $position = inputString($data, 'position', 255);
        $bestPractice = inputString($data, 'bestPractice', 255);
        $bestPracticeDescription = inputString($data, 'bestPracticeDescription', 5000);
        $subjects = inputString($data, 'subjects', 5000);
        $skills = inputString($data, 'skills', 5000);
        $contributions = inputString($data, 'contributions', 5000);
        $bio = inputString($data, 'bio', 5000);
        $photoUrl = inputString($data, 'photoUrl', 700);
        $isAlumni = !empty($data['isAlumni']) ? 1 : 0;
        $status = $data['status'] ?? 'pending';
        if (!in_array($status, ['draft','pending','under_review','approved','published','rejected','suspended','unpublished'], true)) throw new ApiError(400, 'Invalid status.');
        $isFeatured = !empty($data['isFeatured']);
        $displayOrder = (isset($data['displayOrder']) && is_numeric($data['displayOrder'])) ? (int) $data['displayOrder'] : 0;

        if ($id > 0) {
            $updates = [];
            $values = [];
            $fields = ['fullName','email','phone','gender','district','sector','modelSchool','hostTtc','cohort','participationYear','teachingExperience','qualifications','position','bestPractice','bestPracticeDescription','subjects','skills','contributions','bio','photoUrl','status','isFeatured','isAlumni','displayOrder'];
            $fieldValues = [$fullName,$email,$phone,$gender,$district,$sector,$modelSchool,$hostTtc,$cohort,$participationYear,$teachingExperience,$qualifications,$position,$bestPractice,$bestPracticeDescription,$subjects,$skills,$contributions,$bio,$photoUrl,$status,$isFeatured ? 1 : 0,$isAlumni,$displayOrder];
            foreach ($fields as $i => $field) {
                $updates[] = "$field = ?";
                $values[] = $fieldValues[$i];
            }
            if ($status === 'published' && empty($data['publishedAt'])) { $updates[] = 'publishedAt = NOW()'; }
            $values[] = $id;
            $statement = database()->prepare('UPDATE resident_teachers SET ' . implode(', ', $updates) . ' WHERE id = ?');
            $statement->execute($values);
        } else {
            $check = database()->prepare('SELECT id FROM resident_teachers WHERE LOWER(email) = ? LIMIT 1');
            $check->execute([$email]);
            if ($check->fetch()) throw new ApiError(409, 'A registration with this email already exists.');
            $publishedAt = ($status === 'published') ? 'NOW()' : 'NULL';
            $statement = database()->prepare(
                "INSERT INTO resident_teachers (fullName, email, phone, gender, district, sector, modelSchool, hostTtc, cohort, participationYear, teachingExperience, qualifications, position, bestPractice, bestPracticeDescription, subjects, skills, contributions, bio, photoUrl, status, isFeatured, isAlumni, displayOrder, publishedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, $publishedAt)"
            );
            $statement->execute([$fullName, $email, $phone, $gender, $district, $sector, $modelSchool, $hostTtc, $cohort, $participationYear, $teachingExperience, $qualifications, $position, $bestPractice, $bestPracticeDescription, $subjects, $skills, $contributions, $bio, $photoUrl, $status, $isFeatured ? 1 : 0, $isAlumni, $displayOrder]);
            $id = (int) database()->lastInsertId();
        }

        logAdminActivity((int) $user['id'], 'saved_resident_teacher', 'resident_teacher', $id, ['fullName' => $fullName, 'email' => $email, 'status' => $status]);
        $fetch = database()->prepare('SELECT * FROM resident_teachers WHERE id = ?');
        $fetch->execute([$id]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/resident-teachers/(\d+)/status$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $user = requireAdmin();
        $teacherId = (int) $matches[1];
        $data = jsonBody();
        $status = $data['status'] ?? '';
        if (!in_array($status, ['draft','pending','under_review','approved','published','rejected','suspended','unpublished'], true)) throw new ApiError(400, 'Invalid status.');
        $isFeatured = isset($data['isFeatured']) ? (bool) $data['isFeatured'] : null;
        $displayOrder = isset($data['displayOrder']) && is_numeric($data['displayOrder']) ? (int) $data['displayOrder'] : null;

        $teacherStmt = database()->prepare('SELECT * FROM resident_teachers WHERE id = ? LIMIT 1');
        $teacherStmt->execute([$teacherId]);
        $teacher = $teacherStmt->fetch();
        if (!$teacher) throw new ApiError(404, 'Resident teacher not found.');

        $updates = ['status = ?'];
        $values = [$status];
        if ($isFeatured !== null) { $updates[] = 'isFeatured = ?'; $values[] = $isFeatured ? 1 : 0; }
        if ($displayOrder !== null) { $updates[] = 'displayOrder = ?'; $values[] = $displayOrder; }
        if ($status === 'published') $updates[] = 'publishedAt = NOW()';
        if ($status === 'unpublished') $updates[] = 'publishedAt = NULL';
        if ($status === 'pending') {
            $updates[] = 'reviewedAt = NULL';
            $updates[] = 'reviewedBy = NULL';
        } else {
            $updates[] = 'reviewedAt = NOW()';
            $updates[] = 'reviewedBy = ?';
            $values[] = $user['id'];
        }

        $values[] = $teacherId;
        database()->prepare('UPDATE resident_teachers SET ' . implode(', ', $updates) . ' WHERE id = ?')->execute($values);
        if (!empty($teacher['userId'])) {
            $accStatus = in_array($status, ['approved', 'published'], true) ? 'active' : 'inactive';
            database()->prepare("UPDATE users SET account_status = ? WHERE id = ? AND role = 'user'")->execute([$accStatus, (int) $teacher['userId']]);
        }

        logAdminActivity((int) $user['id'], 'status_changed_resident_teacher', 'resident_teacher', $teacherId, ['status' => $status, 'isFeatured' => $isFeatured, 'displayOrder' => $displayOrder]);

        $fetch = database()->prepare('SELECT * FROM resident_teachers WHERE id = ?');
        $fetch->execute([$teacherId]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/resident-teachers/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $user = requireAdmin();
        $teacherId = (int) $matches[1];
        $teacherStmt = database()->prepare('SELECT fullName FROM resident_teachers WHERE id = ? LIMIT 1');
        $teacherStmt->execute([$teacherId]);
        $teacher = $teacherStmt->fetch();
        if (!$teacher) throw new ApiError(404, 'Resident teacher not found.');

        database()->prepare('DELETE FROM resident_best_practices WHERE teacherId = ?')->execute([$teacherId]);
        database()->prepare('DELETE FROM resident_teachers WHERE id = ?')->execute([$teacherId]);
        logAdminActivity((int) $user['id'], 'deleted_resident_teacher', 'resident_teacher', $teacherId, ['fullName' => $teacher['fullName']]);

        respond(['success' => true]);
    }

    // Best Practices - Admin & Editor Moderation CRUD
    if ($route === '/admin/resident-best-practices' && $method === 'GET') {
        requireEditor();
        $status = trim((string) ($_GET['status'] ?? ''));
        $search = trim((string) ($_GET['search'] ?? ''));
        $sql = "SELECT rbp.*, rt.fullName AS teacherName, rt.email AS teacherEmail, COALESCE(NULLIF(rbp.modelSchool, ''), rt.modelSchool) AS resolvedSchool,
                       (SELECT COUNT(*) FROM best_practice_attachments bpa WHERE bpa.practiceId = rbp.id) AS attachmentCount,
                       (SELECT COUNT(*) FROM best_practice_comments bpc WHERE bpc.practiceId = rbp.id AND bpc.status != 'deleted') AS commentCount
                FROM resident_best_practices rbp
                LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id";
        $where = [];
        $params = [];
        if ($status !== '' && $status !== 'all') { $where[] = 'rbp.status = ?'; $params[] = $status; }
        if ($search !== '') {
            $where[] = '(rbp.title LIKE ? OR rbp.description LIKE ? OR rt.fullName LIKE ? OR rbp.subject LIKE ?)';
            $like = '%' . $search . '%';
            array_push($params, $like, $like, $like, $like);
        }
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY CASE rbp.status WHEN \'pending_review\' THEN 0 WHEN \'changes_requested\' THEN 1 ELSE 2 END, rbp.updatedAt DESC';
        $stmt = database()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        $attStmt = database()->prepare('SELECT * FROM best_practice_attachments WHERE practiceId = ? ORDER BY id ASC');
        foreach ($rows as &$r) {
            $attStmt->execute([(int) $r['id']]);
            $r['attachments'] = $attStmt->fetchAll();
        }
        respond($rows);
    }

    if ($route === '/admin/resident-best-practices' && $method === 'POST') {
        requireSameOrigin();
        $user = requireEditor();
        $data = jsonBody();
        $id = isset($data['id']) ? (int) $data['id'] : 0;
        $teacherId = isset($data['teacherId']) ? (int) $data['teacherId'] : 0;
        if (!$teacherId) throw new ApiError(400, 'Teacher ID is required.');
        $title = inputString($data, 'title', 255, true);
        $category = inputString($data, 'category', 120, true);
        $description = inputString($data, 'description', 10000, true);
        $modelSchool = inputString($data, 'modelSchool', 255);
        $subject = inputString($data, 'subject', 160);
        $educationLevel = inputString($data, 'educationLevel', 120);
        $cohort = inputString($data, 'cohort', 80);
        $teachingChallenge = inputString($data, 'teachingChallenge', 8000);
        $strategy = inputString($data, 'strategy', 255);
        $implementationSteps = inputString($data, 'implementationSteps', 20000);
        $learningOutcomes = inputString($data, 'learningOutcomes', 8000);
        $lessonsLearned = inputString($data, 'lessonsLearned', 8000);
        $recommendations = inputString($data, 'recommendations', 8000);
        $mediaUrl = inputString($data, 'mediaUrl', 700);
        $mediaType = $data['mediaType'] ?? null;
        if ($mediaType && !in_array($mediaType, ['image','video','document'], true)) throw new ApiError(400, 'Invalid media type.');
        $status = (string) ($data['status'] ?? 'published');
        if (!in_array($status, ['draft','pending_review','changes_requested','approved','published','rejected','archived'], true)) {
            throw new ApiError(400, 'Invalid best practice status.');
        }
        $isFeatured = !empty($data['isFeatured']) ? 1 : 0;
        $pubAtSql = $status === 'published' ? 'COALESCE(publishedAt, NOW())' : 'publishedAt';

        if ($id > 0) {
            $statement = database()->prepare("UPDATE resident_best_practices SET teacherId=?, title=?, category=?, modelSchool=?, subject=?, educationLevel=?, cohort=?, description=?, teachingChallenge=?, strategy=?, implementationSteps=?, learningOutcomes=?, lessonsLearned=?, recommendations=?, mediaUrl=?, mediaType=?, status=?, isFeatured=?, publishedAt=$pubAtSql WHERE id=?");
            $statement->execute([$teacherId, $title, $category, $modelSchool, $subject, $educationLevel, $cohort, $description, $teachingChallenge, $strategy, $implementationSteps, $learningOutcomes, $lessonsLearned, $recommendations, $mediaUrl, $mediaType, $status, $isFeatured, $id]);
        } else {
            $pubVal = $status === 'published' ? 'NOW()' : 'NULL';
            $statement = database()->prepare("INSERT INTO resident_best_practices (teacherId, title, category, modelSchool, subject, educationLevel, cohort, description, teachingChallenge, strategy, implementationSteps, learningOutcomes, lessonsLearned, recommendations, mediaUrl, mediaType, status, isFeatured, publishedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, $pubVal)");
            $statement->execute([$teacherId, $title, $category, $modelSchool, $subject, $educationLevel, $cohort, $description, $teachingChallenge, $strategy, $implementationSteps, $learningOutcomes, $lessonsLearned, $recommendations, $mediaUrl, $mediaType, $status, $isFeatured]);
            $id = (int) database()->lastInsertId();
        }

        logAdminActivity((int) $user['id'], 'saved_best_practice', 'resident_best_practice', $id, ['title' => $title, 'status' => $status]);
        $fetch = database()->prepare('SELECT * FROM resident_best_practices WHERE id = ?');
        $fetch->execute([$id]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/resident-best-practices/(\d+)/review$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = requireEditor();
        $practiceId = (int) $matches[1];
        $data = jsonBody();
        $action = (string) ($data['action'] ?? '');
        $feedback = inputString($data, 'feedback', 4000) ?? inputString($data, 'reviewFeedback', 4000) ?? '';
        if (!in_array($action, ['publish', 'approve', 'request_changes', 'reject', 'archive', 'restore', 'feature', 'unfeature'], true)) {
            throw new ApiError(400, 'Invalid moderation action.');
        }
        if (in_array($action, ['request_changes', 'reject'], true) && trim($feedback) === '') {
            throw new ApiError(400, 'Please provide feedback or a reason for this decision.');
        }

        $find = database()->prepare('SELECT rbp.*, rt.userId AS residentUserId FROM resident_best_practices rbp LEFT JOIN resident_teachers rt ON rbp.teacherId = rt.id WHERE rbp.id = ? LIMIT 1');
        $find->execute([$practiceId]);
        $practice = $find->fetch();
        if (!$practice) throw new ApiError(404, 'Best practice not found.');

        if ($action === 'feature' || $action === 'unfeature') {
            $featuredVal = $action === 'feature' ? 1 : 0;
            database()->prepare('UPDATE resident_best_practices SET isFeatured = ? WHERE id = ?')->execute([$featuredVal, $practiceId]);
        } else {
            $statusMap = [
                'publish' => 'published',
                'approve' => 'published',
                'request_changes' => 'changes_requested',
                'reject' => 'rejected',
                'archive' => 'archived',
                'restore' => 'draft',
            ];
            $nextStatus = $statusMap[$action];
            $pubSql = $nextStatus === 'published' ? ', publishedAt = COALESCE(publishedAt, NOW())' : '';
            database()->prepare("UPDATE resident_best_practices SET status = ?, reviewFeedback = ?, reviewedBy = ?, reviewedAt = NOW() $pubSql WHERE id = ?")
                ->execute([$nextStatus, $feedback ?: null, $actor['id'], $practiceId]);

            $targetUserId = (int) ($practice['userId'] ?: $practice['residentUserId'] ?: 0);
            if ($targetUserId > 0) {
                $titles = [
                    'published' => ['Best Practice Published', 'Your best practice "' . $practice['title'] . '" has been approved and published in the public library.', '/practices/' . $practiceId],
                    'changes_requested' => ['Changes Requested on Best Practice', 'Feedback for "' . $practice['title'] . '": ' . $feedback, '/resident-portal'],
                    'rejected' => ['Best Practice Submission Declined', 'Your submission "' . $practice['title'] . '" was declined: ' . $feedback, '/resident-portal'],
                ];
                if (isset($titles[$nextStatus])) {
                    createNotification($targetUserId, 'practice_' . $nextStatus, $titles[$nextStatus][0], $titles[$nextStatus][1], $titles[$nextStatus][2]);
                }
            }
        }

        logAdminActivity((int) $actor['id'], 'best_practice_' . $action, 'resident_best_practice', $practiceId, ['feedback' => $feedback]);
        $fetch = database()->prepare('SELECT * FROM resident_best_practices WHERE id = ? LIMIT 1');
        $fetch->execute([$practiceId]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/resident-best-practices/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        $statement = database()->prepare('DELETE FROM resident_best_practices WHERE id = ?');
        $statement->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_best_practice', 'resident_best_practice', $id);
        respond(['success' => true]);
    }

    // Best Practices Comments Moderation
    if ($route === '/admin/best-practices/comments' && $method === 'GET') {
        requireAdmin();
        respond(database()->query(
            "SELECT bpc.*, rbp.title AS practiceTitle
             FROM best_practice_comments bpc
             LEFT JOIN resident_best_practices rbp ON bpc.practiceId = rbp.id
             WHERE bpc.status != 'deleted'
             ORDER BY CASE bpc.status WHEN 'reported' THEN 0 ELSE 1 END, bpc.createdAt DESC LIMIT 200"
        )->fetchAll());
    }

    if (preg_match('#^/admin/best-practices/comments/(\d+)/restore$#', $route, $matches) && $method === 'PATCH') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        database()->prepare("UPDATE best_practice_comments SET status='visible', reportReason=NULL WHERE id=?")->execute([$id]);
        logAdminActivity((int) $actor['id'], 'restored_practice_comment', 'best_practice_comments', $id);
        respond(['success' => true]);
    }

    if (preg_match('#^/admin/best-practices/comments/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $actor = requireAdmin();
        $id = (int) $matches[1];
        database()->prepare("UPDATE best_practice_comments SET status='deleted' WHERE id=?")->execute([$id]);
        logAdminActivity((int) $actor['id'], 'deleted_practice_comment', 'best_practice_comments', $id);
        respond(['success' => true]);
    }

    // =========================================================================
    // Social Media Integration - Administrator endpoints
    // =========================================================================
    requireAdmin();

    if ($route === '/admin/social/accounts' && $method === 'GET') {
        $rows = database()->query("SELECT id, platform, accountId, accountName, pageId, status, syncSchedule, lastSyncAt, syncError, createdAt, updatedAt FROM social_accounts ORDER BY platform, accountName")->fetchAll();
        respond($rows);
    }

    if ($route === '/admin/social/accounts' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser();
        $data = jsonBody();
        $platform = inputString($data, 'platform', 50, true);
        $accountId = inputString($data, 'accountId', 255, true);
        $accountName = inputString($data, 'accountName', 255, true);
        $pageId = inputString($data, 'pageId', 255);
        $accessToken = inputString($data, 'accessToken', 5000);
        $refreshToken = inputString($data, 'refreshToken', 5000);
        $tokenExpiresAt = isset($data['tokenExpiresAt']) && $data['tokenExpiresAt'] !== '' ? $data['tokenExpiresAt'] : null;
        $syncSchedule = inputString($data, 'syncSchedule', 20) ?? 'daily';
        if (!in_array($syncSchedule, ['manual', 'hourly', 'daily', 'weekly'], true)) {
            $syncSchedule = 'daily';
        }

        if (!in_array($platform, ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'website'], true)) {
            throw new ApiError(400, 'Invalid platform.');
        }

        $statement = database()->prepare(
            'INSERT INTO social_accounts (platform, accountId, accountName, pageId, accessToken, refreshToken, tokenExpiresAt, status, syncSchedule)
             VALUES (?, ?, ?, ?, ?, ?, ?, \'connected\', ?)
             ON DUPLICATE KEY UPDATE accountName = VALUES(accountName), pageId = VALUES(pageId),
             accessToken = VALUES(accessToken), refreshToken = VALUES(refreshToken),
             tokenExpiresAt = VALUES(tokenExpiresAt), status = \'connected\', syncSchedule = VALUES(syncSchedule), updatedAt = NOW()'
        );
        $statement->execute([$platform, $accountId, $accountName, $pageId, $accessToken, $refreshToken, $tokenExpiresAt, $syncSchedule]);

        $fetch = database()->prepare('SELECT id, platform, accountId, accountName, pageId, status, syncSchedule, lastSyncAt, syncError, createdAt, updatedAt FROM social_accounts WHERE platform = ? AND accountId = ? LIMIT 1');
        $fetch->execute([$platform, $accountId]);
        respond($fetch->fetch(), 201);
    }

    if (preg_match('#^/admin/social/accounts/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $statement = database()->prepare('DELETE FROM social_accounts WHERE id = ?');
        $statement->execute([(int) $matches[1]]);
        respond(['success' => true]);
    }

    if ($route === '/admin/social/posts' && $method === 'GET') {
        $status = $_GET['status'] ?? 'all';
        $platform = $_GET['platform'] ?? null;
        $section = $_GET['section'] ?? null;
        $category = $_GET['category'] ?? null;
        $limit = queryLimit(100, 300);

        $sql = "SELECT sp.*, COALESCE(sa.accountName, sp.authorName, 'Manual Import') AS accountName, u.name AS approverName
                FROM social_posts sp
                LEFT JOIN social_accounts sa ON sp.accountId = sa.id
                LEFT JOIN users u ON sp.approvedBy = u.id
                WHERE 1=1";
        $params = [];
        if ($status && $status !== 'all') {
            $sql .= " AND sp.websiteStatus = ?";
            $params[] = $status;
        }
        if ($platform) {
            $sql .= " AND sp.platform = ?";
            $params[] = $platform;
        }
        if ($section) {
            $sql .= " AND sp.websiteSection = ?";
            $params[] = $section;
        }
        if ($category) {
            $sql .= " AND sp.category = ?";
            $params[] = $category;
        }
        $sql .= " ORDER BY sp.isFeatured DESC, sp.displayOrder ASC, COALESCE(sp.publishedAt, sp.createdAt) DESC LIMIT ?";
        $params[] = $limit;

        $statement = database()->prepare($sql);
        $statement->execute($params);
        respond($statement->fetchAll());
    }

    if ($route === '/admin/social/inspect-url' && $method === 'POST') {
        requireSameOrigin();
        $data = jsonBody();
        $url = trim((string) ($data['url'] ?? ''));
        if ($url === '' || strlen($url) > 700) {
            throw new ApiError(400, 'Please enter a valid public HTTPS URL.');
        }
        respond(inspectPublicSocialOrWebUrl($url));
    }

    if ($route === '/admin/social/import' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser();
        $data = jsonBody();

        $postUrl = inputString($data, 'postUrl', 700, true);
        $platform = inputString($data, 'platform', 50, true);
        if (!in_array($platform, ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'website'], true)) {
            throw new ApiError(400, 'Unsupported source platform.');
        }
        if (!preg_match('#^https?://#i', $postUrl)) {
            throw new ApiError(400, 'Original URL must start with https:// or http://.');
        }

        $platformPostId = inputString($data, 'platformPostId', 255);
        if (!$platformPostId) {
            $ytId = extractYouTubeVideoIdFromUrl($postUrl);
            $platformPostId = $ytId ? $ytId : substr(sha1(strtolower(trim($postUrl))), 0, 32);
        }

        $dupStmt = database()->prepare('SELECT id, title, websiteStatus FROM social_posts WHERE (platform = ? AND platformPostId = ?) OR postUrl = ? LIMIT 1');
        $dupStmt->execute([$platform, $platformPostId, $postUrl]);
        if ($existing = $dupStmt->fetch()) {
            throw new ApiError(409, 'Duplicate content detected: this URL has already been imported (Record #' . $existing['id'] . ').');
        }

        $title = inputString($data, 'title', 300);
        $message = isset($data['message']) ? trim((string) $data['message']) : null;
        $mediaType = inputString($data, 'mediaType', 30) ?? ($platform === 'youtube' ? 'video' : 'image');
        if (!in_array($mediaType, ['image', 'video', 'carousel', 'text'], true)) {
            $mediaType = 'text';
        }
        $mediaUrl = inputString($data, 'mediaUrl', 700);
        $thumbnailUrl = inputString($data, 'thumbnailUrl', 700) ?? $mediaUrl;
        $embedUrl = inputString($data, 'embedUrl', 700);
        $authorName = inputString($data, 'authorName', 255) ?? 'PTR Alumni Network';
        $category = inputString($data, 'category', 120);
        $tags = inputString($data, 'tags', 500);
        $attribution = inputString($data, 'attribution', 255) ?? $authorName;
        $schoolName = inputString($data, 'schoolName', 255);
        $publishedAt = !empty($data['publishedAt']) ? date('Y-m-d H:i:s', strtotime((string) $data['publishedAt'])) : null;
        $websiteSection = inputString($data, 'websiteSection', 50);
        if ($websiteSection && !in_array($websiteSection, ['gallery', 'news', 'videos', 'homepage', 'impact', 'schools'], true)) {
            throw new ApiError(400, 'Invalid destination website section.');
        }
        $websiteStatus = inputString($data, 'websiteStatus', 30) ?? 'pending';
        if (!in_array($websiteStatus, ['pending', 'approved', 'rejected', 'published', 'archived'], true)) {
            $websiteStatus = 'pending';
        }
        $isFeatured = !empty($data['isFeatured']) ? 1 : 0;
        $displayOrder = (int) ($data['displayOrder'] ?? 0);
        $isApprovedNow = in_array($websiteStatus, ['approved', 'published'], true);

        $stmt = database()->prepare(
            'INSERT INTO social_posts
             (accountId, platform, platformPostId, authorName, title, message, mediaUrl, mediaType, thumbnailUrl, embedUrl, postUrl, category, tags, attribution, schoolName, publishedAt, websiteStatus, websiteSection, displayOrder, isFeatured, approvedBy, approvedAt, updatedBy)
             VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $platform,
            $platformPostId,
            $authorName,
            $title,
            $message,
            $mediaUrl,
            $mediaType,
            $thumbnailUrl,
            $embedUrl,
            $postUrl,
            $category,
            $tags,
            $attribution,
            $schoolName,
            $publishedAt,
            $websiteStatus,
            $websiteSection,
            $displayOrder,
            $isFeatured,
            $isApprovedNow ? $user['id'] : null,
            $isApprovedNow ? date('Y-m-d H:i:s') : null,
            $user['id'],
        ]);
        $newId = (int) database()->lastInsertId();

        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$user['id'], 'social_import', 'social_post', $newId, 'Imported ' . $platform . ' item: ' . ($title ?: $postUrl)]);

        $fetch = database()->prepare('SELECT sp.*, COALESCE(sa.accountName, sp.authorName) AS accountName, u.name AS approverName FROM social_posts sp LEFT JOIN social_accounts sa ON sp.accountId = sa.id LEFT JOIN users u ON sp.approvedBy = u.id WHERE sp.id = ?');
        $fetch->execute([$newId]);
        respond($fetch->fetch(), 201);
    }

    if ($route === '/admin/social/posts/reorder' && $method === 'POST') {
        requireSameOrigin();
        $data = jsonBody();
        $items = $data['items'] ?? null;
        if (!is_array($items)) throw new ApiError(400, 'Expected items array.');
        $stmt = database()->prepare('UPDATE social_posts SET displayOrder = ? WHERE id = ?');
        foreach ($items as $item) {
            if (!empty($item['id'])) {
                $stmt->execute([(int) ($item['displayOrder'] ?? 0), (int) $item['id']]);
            }
        }
        respond(['success' => true]);
    }

    if (preg_match('#^/admin/social/posts/(\d+)$#', $route, $matches) && $method === 'PUT') {
        requireSameOrigin();
        $user = currentUser();
        $postId = (int) $matches[1];
        $stmt = database()->prepare('SELECT * FROM social_posts WHERE id = ? LIMIT 1');
        $stmt->execute([$postId]);
        $existing = $stmt->fetch();
        if (!$existing) throw new ApiError(404, 'Social post not found.');

        $data = jsonBody();
        $websiteSection = array_key_exists('websiteSection', $data) ? inputString($data, 'websiteSection', 50) : $existing['websiteSection'];
        if ($websiteSection && !in_array($websiteSection, ['gallery', 'news', 'videos', 'homepage', 'impact', 'schools'], true)) {
            throw new ApiError(400, 'Invalid website section.');
        }
        $websiteStatus = array_key_exists('websiteStatus', $data) ? inputString($data, 'websiteStatus', 30) : $existing['websiteStatus'];
        if (!$websiteStatus || !in_array($websiteStatus, ['pending', 'approved', 'rejected', 'published', 'archived'], true)) {
            $websiteStatus = $existing['websiteStatus'];
        }
        $isApprovedNow = in_array($websiteStatus, ['approved', 'published'], true);
        $publishedAt = array_key_exists('publishedAt', $data)
            ? (!empty($data['publishedAt']) ? date('Y-m-d H:i:s', strtotime((string) $data['publishedAt'])) : null)
            : $existing['publishedAt'];

        $update = database()->prepare(
            'UPDATE social_posts
             SET title = ?, message = ?, authorName = ?, mediaUrl = ?, mediaType = ?, thumbnailUrl = ?, embedUrl = ?, postUrl = ?, category = ?, tags = ?, attribution = ?, schoolName = ?, publishedAt = ?, websiteStatus = ?, websiteSection = ?, isFeatured = ?, displayOrder = ?, approvedBy = ?, approvedAt = ?, updatedBy = ?
             WHERE id = ?'
        );
        $update->execute([
            array_key_exists('title', $data) ? inputString($data, 'title', 300) : $existing['title'],
            array_key_exists('message', $data) ? trim((string) $data['message']) : $existing['message'],
            array_key_exists('authorName', $data) ? inputString($data, 'authorName', 255) : $existing['authorName'],
            array_key_exists('mediaUrl', $data) ? inputString($data, 'mediaUrl', 700) : $existing['mediaUrl'],
            array_key_exists('mediaType', $data) ? (inputString($data, 'mediaType', 30) ?? $existing['mediaType']) : $existing['mediaType'],
            array_key_exists('thumbnailUrl', $data) ? inputString($data, 'thumbnailUrl', 700) : $existing['thumbnailUrl'],
            array_key_exists('embedUrl', $data) ? inputString($data, 'embedUrl', 700) : $existing['embedUrl'],
            array_key_exists('postUrl', $data) ? inputString($data, 'postUrl', 700) : $existing['postUrl'],
            array_key_exists('category', $data) ? inputString($data, 'category', 120) : $existing['category'],
            array_key_exists('tags', $data) ? inputString($data, 'tags', 500) : $existing['tags'],
            array_key_exists('attribution', $data) ? inputString($data, 'attribution', 255) : $existing['attribution'],
            array_key_exists('schoolName', $data) ? inputString($data, 'schoolName', 255) : $existing['schoolName'],
            $publishedAt,
            $websiteStatus,
            $websiteSection,
            array_key_exists('isFeatured', $data) ? (!empty($data['isFeatured']) ? 1 : 0) : (int) $existing['isFeatured'],
            array_key_exists('displayOrder', $data) ? (int) $data['displayOrder'] : (int) $existing['displayOrder'],
            $isApprovedNow ? ($existing['approvedBy'] ?: $user['id']) : null,
            $isApprovedNow ? ($existing['approvedAt'] ?: date('Y-m-d H:i:s')) : null,
            $user['id'],
            $postId,
        ]);

        $fetch = database()->prepare('SELECT sp.*, COALESCE(sa.accountName, sp.authorName) AS accountName, u.name AS approverName FROM social_posts sp LEFT JOIN social_accounts sa ON sp.accountId = sa.id LEFT JOIN users u ON sp.approvedBy = u.id WHERE sp.id = ?');
        $fetch->execute([$postId]);
        respond($fetch->fetch());
    }

    if (preg_match('#^/admin/social/posts/(\d+)$#', $route, $matches) && $method === 'DELETE') {
        requireSameOrigin();
        $user = currentUser();
        $postId = (int) $matches[1];
        $stmt = database()->prepare('DELETE FROM social_posts WHERE id = ?');
        $stmt->execute([$postId]);
        database()->prepare('INSERT INTO admin_activity_logs (adminId, action, entityType, entityId, details) VALUES (?, ?, ?, ?, ?)')
            ->execute([$user['id'], 'social_delete', 'social_post', $postId, 'Deleted imported social/archive record #' . $postId]);
        respond(['success' => true]);
    }

    if (preg_match('#^/admin/social/posts/(\d+)/(approve|reject|publish|archive)$#', $route, $matches) && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser();
        $postId = (int) $matches[1];
        $action = $matches[2];

        $statement = database()->prepare('SELECT * FROM social_posts WHERE id = ? LIMIT 1');
        $statement->execute([$postId]);
        $post = $statement->fetch();
        if (!$post) throw new ApiError(404, 'Social post not found.');

        if ($action === 'approve') {
            $newStatus = 'approved';
        } elseif ($action === 'reject') {
            $newStatus = 'rejected';
        } elseif ($action === 'archive') {
            $newStatus = 'archived';
        } elseif ($action === 'publish') {
            $data = jsonBody();
            $section = inputString($data, 'section', 50, true);
            if (!in_array($section, ['gallery', 'news', 'videos', 'homepage', 'impact', 'schools'], true)) {
                throw new ApiError(400, 'Invalid website section.');
            }
            $newStatus = 'published';
            $statement = database()->prepare('UPDATE social_posts SET websiteStatus = ?, websiteSection = ?, approvedBy = COALESCE(approvedBy, ?), approvedAt = COALESCE(approvedAt, NOW()), updatedBy = ? WHERE id = ?');
            $statement->execute([$newStatus, $section, $user['id'], $user['id'], $postId]);
        } else {
            throw new ApiError(400, 'Invalid action.');
        }

        if ($action !== 'publish') {
            $approvedBy = $newStatus === 'approved' ? ($post['approvedBy'] ?: $user['id']) : $post['approvedBy'];
            $approvedAt = $newStatus === 'approved' ? ($post['approvedAt'] ?: date('Y-m-d H:i:s')) : $post['approvedAt'];
            $statement = database()->prepare('UPDATE social_posts SET websiteStatus = ?, approvedBy = ?, approvedAt = ?, updatedBy = ? WHERE id = ?');
            $statement->execute([$newStatus, $approvedBy, $approvedAt, $user['id'], $postId]);
        }

        $fetch = database()->prepare('SELECT sp.*, COALESCE(sa.accountName, sp.authorName) AS accountName, u.name AS approverName FROM social_posts sp LEFT JOIN social_accounts sa ON sp.accountId = sa.id LEFT JOIN users u ON sp.approvedBy = u.id WHERE sp.id = ?');
        $fetch->execute([$postId]);
        if ($newStatus === 'approved' || $newStatus === 'published') {
            notifyAdmins('social_post_' . $newStatus, 'Social post ' . $newStatus, 'A social media post was ' . $newStatus . ' for website publishing.', '/admin#social');
        }
        respond($fetch->fetch());
    }

    if ($route === '/admin/social/sync' && $method === 'POST') {
        requireSameOrigin();
        $user = currentUser();
        $data = jsonBody();
        $accountId = isset($data['accountId']) ? (int) $data['accountId'] : null;

        $accounts = [];
        if ($accountId) {
            $stmt = database()->prepare('SELECT * FROM social_accounts WHERE id = ? AND status = \'connected\'');
            $stmt->execute([$accountId]);
            $row = $stmt->fetch();
            if (!$row) throw new ApiError(404, 'Connected account not found.');
            $accounts[] = $row;
        } else {
            $stmt = database()->query("SELECT * FROM social_accounts WHERE status = 'connected'");
            $accounts = $stmt->fetchAll();
        }

        $results = [];
        foreach ($accounts as $account) {
            $logId = null;
            $logStmt = database()->prepare(
                'INSERT INTO social_sync_logs (accountId, platform, status, recordsFetched, recordsImported, recordsUpdated, startedAt)
                 VALUES (?, ?, \'failed\', 0, 0, 0, NOW())'
            );
            $logStmt->execute([$account['id'], $account['platform']]);
            $logId = (int) database()->lastInsertId();

            try {
                $result = syncSocialAccount($account);
                database()->prepare(
                    'UPDATE social_sync_logs SET status = ?, recordsFetched = ?, recordsImported = ?, recordsUpdated = ?, completedAt = NOW() WHERE id = ?'
                )->execute([
                    $result['status'],
                    $result['fetched'] ?? 0,
                    $result['imported'] ?? 0,
                    $result['updated'] ?? 0,
                    $logId,
                ]);
                // Update account sync timestamp
                database()->prepare(
                    'UPDATE social_accounts SET lastSyncAt = NOW(), syncError = NULL WHERE id = ?'
                )->execute([$account['id']]);
                $results[] = ['accountId' => $account['id'], 'platform' => $account['platform'], 'status' => 'success', 'imported' => $result['imported'] ?? 0];
            } catch (Throwable $e) {
                database()->prepare(
                    'UPDATE social_sync_logs SET status = ?, errorMessage = ?, completedAt = NOW() WHERE id = ?'
                )->execute(['failed', $e->getMessage(), $logId]);
                database()->prepare(
                    'UPDATE social_accounts SET syncError = ? WHERE id = ?'
                )->execute([$e->getMessage(), $account['id']]);
                $results[] = ['accountId' => $account['id'], 'platform' => $account['platform'], 'status' => 'failed', 'error' => $e->getMessage()];
            }
        }

        respond(['results' => $results]);
    }

    if ($route === '/admin/social/sync-logs' && $method === 'GET') {
        $limit = queryLimit(50, 200);
        $rows = database()->query(
            "SELECT sync_log.*, sa.accountName, sa.platform as accountPlatform
             FROM social_sync_logs sync_log
             JOIN social_accounts sa ON sync_log.accountId = sa.id
             ORDER BY sync_log.startedAt DESC LIMIT " . $limit
        )->fetchAll();
        respond($rows);
    }

    // =========================================================================
    // Social Media OAuth callback (platform redirects here after user authorization)
    // =========================================================================
    if ($route === '/social/oauth/callback' && $method === 'GET') {
        $platform = $_GET['platform'] ?? '';
        $code = $_GET['code'] ?? '';
        $state = $_GET['state'] ?? '';
        $error = $_GET['error'] ?? '';

        if ($error) {
            header('Location: ' . basePath() . '/admin#social?error=' . urlencode($error));
            exit;
        }
        if (!$platform || !$code) {
            header('Location: ' . basePath() . '/admin#social?error=missing_params');
            exit;
        }

        try {
            $accountData = exchangeOAuthCode($platform, $code, $state);
            // Store account - redirect to admin with success
            $stmt = database()->prepare(
                'INSERT INTO social_accounts (platform, accountId, accountName, pageId, accessToken, refreshToken, tokenExpiresAt, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, \'connected\')
                 ON DUPLICATE KEY UPDATE accountName = VALUES(accountName), accessToken = VALUES(accessToken),
                 refreshToken = VALUES(refreshToken), tokenExpiresAt = VALUES(tokenExpiresAt), status = \'connected\', updatedAt = NOW()'
            );
            $stmt->execute([
                $platform,
                $accountData['accountId'],
                $accountData['accountName'],
                $accountData['pageId'] ?? null,
                $accountData['accessToken'],
                $accountData['refreshToken'] ?? null,
                $accountData['tokenExpiresAt'] ?? null,
            ]);
            header('Location: ' . basePath() . '/admin#social?connected=1');
            exit;
        } catch (Throwable $e) {
            header('Location: ' . basePath() . '/admin#social?error=' . urlencode($e->getMessage()));
            exit;
        }
    }

    throw new ApiError(404, 'API endpoint not found: ' . $route);
}

try {
    routeRequest();
} catch (ApiError $error) {
    respond(['error' => $error->getMessage()], $error->status);
} catch (Throwable $error) {
    error_log('PTRP API error: ' . $error->getMessage());
    $status = 500;
    $message = strtolower((string) getenv('APP_ENV')) === 'development'
        ? 'The request could not be completed: ' . $error->getMessage()
        : 'The request could not be completed.';
    if ($error instanceof PDOException) {
        $driverCode = (int) ($error->errorInfo[1] ?? 0);
        $code = (int) $error->getCode();
        $isConnError = in_array($driverCode, [2002, 2003, 1045, 1049], true)
            || in_array($code, [2002, 2003], true)
            || str_contains($error->getMessage(), '[2002]')
            || str_contains($error->getMessage(), 'Connection refused');
        if ($isConnError) {
            $status = 503;
            $message = 'The database service is temporarily unavailable. Please try again later.';
        } elseif (strtolower((string) getenv('APP_ENV')) !== 'development') {
            $message = 'A database operation could not be completed. Please try again later.';
        }
    } elseif ($error instanceof RuntimeException && str_starts_with($error->getMessage(), 'Database configuration is incomplete')) {
        $status = 503;
        $message = 'The database service is temporarily unavailable. Please try again later.';
    }
    respond(['error' => $message], $status);
}

/* ============================================================================
   Social Media Helper Functions
   ============================================================================ */

/**
 * Build the OAuth authorization URL for a platform.
 */
function socialOAuthUrl(string $platform): array {
    $settings = config();
    $base = rtrim((string) ($settings['social_oauth_callback_base'] ?? ''), '/');
    $callback = $base . basePath() . '/api/social/oauth/callback?platform=' . urlencode($platform);

    switch ($platform) {
        case 'facebook':
            $appId = $settings['social_facebook_app_id'] ?? '';
            if (!$appId) throw new ApiError(503, 'Facebook App ID not configured.');
            $url = 'https://www.facebook.com/v19.0/dialog/oauth?' . http_build_query([
                'client_id' => $appId,
                'redirect_uri' => $callback,
                'scope' => 'pages_read_engagement,pages_manage_posts,instagram_basic',
                'state' => bin2hex(random_bytes(16)),
            ]);
            return ['url' => $url, 'platform' => 'facebook'];
        case 'instagram':
            $appId = $settings['social_instagram_app_id'] ?? $settings['social_facebook_app_id'] ?? '';
            if (!$appId) throw new ApiError(503, 'Instagram/Facebook App ID not configured.');
            $url = 'https://api.instagram.com/oauth/authorize?' . http_build_query([
                'client_id' => $appId,
                'redirect_uri' => $callback,
                'scope' => 'instagram_basic,instagram_content_publish',
                'response_type' => 'code',
                'state' => bin2hex(random_bytes(16)),
            ]);
            return ['url' => $url, 'platform' => 'instagram'];
        case 'youtube':
            $apiKey = $settings['social_youtube_api_key'] ?? '';
            if (!$apiKey) throw new ApiError(503, 'YouTube API key not configured.');
            // YouTube uses OAuth 2.0; for server-side we need client credentials.
            // This endpoint returns the API key status; full OAuth requires client_id/secret.
            return ['url' => null, 'platform' => 'youtube', 'note' => 'YouTube Data API v3 key configured. Public channel feeds can be fetched without OAuth.' ];
        case 'tiktok':
            $appId = $settings['social_tiktok_app_id'] ?? '';
            if (!$appId) throw new ApiError(503, 'TikTok App ID not configured.');
            $url = 'https://www.tiktok.com/v2/auth/authorize?' . http_build_query([
                'client_key' => $appId,
                'redirect_uri' => $callback,
                'scope' => 'user.info.basic,video.list',
                'response_type' => 'code',
                'state' => bin2hex(random_bytes(16)),
            ]);
            return ['url' => $url, 'platform' => 'tiktok'];
        default:
            throw new ApiError(400, 'Unknown platform.');
    }
}

/**
 * Exchange an OAuth authorization code for tokens and account info.
 */
function exchangeOAuthCode(string $platform, string $code, string $state): array {
    $settings = config();
    $base = rtrim((string) ($settings['social_oauth_callback_base'] ?? ''), '/');
    $callback = $base . basePath() . '/api/social/oauth/callback?platform=' . urlencode($platform);

    switch ($platform) {
        case 'facebook':
            $appId = $settings['social_facebook_app_id'] ?? '';
            $appSecret = $settings['social_facebook_app_secret'] ?? '';
            if (!$appId || !$appSecret) throw new ApiError(503, 'Facebook app credentials not configured.');
            // Exchange code for short-lived token
            $tokenResp = @file_get_contents('https://graph.facebook.com/v19.0/oauth/access_token?' . http_build_query([
                'client_id' => $appId,
                'redirect_uri' => $callback,
                'client_secret' => $appSecret,
                'code' => $code,
            ]));
            if ($tokenResp === false) throw new ApiError(502, 'Facebook token exchange failed.');
            $tokenData = json_decode($tokenResp, true);
            if (empty($tokenData['access_token'])) throw new ApiError(502, 'Facebook did not return an access token.');
            $accessToken = $tokenData['access_token'];
            // Get long-lived token
            $longResp = @file_get_contents('https://graph.facebook.com/v19.0/oauth/access_token?' . http_build_query([
                'grant_type' => 'fb_exchange_token',
                'client_id' => $appId,
                'client_secret' => $appSecret,
                'fb_exchange_token' => $accessToken,
            ]));
            if ($longResp !== false) {
                $longData = json_decode($longResp, true);
                if (!empty($longData['access_token'])) {
                    $accessToken = $longData['access_token'];
                }
            }
            // Get accounts/pages
            $meResp = @file_get_contents('https://graph.facebook.com/v19.0/me/accounts?access_token=' . urlencode($accessToken));
            if ($meResp === false) throw new ApiError(502, 'Failed to fetch Facebook accounts.');
            $meData = json_decode($meResp, true);
            if (empty($meData['data'])) throw new ApiError(502, 'No Facebook pages found for this account.');
            $page = $meData['data'][0];
            return [
                'platform' => 'facebook',
                'accountId' => $page['id'],
                'accountName' => $page['name'],
                'pageId' => $page['id'],
                'accessToken' => $page['access_token'],
                'refreshToken' => null,
                'tokenExpiresAt' => null,
            ];

        case 'instagram':
            $appId = $settings['social_instagram_app_id'] ?? $settings['social_facebook_app_id'] ?? '';
            $appSecret = $settings['social_instagram_app_secret'] ?? $settings['social_facebook_app_secret'] ?? '';
            if (!$appId || !$appSecret) throw new ApiError(503, 'Instagram app credentials not configured.');
            $tokenResp = @file_get_contents('https://api.instagram.com/oauth/access_token', false, stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'header' => 'Content-Type: application/x-www-form-urlencoded',
                    'content' => http_build_query([
                        'client_id' => $appId,
                        'client_secret' => $appSecret,
                        'grant_type' => 'authorization_code',
                        'redirect_uri' => $callback,
                        'code' => $code,
                    ]),
                ],
            ]));
            if ($tokenResp === false) throw new ApiError(502, 'Instagram token exchange failed.');
            $tokenData = json_decode($tokenResp, true);
            if (empty($tokenData['access_token'])) throw new ApiError(502, 'Instagram did not return an access token.');
            $accessToken = $tokenData['access_token'];
            $igUserId = $tokenData['user_id'];
            // Get user info
            $meResp = @file_get_contents('https://graph.instagram.com/v19.0/' . $igUserId . '?fields=id,username,account_type&access_token=' . urlencode($accessToken));
            if ($meResp === false) throw new ApiError(502, 'Failed to fetch Instagram user info.');
            $meData = json_decode($meResp, true);
            return [
                'platform' => 'instagram',
                'accountId' => $meData['id'] ?? $igUserId,
                'accountName' => $meData['username'] ?? 'Instagram User',
                'pageId' => null,
                'accessToken' => $accessToken,
                'refreshToken' => null,
                'tokenExpiresAt' => null,
            ];

        case 'tiktok':
            $appId = $settings['social_tiktok_app_id'] ?? '';
            $appSecret = $settings['social_tiktok_app_secret'] ?? '';
            if (!$appId || !$appSecret) throw new ApiError(503, 'TikTok app credentials not configured.');
            $tokenResp = @file_get_contents('https://open.tiktokapis.com/v2/oauth/token/', false, stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'header' => 'Content-Type: application/x-www-form-urlencoded',
                    'content' => http_build_query([
                        'client_key' => $appId,
                        'client_secret' => $appSecret,
                        'code' => $code,
                        'grant_type' => 'authorization_code',
                        'redirect_uri' => $callback,
                    ]),
                ],
            ]));
            if ($tokenResp === false) throw new ApiError(502, 'TikTok token exchange failed.');
            $tokenData = json_decode($tokenResp, true);
            if (empty($tokenData['access_token'])) throw new ApiError(502, 'TikTok did not return an access token.');
            // Get user info
            $meResp = @file_get_contents('https://open.tiktokapis.com/v2/research/user/info/?fields=open_id,username,display_name', false, stream_context_create([
                'http' => [
                    'method' => 'POST',
                    'header' => 'Authorization: Bearer ' . $tokenData['access_token'] . '\r\nContent-Type: application/json',
                    'content' => json_encode(new stdClass()),
                ],
            ]));
            if ($meResp === false) throw new ApiError(502, 'Failed to fetch TikTok user info.');
            $meData = json_decode($meResp, true);
            $userData = $meData['data']['user'] ?? [];
            return [
                'platform' => 'tiktok',
                'accountId' => $userData['open_id'] ?? '',
                'accountName' => $userData['username'] ?? 'TikTok User',
                'pageId' => null,
                'accessToken' => $tokenData['access_token'],
                'refreshToken' => $tokenData['refresh_token'] ?? null,
                'tokenExpiresAt' => isset($tokenData['expires_in']) ? date('Y-m-d H:i:s', time() + (int) $tokenData['expires_in']) : null,
            ];

        default:
            throw new ApiError(400, 'OAuth not implemented for platform: ' . $platform);
    }
}

/**
 * Sync a connected social media account: fetch recent posts and import new ones.
 */
function syncSocialAccount(array $account): array {
    $platform = $account['platform'];
    $accessToken = $account['accessToken'] ?? '';
    $fetched = 0;
    $imported = 0;
    $updated = 0;

    switch ($platform) {
        case 'facebook':
        case 'instagram':
            // Use Graph API to fetch recent posts
            $pageId = $account['pageId'] ?? $account['accountId'];
            $fields = 'id,message,created_time,permalink_url,full_picture,media_type';
            $url = 'https://graph.facebook.com/v19.0/' . urlencode($pageId) . '/posts?' . http_build_query([
                'fields' => $fields,
                'access_token' => $accessToken,
                'limit' => 25,
            ]);
            $resp = @file_get_contents($url);
            if ($resp === false) throw new ApiError(502, 'Failed to fetch posts from ' . ucfirst($platform) . '.');
            $data = json_decode($resp, true);
            if (empty($data['data'])) return ['status' => 'success', 'fetched' => 0, 'imported' => 0, 'updated' => 0];
            $posts = $data['data'];
            $fetched = count($posts);
            foreach ($posts as $post) {
                $platformPostId = $post['id'] ?? '';
                if (!$platformPostId) continue;
                // Check if exists
                $exists = database()->prepare('SELECT id, websiteStatus FROM social_posts WHERE platform = ? AND platformPostId = ? LIMIT 1');
                $exists->execute([$platform, $platformPostId]);
                $row = $exists->fetch();
                $message = $post['message'] ?? '';
                $mediaUrl = $post['full_picture'] ?? null;
                $mediaType = ($post['media_type'] ?? '') === 'VIDEO' ? 'video' : (($post['media_type'] ?? '') === 'PHOTO' ? 'image' : (empty($message) ? 'text' : 'text'));
                $publishedAt = $post['created_time'] ?? date('Y-m-d H:i:s');
                $postUrl = $post['permalink_url'] ?? null;

                if ($row) {
                    database()->prepare(
                        'UPDATE social_posts SET message = ?, mediaUrl = ?, mediaType = ?, postUrl = ?, publishedAt = ?, updatedAt = NOW() WHERE id = ?'
                    )->execute([$message, $mediaUrl, $mediaType, $postUrl, $publishedAt, $row['id']]);
                    $updated++;
                } else {
                    database()->prepare(
                        'INSERT INTO social_posts (accountId, platform, platformPostId, authorName, message, mediaUrl, mediaType, thumbnailUrl, postUrl, publishedAt, websiteStatus)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'pending\')'
                    )->execute([
                        $account['id'], $platform, $platformPostId, $account['accountName'], $message, $mediaUrl, $mediaType, $mediaUrl, $postUrl, $publishedAt,
                    ]);
                    $imported++;
                }
            }
            break;

        case 'youtube':
            $channelId = trim((string) ($account['accountId'] ?? ''));
            if (!preg_match('/^UC[a-zA-Z0-9_-]{18,}$/', $channelId)) {
                throw new ApiError(400, 'YouTube sync requires a valid YouTube Channel ID starting with UC (e.g. UClCmCc9jSmFdkmw52hXUpSg).');
            }
            $apiKey = config()['social_youtube_api_key'] ?? '';
            $itemsToUpsert = [];

            if ($apiKey !== '') {
                $searchUrl = 'https://www.googleapis.com/youtube/v3/search?' . http_build_query([
                    'part' => 'snippet',
                    'channelId' => $channelId,
                    'order' => 'date',
                    'type' => 'video',
                    'maxResults' => 15,
                    'key' => $apiKey,
                ]);
                $resp = @file_get_contents($searchUrl);
                if ($resp !== false) {
                    $ytData = json_decode($resp, true);
                    foreach ($ytData['items'] ?? [] as $item) {
                        $vid = $item['id']['videoId'] ?? '';
                        if ($vid === '') continue;
                        $snippet = $item['snippet'] ?? [];
                        $itemsToUpsert[] = [
                            'videoId' => $vid,
                            'title' => $snippet['title'] ?? 'PTRP Video',
                            'description' => $snippet['description'] ?? '',
                            'publishedAt' => !empty($snippet['publishedAt']) ? date('Y-m-d H:i:s', strtotime($snippet['publishedAt'])) : date('Y-m-d H:i:s'),
                            'thumbnailUrl' => $snippet['thumbnails']['high']['url'] ?? ('https://i.ytimg.com/vi/' . $vid . '/hqdefault.jpg'),
                            'authorName' => $snippet['channelTitle'] ?? $account['accountName'],
                        ];
                    }
                }
            }

            if (empty($itemsToUpsert)) {
                // Official public YouTube Atom feed fallback
                $rssContext = stream_context_create([
                    'http' => [
                        'timeout' => 12,
                        'header' => "User-Agent: Mozilla/5.0 PTRP-Sync/1.0\r\n",
                    ],
                ]);
                $rssXml = @file_get_contents('https://www.youtube.com/feeds/videos.xml?channel_id=' . urlencode($channelId), false, $rssContext);
                if ($rssXml === false) {
                    throw new ApiError(502, 'Unable to reach YouTube public Atom feed or YouTube Data API for channel ' . $channelId . '.');
                }
                $xml = @simplexml_load_string($rssXml);
                if ($xml === false) {
                    throw new ApiError(502, 'YouTube returned malformed feed XML.');
                }
                $xml->registerXPathNamespace('atom', 'http://www.w3.org/2005/Atom');
                $xml->registerXPathNamespace('yt', 'http://www.youtube.com/xml/schemas/2015');
                $xml->registerXPathNamespace('media', 'http://search.yahoo.com/mrss/');
                foreach ($xml->xpath('//atom:entry') ?: [] as $entry) {
                    $ytNodes = $entry->xpath('yt:videoId');
                    $vid = $ytNodes && isset($ytNodes[0]) ? trim((string) $ytNodes[0]) : '';
                    if ($vid === '') continue;
                    $titleNodes = $entry->xpath('atom:title');
                    $pubNodes = $entry->xpath('atom:published');
                    $descNodes = $entry->xpath('media:group/media:description');
                    $thumbNodes = $entry->xpath('media:group/media:thumbnail');
                    $titleText = $titleNodes && isset($titleNodes[0]) ? (string) $titleNodes[0] : 'PTRP Video';
                    $pubText = $pubNodes && isset($pubNodes[0]) ? (string) $pubNodes[0] : '';
                    $descText = $descNodes && isset($descNodes[0]) ? (string) $descNodes[0] : '';
                    $thumbAttr = $thumbNodes && isset($thumbNodes[0]) ? (string) $thumbNodes[0]['url'] : ('https://i.ytimg.com/vi/' . $vid . '/hqdefault.jpg');
                    $itemsToUpsert[] = [
                        'videoId' => $vid,
                        'title' => $titleText,
                        'description' => $descText,
                        'publishedAt' => $pubText !== '' ? date('Y-m-d H:i:s', strtotime($pubText)) : date('Y-m-d H:i:s'),
                        'thumbnailUrl' => $thumbAttr,
                        'authorName' => $account['accountName'],
                    ];
                }
            }

            $fetched = count($itemsToUpsert);
            foreach ($itemsToUpsert as $item) {
                $vid = $item['videoId'];
                $watchUrl = 'https://www.youtube.com/watch?v=' . $vid;
                $embedUrl = 'https://www.youtube.com/embed/' . $vid . '?rel=0';
                $exists = database()->prepare('SELECT id FROM social_posts WHERE platform = ? AND platformPostId = ? LIMIT 1');
                $exists->execute(['youtube', $vid]);
                $row = $exists->fetch();
                if ($row) {
                    database()->prepare(
                        'UPDATE social_posts SET title = ?, message = ?, thumbnailUrl = ?, mediaUrl = ?, embedUrl = ?, postUrl = ?, publishedAt = ?, updatedAt = NOW() WHERE id = ?'
                    )->execute([
                        $item['title'],
                        $item['description'],
                        $item['thumbnailUrl'],
                        $item['thumbnailUrl'],
                        $embedUrl,
                        $watchUrl,
                        $item['publishedAt'],
                        $row['id'],
                    ]);
                    $updated++;
                } else {
                    database()->prepare(
                        'INSERT INTO social_posts (accountId, platform, platformPostId, authorName, title, message, mediaUrl, mediaType, thumbnailUrl, embedUrl, postUrl, category, attribution, publishedAt, websiteStatus, websiteSection)
                         VALUES (?, ?, ?, ?, ?, ?, ?, \'video\', ?, ?, ?, \'Events and Celebrations\', ?, ?, \'pending\', \'videos\')'
                    )->execute([
                        $account['id'],
                        'youtube',
                        $vid,
                        $item['authorName'],
                        $item['title'],
                        $item['description'],
                        $item['thumbnailUrl'],
                        $item['thumbnailUrl'],
                        $embedUrl,
                        $watchUrl,
                        'YouTube: ' . $item['authorName'],
                        $item['publishedAt'],
                    ]);
                    $imported++;
                }
            }
            break;

        case 'tiktok':
            // TikTok for Business API requires app approval for most endpoints.
            // Public video fetch is limited without approved app.
            throw new ApiError(503, 'TikTok automatic sync requires an approved TikTok for Business application. Use "Import from Approved URL" above to add verified TikTok links manually.');
            break;

        default:
            throw new ApiError(400, 'Unsupported platform for sync: ' . $platform);
    }

    return ['status' => 'success', 'fetched' => $fetched, 'imported' => $imported, 'updated' => $updated];
}

function extractYouTubeVideoIdFromUrl(string $url): ?string {
    if (preg_match('~(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([a-zA-Z0-9_-]{11})~i', $url, $m)) {
        return $m[1];
    }
    return null;
}

function detectSocialPlatformFromUrl(string $url): string {
    $host = strtolower((string) parse_url($url, PHP_URL_HOST));
    if (str_contains($host, 'youtube.com') || str_contains($host, 'youtu.be')) return 'youtube';
    if (str_contains($host, 'facebook.com') || str_contains($host, 'fb.watch') || str_contains($host, 'fb.com')) return 'facebook';
    if (str_contains($host, 'instagram.com')) return 'instagram';
    if (str_contains($host, 'tiktok.com')) return 'tiktok';
    if (str_contains($host, 'x.com') || str_contains($host, 'twitter.com')) return 'x';
    return 'website';
}

function isSafeExternalPublicUrl(string $url): bool {
    $parts = parse_url($url);
    if (!is_array($parts) || strtolower((string) ($parts['scheme'] ?? '')) !== 'https' || empty($parts['host'])) {
        return false;
    }
    $host = strtolower((string) $parts['host']);
    if ($host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
        return false;
    }
    $ips = @gethostbynamel($host);
    if (!$ips) {
        return filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }
    foreach ($ips as $ip) {
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return false;
        }
    }
    return true;
}

function inspectPublicSocialOrWebUrl(string $url): array {
    if (!isSafeExternalPublicUrl($url)) {
        throw new ApiError(400, 'URL must use HTTPS and point to a public external domain.');
    }

    $platform = detectSocialPlatformFromUrl($url);
    $ytId = extractYouTubeVideoIdFromUrl($url);
    $platformPostId = $ytId ?: substr(sha1(strtolower(trim($url))), 0, 32);

    $dupStmt = database()->prepare('SELECT id, title, websiteStatus FROM social_posts WHERE (platform = ? AND platformPostId = ?) OR postUrl = ? LIMIT 1');
    $dupStmt->execute([$platform, $platformPostId, $url]);
    $duplicate = $dupStmt->fetch();

    $result = [
        'postUrl' => $url,
        'platform' => $platform,
        'platformPostId' => $platformPostId,
        'title' => '',
        'message' => '',
        'authorName' => '',
        'attribution' => '',
        'mediaUrl' => '',
        'thumbnailUrl' => '',
        'embedUrl' => '',
        'mediaType' => $platform === 'youtube' ? 'video' : 'image',
        'publishedAt' => '',
        'websiteSection' => $platform === 'youtube' ? 'videos' : ($platform === 'website' ? 'news' : 'homepage'),
        'accessible' => false,
        'notice' => null,
        'duplicateExists' => (bool) $duplicate,
        'duplicateId' => $duplicate['id'] ?? null,
    ];

    $ctx = stream_context_create([
        'http' => [
            'timeout' => 8,
            'max_redirects' => 3,
            'header' => "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0\r\nAccept: text/html,application/json\r\n",
        ],
    ]);

    if ($ytId) {
        $oembedRaw = @file_get_contents('https://www.youtube.com/oembed?url=' . urlencode('https://www.youtube.com/watch?v=' . $ytId) . '&format=json', false, $ctx);
        $result['embedUrl'] = 'https://www.youtube.com/embed/' . $ytId . '?rel=0';
        $result['thumbnailUrl'] = 'https://i.ytimg.com/vi/' . $ytId . '/hqdefault.jpg';
        $result['mediaUrl'] = $result['thumbnailUrl'];
        $result['mediaType'] = 'video';
        if ($oembedRaw !== false) {
            $oembed = json_decode($oembedRaw, true);
            $result['accessible'] = true;
            $result['title'] = (string) ($oembed['title'] ?? '');
            $result['authorName'] = trim((string) ($oembed['author_name'] ?? 'YouTube'));
            $result['attribution'] = 'YouTube · ' . ($result['authorName'] ?: 'PTR Alumni Network');
            if (!empty($oembed['thumbnail_url'])) {
                $result['thumbnailUrl'] = $oembed['thumbnail_url'];
                $result['mediaUrl'] = $oembed['thumbnail_url'];
            }
        } else {
            $result['notice'] = 'YouTube oEmbed could not be reached automatically; fill in the title and date manually before importing.';
        }
        return $result;
    }

    if (in_array($platform, ['facebook', 'instagram', 'tiktok', 'x'], true)) {
        $result['notice'] = ucfirst($platform) . ' restricts unauthenticated scraping. Please enter the verified title, caption, date, and approved image reference below.';
        $result['attribution'] = ucfirst($platform) . ' · PTR Alumni Network';
        return $result;
    }

    $html = @file_get_contents($url, false, $ctx);
    if ($html === false) {
        $result['notice'] = 'The destination page blocked automated inspection or timed out. Fill in the verified details manually.';
        return $result;
    }

    $result['accessible'] = true;
    $readMeta = static function (string $name) use ($html): string {
        if (preg_match('/<meta[^>]+(?:property|name)=["\']' . preg_quote($name, '/') . '["\'][^>]+content=["\']([^"\']*)["\']/i', $html, $m)) {
            return html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }
        return '';
    };
    $title = $readMeta('og:title');
    if ($title === '' && preg_match('/<title[^>]*>(.*?)<\/title>/is', $html, $tm)) {
        $title = html_entity_decode(trim(preg_replace('/\s+/', ' ', $tm[1])), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
    $result['title'] = $title;
    $result['message'] = $readMeta('og:description') ?: $readMeta('description');
    $ogImg = $readMeta('og:image');
    if ($ogImg !== '') {
        $result['thumbnailUrl'] = $ogImg;
        $result['mediaUrl'] = $ogImg;
    }
    $pub = $readMeta('article:published_time');
    if ($pub !== '' && ($ts = strtotime($pub)) !== false) {
        $result['publishedAt'] = date('Y-m-d', $ts);
    }
    $host = (string) parse_url($url, PHP_URL_HOST);
    $result['authorName'] = $readMeta('og:site_name') ?: $host;
    $result['attribution'] = 'Source: ' . $result['authorName'];
    return $result;
}
