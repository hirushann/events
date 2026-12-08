-- AlterTable
ALTER TABLE `Event` ADD COLUMN `cardDesignId` VARCHAR(30) NULL;

-- AlterTable
ALTER TABLE `Design` ADD COLUMN `revision` INTEGER NOT NULL DEFAULT 0;
