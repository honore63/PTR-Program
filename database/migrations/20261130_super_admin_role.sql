USE `ptrp`;

ALTER TABLE `users`
  MODIFY COLUMN `role` enum('user','editor','admin','super_admin') NOT NULL DEFAULT 'user';
