-- AlterTable
ALTER TABLE `Event` ADD COLUMN `honorees` JSON NULL,
    ADD COLUMN `passwordHash` VARCHAR(255) NULL,
    ADD COLUMN `rsvpDeadline` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `Function` ADD COLUMN `notes` TEXT NULL;
