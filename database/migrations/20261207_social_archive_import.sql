-- Migration: Expand social_accounts & social_posts for multi-platform archive, manual URL import, categorization, approval metadata, and sync scheduling

ALTER TABLE `social_accounts`
  MODIFY COLUMN `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL;

ALTER TABLE `social_accounts`
  ADD COLUMN `syncSchedule` enum('manual','hourly','daily','weekly') NOT NULL DEFAULT 'daily' AFTER `status`;

ALTER TABLE `social_posts`
  MODIFY COLUMN `accountId` int DEFAULT NULL,
  MODIFY COLUMN `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL,
  MODIFY COLUMN `websiteSection` enum('gallery','news','videos','homepage','impact','schools') DEFAULT NULL;

ALTER TABLE `social_posts`
  ADD COLUMN `title` varchar(300) DEFAULT NULL AFTER `authorName`,
  ADD COLUMN `category` varchar(120) DEFAULT NULL AFTER `postUrl`,
  ADD COLUMN `tags` varchar(500) DEFAULT NULL AFTER `category`,
  ADD COLUMN `attribution` varchar(255) DEFAULT NULL AFTER `tags`,
  ADD COLUMN `schoolName` varchar(255) DEFAULT NULL AFTER `attribution`,
  ADD COLUMN `embedUrl` varchar(700) DEFAULT NULL AFTER `thumbnailUrl`,
  ADD COLUMN `displayOrder` int NOT NULL DEFAULT 0 AFTER `websiteSection`,
  ADD COLUMN `isFeatured` tinyint(1) NOT NULL DEFAULT 0 AFTER `displayOrder`,
  ADD COLUMN `approvedBy` int DEFAULT NULL AFTER `isFeatured`,
  ADD COLUMN `approvedAt` datetime DEFAULT NULL AFTER `approvedBy`,
  ADD COLUMN `updatedBy` int DEFAULT NULL AFTER `approvedAt`;

ALTER TABLE `social_posts`
  ADD KEY `social_posts_section_order_idx` (`websiteSection`, `isFeatured`, `displayOrder`);

ALTER TABLE `social_sync_logs`
  MODIFY COLUMN `platform` enum('facebook','instagram','youtube','tiktok','x','website') NOT NULL;
