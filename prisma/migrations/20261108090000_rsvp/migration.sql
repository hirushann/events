-- AlterTable
ALTER TABLE `Event` ADD COLUMN `openRsvp` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Guest` ADD COLUMN `addedByGuest` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `answers` JSON NULL;

-- AlterTable
ALTER TABLE `Household` ADD COLUMN `selfAdded` BOOLEAN NOT NULL DEFAULT false;

