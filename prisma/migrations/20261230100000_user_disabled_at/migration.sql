-- Set by a platform admin to stop an account signing in; null = active.
ALTER TABLE `User` ADD COLUMN `disabledAt` DATETIME(3) NULL;
