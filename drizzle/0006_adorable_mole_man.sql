CREATE TABLE `drive_folders` (
	`folder_key` text PRIMARY KEY NOT NULL,
	`drive_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_folders_drive_id_unique` ON `drive_folders` (`drive_id`);