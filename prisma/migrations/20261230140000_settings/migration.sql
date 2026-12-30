-- Platform-wide values a platform admin edits (plan prices and limits, support contact, sign-ups open).
CREATE TABLE `Setting` (
    `key` VARCHAR(40) NOT NULL,
    `value` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
