CREATE TABLE `module_files` (
	`id` text PRIMARY KEY NOT NULL,
	`module_id` text NOT NULL,
	`object_key` text NOT NULL,
	`name` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`uploader_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`module_id`) REFERENCES `records`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploader_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `module_files_module_id_unique` ON `module_files` (`module_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `module_files_object_key_unique` ON `module_files` (`object_key`);