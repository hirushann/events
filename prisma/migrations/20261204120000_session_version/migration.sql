-- Sessions issued before a password change/reset stop working (User.sessionVersion).
ALTER TABLE `User` ADD COLUMN `sessionVersion` INTEGER NOT NULL DEFAULT 0;
