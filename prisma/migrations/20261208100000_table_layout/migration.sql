-- Floor-plan position of a table (null = not placed yet, laid out automatically) and its shape.
ALTER TABLE `Table` ADD COLUMN `x` INTEGER NULL, ADD COLUMN `y` INTEGER NULL, ADD COLUMN `shape` VARCHAR(8) NOT NULL DEFAULT 'round';
