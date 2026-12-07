-- Complete PTRP MySQL schema. This file contains DDL only; no user or historical content data.
CREATE DATABASE IF NOT EXISTS `ptrp` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `ptrp`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(320) DEFAULT NULL,
  `passwordHash` varchar(255) DEFAULT NULL,
  `name` text DEFAULT NULL,
  `username` varchar(100) DEFAULT NULL,
  `role` enum('user','editor','admin','super_admin') NOT NULL DEFAULT 'user',
  `account_status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `account_type` enum('public','resident_teacher','admin') NOT NULL DEFAULT 'public',
  `resetToken` varchar(128) DEFAULT NULL,
  `resetTokenExpires` datetime DEFAULT NULL,
  `openId` varchar(64) DEFAULT NULL,
  `loginMethod` varchar(64) DEFAULT 'local',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lastSignedIn` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`),
  UNIQUE KEY `users_openId_unique` (`openId`),
  UNIQUE KEY `users_username_unique` (`username`),
  KEY `users_account_filters_idx` (`role`,`account_status`,`account_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `siteContent` (
  `id` int NOT NULL AUTO_INCREMENT,
  `slug` varchar(120) NOT NULL,
  `title` varchar(255) NOT NULL,
  `summary` text DEFAULT NULL,
  `body` mediumtext NOT NULL,
  `status` enum('draft','published') NOT NULL DEFAULT 'draft',
  `updatedBy` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `siteContent_slug_unique` (`slug`),
  KEY `siteContent_updatedBy_idx` (`updatedBy`),
  CONSTRAINT `siteContent_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `websiteSettings` (
  `settingKey` varchar(100) NOT NULL,
  `settingValue` longtext NOT NULL,
  `updatedBy` int DEFAULT NULL,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`settingKey`),
  KEY `websiteSettings_updatedBy_idx` (`updatedBy`),
  CONSTRAINT `websiteSettings_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `navigationItems` (
  `id` int NOT NULL AUTO_INCREMENT,
  `label` varchar(120) NOT NULL,
  `href` varchar(500) NOT NULL,
  `parentId` int DEFAULT NULL,
  `sortOrder` int NOT NULL DEFAULT 0,
  `isVisible` tinyint(1) NOT NULL DEFAULT 1,
  `status` enum('draft','published') NOT NULL DEFAULT 'published',
  `updatedBy` int DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `navigationItems_parentId_idx` (`parentId`),
  KEY `navigationItems_published_idx` (`status`,`isVisible`,`sortOrder`),
  UNIQUE KEY `navigationItems_href_unique` (`href`),
  CONSTRAINT `navigationItems_parentId_fk` FOREIGN KEY (`parentId`) REFERENCES `navigationItems` (`id`) ON DELETE CASCADE,
  CONSTRAINT `navigationItems_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pageBanners` (
  `slug` varchar(80) NOT NULL,
  `eyebrow` varchar(120) NOT NULL DEFAULT '',
  `title` varchar(255) NOT NULL DEFAULT '',
  `description` text NOT NULL,
  `imageUrl` varchar(700) NOT NULL DEFAULT '',
  `imageAlt` varchar(255) NOT NULL DEFAULT '',
  `imagePosition` varchar(24) NOT NULL DEFAULT 'center',
  `isVisible` tinyint(1) NOT NULL DEFAULT 1,
  `updatedBy` int DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`slug`),
  KEY `pageBanners_updatedBy_idx` (`updatedBy`),
  CONSTRAINT `pageBanners_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mediaAssets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `filename` varchar(255) NOT NULL,
  `storageKey` varchar(500) NOT NULL,
  `url` varchar(700) NOT NULL,
  `mimeType` varchar(120) NOT NULL,
  `size` int NOT NULL,
  `altText` varchar(255) DEFAULT NULL,
  `status` enum('pending','approved','archived') NOT NULL DEFAULT 'approved',
  `uploadedBy` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `mediaAssets_storageKey_unique` (`storageKey`),
  KEY `mediaAssets_uploadedBy_idx` (`uploadedBy`),
  CONSTRAINT `mediaAssets_uploadedBy_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `schools` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `district` varchar(120) NOT NULL,
  `sector` varchar(120) DEFAULT NULL,
  `ttc` varchar(120) DEFAULT NULL,
  `contactInfo` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `imageUrl` varchar(700) DEFAULT NULL,
  `galleryImagesJson` text DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'published',
  `archivedAt` timestamp NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `schools_name_unique` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `teachers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fullName` varchar(255) NOT NULL,
  `email` varchar(320) DEFAULT NULL,
  `phone` varchar(64) DEFAULT NULL,
  `schoolId` int DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `photoUrl` varchar(700) DEFAULT NULL,
  `status` enum('pending','approved','inactive') NOT NULL DEFAULT 'pending',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `teachers_schoolId_idx` (`schoolId`),
  CONSTRAINT `teachers_schoolId_fk` FOREIGN KEY (`schoolId`) REFERENCES `schools` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `alumni` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fullName` varchar(255) NOT NULL,
  `email` varchar(320) DEFAULT NULL,
  `phone` varchar(64) DEFAULT NULL,
  `graduationYear` int DEFAULT NULL,
  `cohort` varchar(80) DEFAULT NULL,
  `position` varchar(255) DEFAULT NULL,
  `schoolId` int DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `photoUrl` varchar(700) DEFAULT NULL,
  `status` enum('pending','approved','rejected','archived') NOT NULL DEFAULT 'pending',
  `archivedAt` timestamp NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `alumni_schoolId_idx` (`schoolId`),
  CONSTRAINT `alumni_schoolId_fk` FOREIGN KEY (`schoolId`) REFERENCES `schools` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `newsArticles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `slug` varchar(120) NOT NULL,
  `title` varchar(255) NOT NULL,
  `category` varchar(80) NOT NULL DEFAULT 'Announcements',
  `excerpt` text DEFAULT NULL,
  `body` mediumtext NOT NULL,
  `imageUrl` varchar(700) DEFAULT NULL,
  `sourceName` varchar(160) DEFAULT NULL,
  `sourceUrl` varchar(700) DEFAULT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `publishedAt` timestamp NULL DEFAULT NULL,
  `archivedAt` timestamp NULL DEFAULT NULL,
  `createdBy` int DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `newsArticles_slug_unique` (`slug`),
  KEY `newsArticles_createdBy_idx` (`createdBy`),
  CONSTRAINT `newsArticles_createdBy_fk` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `galleryItems` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `caption` text DEFAULT NULL,
  `url` varchar(700) NOT NULL,
  `mediaType` enum('image','video') NOT NULL DEFAULT 'image',
  `category` varchar(80) DEFAULT NULL,
  `albumSlug` varchar(120) DEFAULT NULL,
  `displayOrder` int NOT NULL DEFAULT 0,
  `status` enum('pending','approved','archived') NOT NULL DEFAULT 'approved',
  `archivedAt` timestamp NULL DEFAULT NULL,
  `createdBy` int DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `galleryItems_createdBy_idx` (`createdBy`),
  KEY `galleryItems_album_idx` (`albumSlug`, `displayOrder`),
  CONSTRAINT `galleryItems_createdBy_fk` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bestPractices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `category` varchar(80) NOT NULL DEFAULT 'Teaching practice',
  `summary` text DEFAULT NULL,
  `body` text NOT NULL,
  `documentUrl` varchar(700) DEFAULT NULL,
  `imageUrl` varchar(700) DEFAULT NULL,
  `status` enum('draft','published') NOT NULL DEFAULT 'draft',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `coordinators` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fullName` varchar(255) NOT NULL,
  `organization` varchar(255) NOT NULL,
  `email` varchar(320) DEFAULT NULL,
  `phone` varchar(64) DEFAULT NULL,
  `photoUrl` varchar(700) DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `responsibilities` text DEFAULT NULL,
  `displayOrder` int NOT NULL DEFAULT 0,
  `isVisible` tinyint(1) NOT NULL DEFAULT 1,
  `status` enum('draft','published') NOT NULL DEFAULT 'published',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `coordinators_organization_idx` (`organization`),
  KEY `coordinators_status_idx` (`status`),
  KEY `coordinators_displayOrder_idx` (`displayOrder`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mentors` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fullName` varchar(255) NOT NULL,
  `organization` varchar(255) NOT NULL,
  `email` varchar(320) DEFAULT NULL,
  `phone` varchar(64) DEFAULT NULL,
  `photoUrl` varchar(700) DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `responsibilities` text DEFAULT NULL,
  `displayOrder` int NOT NULL DEFAULT 0,
  `isVisible` tinyint(1) NOT NULL DEFAULT 1,
  `status` enum('draft','published') NOT NULL DEFAULT 'draft',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `mentors_organization_idx` (`organization`),
  KEY `mentors_status_idx` (`status`),
  KEY `mentors_displayOrder_idx` (`displayOrder`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resident_teachers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userId` int DEFAULT NULL,
  `fullName` varchar(255) NOT NULL,
  `email` varchar(320) NOT NULL,
  `phone` varchar(64) DEFAULT NULL,
  `gender` enum('male','female','other','prefer_not_to_say') DEFAULT NULL,
  `dateOfBirth` date DEFAULT NULL,
  `district` varchar(120) DEFAULT NULL,
  `sector` varchar(120) DEFAULT NULL,
  `modelSchool` varchar(255) DEFAULT NULL,
  `hostTtc` varchar(160) DEFAULT NULL,
  `cohort` varchar(80) DEFAULT NULL,
  `participationYear` varchar(40) DEFAULT NULL,
  `teachingExperience` varchar(120) DEFAULT NULL,
  `qualifications` text DEFAULT NULL,
  `position` varchar(255) DEFAULT NULL,
  `bestPractice` varchar(255) DEFAULT NULL,
  `bestPracticeDescription` text DEFAULT NULL,
  `subjects` text DEFAULT NULL,
  `skills` text DEFAULT NULL,
  `contributions` text DEFAULT NULL,
  `bio` text DEFAULT NULL,
  `photoUrl` varchar(700) DEFAULT NULL,
  `supportingDocsJson` longtext DEFAULT NULL,
  `pendingProfileChangesJson` longtext DEFAULT NULL,
  `rejectionReason` text DEFAULT NULL,
  `infoRequestNote` text DEFAULT NULL,
  `publicConsent` tinyint(1) NOT NULL DEFAULT 1,
  `publicFieldsJson` text DEFAULT NULL,
  `status` enum('draft','pending','under_review','approved','published','rejected','suspended','unpublished') NOT NULL DEFAULT 'pending',
  `isFeatured` tinyint(1) NOT NULL DEFAULT 0,
  `isAlumni` tinyint(1) NOT NULL DEFAULT 0,
  `displayOrder` int NOT NULL DEFAULT 0,
  `submittedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewedAt` timestamp NULL DEFAULT NULL,
  `reviewedBy` int DEFAULT NULL,
  `publishedAt` timestamp NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `resident_teachers_email_unique` (`email`),
  KEY `resident_teachers_userId_idx` (`userId`),
  KEY `resident_teachers_status_idx` (`status`),
  KEY `resident_teachers_modelSchool_idx` (`modelSchool`),
  KEY `resident_teachers_bestPractice_idx` (`bestPractice`),
  KEY `resident_teachers_isFeatured_idx` (`isFeatured`),
  KEY `resident_teachers_displayOrder_idx` (`displayOrder`),
  CONSTRAINT `resident_teachers_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `resident_teachers_reviewedBy_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resident_best_practices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `teacherId` int NOT NULL,
  `userId` int DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `category` varchar(120) NOT NULL,
  `modelSchool` varchar(255) DEFAULT NULL,
  `subject` varchar(160) DEFAULT NULL,
  `educationLevel` varchar(120) DEFAULT NULL,
  `cohort` varchar(80) DEFAULT NULL,
  `description` text NOT NULL,
  `teachingChallenge` text DEFAULT NULL,
  `strategy` varchar(255) DEFAULT NULL,
  `implementationSteps` longtext DEFAULT NULL,
  `learningOutcomes` text DEFAULT NULL,
  `lessonsLearned` text DEFAULT NULL,
  `recommendations` text DEFAULT NULL,
  `mediaUrl` varchar(700) DEFAULT NULL,
  `mediaType` enum('image','video','document') DEFAULT NULL,
  `status` enum('draft','pending_review','changes_requested','approved','published','rejected','archived') NOT NULL DEFAULT 'published',
  `reviewFeedback` text DEFAULT NULL,
  `reviewedBy` int DEFAULT NULL,
  `reviewedAt` timestamp NULL DEFAULT NULL,
  `isFeatured` tinyint(1) NOT NULL DEFAULT 0,
  `displayOrder` int NOT NULL DEFAULT 0,
  `publishedAt` timestamp NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `resident_best_practices_teacherId_idx` (`teacherId`),
  KEY `resident_best_practices_category_idx` (`category`),
  KEY `resident_best_practices_status_idx` (`status`),
  CONSTRAINT `resident_best_practices_teacherId_fk` FOREIGN KEY (`teacherId`) REFERENCES `resident_teachers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `resident_best_practices_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `adminId` int NOT NULL,
  `action` varchar(120) NOT NULL,
  `entityType` varchar(80) NOT NULL,
  `entityId` int DEFAULT NULL,
  `details` text DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `admin_activity_logs_adminId_idx` (`adminId`),
  KEY `admin_activity_logs_createdAt_idx` (`createdAt`),
  CONSTRAINT `admin_activity_logs_adminId_fk` FOREIGN KEY (`adminId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userId` int NOT NULL,
  `type` varchar(60) NOT NULL,
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `link` varchar(255) DEFAULT NULL,
  `readAt` timestamp NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `notifications_userId_idx` (`userId`),
  KEY `notifications_readAt_idx` (`readAt`),
  CONSTRAINT `notifications_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `page_views` (
  `id` int NOT NULL AUTO_INCREMENT,
  `path` varchar(255) NOT NULL,
  `referrer` varchar(500) DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `page_views_createdAt_idx` (`createdAt`),
  KEY `page_views_path_idx` (`path`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `social_accounts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL,
  `accountId` varchar(255) NOT NULL,
  `accountName` varchar(255) NOT NULL,
  `pageId` varchar(255) DEFAULT NULL,
  `accessToken` text DEFAULT NULL,
  `refreshToken` text DEFAULT NULL,
  `tokenExpiresAt` datetime DEFAULT NULL,
  `scopes` text DEFAULT NULL,
  `status` enum('connected','error','disconnected') NOT NULL DEFAULT 'connected',
  `syncSchedule` enum('manual','hourly','daily','weekly') NOT NULL DEFAULT 'daily',
  `lastSyncAt` timestamp NULL DEFAULT NULL,
  `syncError` text DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `social_accounts_platform_account_unique` (`platform`, `accountId`),
  KEY `social_accounts_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `social_posts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `accountId` int DEFAULT NULL,
  `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL,
  `platformPostId` varchar(255) NOT NULL,
  `authorName` varchar(255) DEFAULT NULL,
  `title` varchar(300) DEFAULT NULL,
  `message` text DEFAULT NULL,
  `mediaUrl` varchar(700) DEFAULT NULL,
  `mediaType` enum('image','video','carousel','text') DEFAULT NULL,
  `thumbnailUrl` varchar(700) DEFAULT NULL,
  `embedUrl` varchar(700) DEFAULT NULL,
  `postUrl` varchar(700) DEFAULT NULL,
  `category` varchar(120) DEFAULT NULL,
  `tags` varchar(500) DEFAULT NULL,
  `attribution` varchar(255) DEFAULT NULL,
  `schoolName` varchar(255) DEFAULT NULL,
  `publishedAt` datetime DEFAULT NULL,
  `websiteStatus` enum('pending','approved','rejected','published','archived') NOT NULL DEFAULT 'pending',
  `websiteSection` enum('gallery','news','videos','homepage','impact','schools') DEFAULT NULL,
  `displayOrder` int NOT NULL DEFAULT 0,
  `isFeatured` tinyint(1) NOT NULL DEFAULT 0,
  `approvedBy` int DEFAULT NULL,
  `approvedAt` datetime DEFAULT NULL,
  `updatedBy` int DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `social_posts_platform_post_unique` (`platform`, `platformPostId`),
  KEY `social_posts_account_idx` (`accountId`),
  KEY `social_posts_websiteStatus_idx` (`websiteStatus`),
  KEY `social_posts_section_order_idx` (`websiteSection`, `isFeatured`, `displayOrder`),
  KEY `social_posts_publishedAt_idx` (`publishedAt`),
  CONSTRAINT `social_posts_account_fk` FOREIGN KEY (`accountId`) REFERENCES `social_accounts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `social_sync_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `accountId` int NOT NULL,
  `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL,
  `status` enum('success','partial','failed') NOT NULL,
  `recordsFetched` int NOT NULL DEFAULT 0,
  `recordsImported` int NOT NULL DEFAULT 0,
  `recordsUpdated` int NOT NULL DEFAULT 0,
  `errorMessage` text DEFAULT NULL,
  `startedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completedAt` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `social_sync_logs_account_idx` (`accountId`),
  KEY `social_sync_logs_startedAt_idx` (`startedAt`),
  CONSTRAINT `social_sync_logs_account_fk` FOREIGN KEY (`accountId`) REFERENCES `social_accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contactMessages` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `submissionKey` char(36) NOT NULL,
  `senderName` varchar(255) NOT NULL,
  `senderEmail` varchar(320) NOT NULL,
  `subject` varchar(200) NOT NULL,
  `message` text NOT NULL,
  `ipHash` char(64) NOT NULL,
  `deliveryStatus` enum('pending','sending','sent','failed') NOT NULL DEFAULT 'pending',
  `deliveryError` varchar(500) DEFAULT NULL,
  `deliveryAttempts` smallint unsigned NOT NULL DEFAULT 0,
  `lastAttemptAt` datetime DEFAULT NULL,
  `deliveredAt` datetime DEFAULT NULL,
  `readAt` datetime DEFAULT NULL,
  `workflowStatus` enum('new','read','responded','archived') NOT NULL DEFAULT 'new',
  `responseNote` text DEFAULT NULL,
  `respondedAt` datetime DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `contactMessages_submissionKey_unique` (`submissionKey`),
  KEY `contactMessages_deliveryStatus_idx` (`deliveryStatus`),
  KEY `contactMessages_readAt_createdAt_idx` (`readAt`,`createdAt`),
  KEY `contactMessages_ipHash_createdAt_idx` (`ipHash`,`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `formSubmissions` (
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
  KEY `formSubmissions_createdAt_idx` (`createdAt`),
  CONSTRAINT `formSubmissions_userId_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `formSubmissions_reviewedBy_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `formAttachments` (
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
  KEY `formAttachments_createdAt_idx` (`createdAt`),
  CONSTRAINT `formAttachments_submissionId_fk` FOREIGN KEY (`submissionId`) REFERENCES `formSubmissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `formAttachments_uploadedBy_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pageSlides` (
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
  KEY `pageSlides_slug_order_idx` (`pageSlug`, `isEnabled`, `sortOrder`),
  CONSTRAINT `pageSlides_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pageAppearance` (
  `slug` varchar(80) NOT NULL,
  `transitionEffect` enum('crossfade','zoom','slide') NOT NULL DEFAULT 'crossfade',
  `intervalMs` int NOT NULL DEFAULT 6500,
  `overlayOpacity` decimal(3,2) NOT NULL DEFAULT 0.72,
  `glassBlurPx` int NOT NULL DEFAULT 18,
  `themePreset` enum('navy-institutional','slate-editorial','teal-modern','warm-academic') NOT NULL DEFAULT 'navy-institutional',
  `updatedBy` int DEFAULT NULL,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`slug`),
  CONSTRAINT `pageAppearance_updatedBy_fk` FOREIGN KEY (`updatedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
