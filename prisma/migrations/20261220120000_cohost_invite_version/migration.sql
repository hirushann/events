-- Co-host invite links are signed with this; bumping it (when a member is removed) cancels every link handed out.
ALTER TABLE `Event` ADD COLUMN `inviteVersion` INTEGER NOT NULL DEFAULT 0;
