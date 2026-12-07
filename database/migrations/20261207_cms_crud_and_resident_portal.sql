-- Migration: Complete Administrator CMS CRUD + Resident Registration, Approval, Residents Portal & Best Practices Library
-- Safe for existing PTRP MySQL databases (uses CREATE TABLE IF NOT EXISTS).
-- Column alterations are also applied idempotently by ensureCmsAndResidentSchema() in api/index.php.

CREATE TABLE IF NOT EXISTS `partners` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resources` (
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
  KEY `resources_status_cat_idx` (`status`, `category`),
  CONSTRAINT `resources_uploadedBy_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `impactRecords` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `galleryAlbums` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resident_application_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `residentTeacherId` int NOT NULL,
  `actorUserId` int DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `fromStatus` varchar(40) DEFAULT NULL,
  `toStatus` varchar(40) DEFAULT NULL,
  `note` text DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `resident_app_hist_teacher_idx` (`residentTeacherId`),
  CONSTRAINT `resident_app_hist_teacher_fk` FOREIGN KEY (`residentTeacherId`) REFERENCES `resident_teachers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `resident_app_hist_actor_fk` FOREIGN KEY (`actorUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `best_practice_attachments` (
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
  KEY `bp_attachments_practice_idx` (`practiceId`),
  CONSTRAINT `bp_attachments_practice_fk` FOREIGN KEY (`practiceId`) REFERENCES `resident_best_practices` (`id`) ON DELETE CASCADE,
  CONSTRAINT `bp_attachments_uploadedBy_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `best_practice_comments` (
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
  KEY `bp_comments_practice_status_idx` (`practiceId`, `status`),
  CONSTRAINT `bp_comments_practice_fk` FOREIGN KEY (`practiceId`) REFERENCES `resident_best_practices` (`id`) ON DELETE CASCADE,
  CONSTRAINT `bp_comments_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
