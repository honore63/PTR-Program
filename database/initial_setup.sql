-- Essential site configuration only. No user, resident, school, or historical
-- content records are created here.
USE `ptrp`;

INSERT IGNORE INTO `websiteSettings` (`settingKey`, `settingValue`) VALUES
  ('siteName', 'PTR Alumni Network'),
  ('tagline', 'Inspire, Educate and Empower.'),
  ('contactEmail', 'info@ptr.rw'),
  ('primaryColor', '#0b2347'),
  ('accentColor', '#0098d9');

INSERT IGNORE INTO `navigationItems` (`label`, `href`, `sortOrder`, `isVisible`, `status`) VALUES
  ('Home', '/', 1, 1, 'published'),
  ('About', '/about', 2, 1, 'published'),
  ('Model Schools', '/network', 3, 1, 'published'),
  ('Impact', '/impact', 4, 1, 'published'),
  ('News & Activities', '/news', 5, 1, 'published'),
  ('Gallery', '/gallery', 6, 1, 'published'),
  ('Alumni', '/alumni', 7, 1, 'published'),
  ('Resident Teachers', '/residents', 8, 1, 'published'),
  ('Program Team', '/team', 9, 1, 'published'),
  ('Resources', '/resources', 10, 1, 'published'),
  ('Partners', '/partners', 11, 1, 'published'),
  ('Join & Contact', '/contact', 12, 1, 'published');
