-- Plans become the three sold on the pricing page. PREMIUM (never sold) maps to HERITAGE, the unlimited plan.
ALTER TABLE `Event` MODIFY `plan` ENUM('FREE', 'PREMIUM', 'ESSENTIAL', 'SIGNATURE', 'HERITAGE') NOT NULL DEFAULT 'FREE';
UPDATE `Event` SET `plan` = 'HERITAGE' WHERE `plan` = 'PREMIUM';
ALTER TABLE `Event` MODIFY `plan` ENUM('FREE', 'ESSENTIAL', 'SIGNATURE', 'HERITAGE') NOT NULL DEFAULT 'FREE';

ALTER TABLE `Payment` MODIFY `plan` ENUM('FREE', 'PREMIUM', 'ESSENTIAL', 'SIGNATURE', 'HERITAGE') NULL;
UPDATE `Payment` SET `plan` = 'HERITAGE' WHERE `plan` = 'PREMIUM';
ALTER TABLE `Payment` MODIFY `plan` ENUM('FREE', 'ESSENTIAL', 'SIGNATURE', 'HERITAGE') NULL;

-- Who paid (name, phone, address, city, country), as given at checkout: shown on the receipt.
ALTER TABLE `Payment` ADD COLUMN `billing` JSON NULL;

-- The plan picked on the pricing page before signing up; preselected at checkout.
ALTER TABLE `User` ADD COLUMN `intendedPlan` ENUM('FREE', 'ESSENTIAL', 'SIGNATURE', 'HERITAGE') NULL;
