-- A function's name in the event's other languages: { "si": { "name": "…" }, "ta": { "name": "…" } }.
ALTER TABLE `Function` ADD COLUMN `translations` JSON NULL;
-- The invitation card shown on a language's guest page when it differs from the main card: { "si": "<designId>" }.
ALTER TABLE `Event` ADD COLUMN `cardByLanguage` JSON NULL;
-- Where a sign-up came from, e.g. "invite:<event slug>" for the "Create your own invitation" link on a guest page.
ALTER TABLE `User` ADD COLUMN `signupSource` VARCHAR(100) NULL;
