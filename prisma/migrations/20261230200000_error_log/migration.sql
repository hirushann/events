-- CreateTable
CREATE TABLE `ErrorLog` (
    `id` VARCHAR(191) NOT NULL,
    `fingerprint` VARCHAR(64) NOT NULL,
    `source` ENUM('PAGE', 'ACTION', 'ROUTE', 'PROXY', 'TASK') NOT NULL,
    `message` VARCHAR(500) NOT NULL,
    `stack` TEXT NULL,
    `place` VARCHAR(191) NULL,
    `path` VARCHAR(255) NULL,
    `method` VARCHAR(10) NULL,
    `digest` VARCHAR(64) NULL,
    `count` INTEGER NOT NULL DEFAULT 1,
    `firstSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ErrorLog_fingerprint_key`(`fingerprint`),
    INDEX `ErrorLog_lastSeenAt_idx`(`lastSeenAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
