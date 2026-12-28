CREATE TABLE `note` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`session_id` text UNIQUE,
	`code_hash` text UNIQUE,
	`text` text NOT NULL,
	CONSTRAINT `fk_note_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_note_session_id_session_id_fk` FOREIGN KEY (`session_id`) REFERENCES `session`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `session` ADD `app` text;--> statement-breakpoint
CREATE INDEX `note_userId_idx` ON `note` (`user_id`);