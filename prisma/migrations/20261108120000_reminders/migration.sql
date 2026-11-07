-- AlterTable
ALTER TABLE `Event` ADD COLUMN `dailySummary` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `reminderDays` JSON NULL;

-- CreateIndex
CREATE INDEX `Message_eventId_kind_idx` ON `Message`(`eventId`, `kind`);

