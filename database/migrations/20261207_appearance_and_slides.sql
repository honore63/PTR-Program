-- Page Slideshow Images & Visual Appearance Settings Migration
-- Additive, non-destructive schema for PTR Alumni Network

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
