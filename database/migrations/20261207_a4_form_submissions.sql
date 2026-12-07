-- Interactive A4 Paper Forms & Document Submissions Schema
-- Additive, non-destructive migration for PTR Alumni Network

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
