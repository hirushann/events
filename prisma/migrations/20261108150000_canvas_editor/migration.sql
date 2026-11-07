-- AlterTable
ALTER TABLE `Design` ADD COLUMN `format` VARCHAR(24) NOT NULL DEFAULT 'card',
    ADD COLUMN `name` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `Event` ADD COLUMN `brandKit` JSON NULL;

-- CreateTable
CREATE TABLE `DesignVersion` (
    `id` VARCHAR(191) NOT NULL,
    `designId` VARCHAR(191) NOT NULL,
    `design` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `DesignVersion_designId_createdAt_idx`(`designId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Design_eventId_format_idx` ON `Design`(`eventId`, `format`);

-- AddForeignKey
ALTER TABLE `DesignVersion` ADD CONSTRAINT `DesignVersion_designId_fkey` FOREIGN KEY (`designId`) REFERENCES `Design`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Data: wrap single-page (v1) designs into the multi-page document (v2). Templates stay single pages.
UPDATE `Design` SET `design` = JSON_OBJECT('version', 2, 'pages', JSON_ARRAY(`design`))
WHERE JSON_EXTRACT(`design`, '$.version') = 1;
