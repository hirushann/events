-- Invitation tracking per household: when the host sent its personal link, and when that link was first opened.
-- (Replied comes from its RSVPs.)
ALTER TABLE `Household` ADD COLUMN `sentAt` DATETIME(3) NULL, ADD COLUMN `openedAt` DATETIME(3) NULL;
