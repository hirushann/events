-- AlterTable
ALTER TABLE `Event` ADD COLUMN `messageCredits` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `messagingSchedule` JSON NULL;

-- AlterTable
ALTER TABLE `Household` ADD COLUMN `optedOutAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `Message` ADD COLUMN `cost` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `Payment` ADD COLUMN `credits` INTEGER NULL,
    MODIFY `plan` ENUM('FREE', 'PREMIUM') NULL;

-- CreateTable
CREATE TABLE `ChannelAccount` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `scope` VARCHAR(40) NOT NULL DEFAULT 'platform',
    `config` JSON NOT NULL,
    `secrets` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ChannelAccount_kind_scope_key`(`kind`, `scope`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

