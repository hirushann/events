-- AlterTable
ALTER TABLE `Template` ADD COLUMN `language` VARCHAR(8) NOT NULL DEFAULT 'en',
    ADD COLUMN `style` VARCHAR(32) NOT NULL DEFAULT 'classic';

-- CreateIndex
CREATE INDEX `Template_language_style_idx` ON `Template`(`language`, `style`);
