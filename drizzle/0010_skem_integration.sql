CREATE TABLE `skem_files` (
	`file_id` text PRIMARY KEY NOT NULL,
	`nrp` text NOT NULL,
	`file_name` text NOT NULL,
	`location_state` text NOT NULL,
	`decision_status` text NOT NULL,
	`reason` text,
	`verified_folder_id` text,
	`approved_at` text,
	`drive_url` text,
	`updated_at` integer NOT NULL,
	`notified_verified_at` integer,
	`notified_rejected_at` integer
);
--> statement-breakpoint
CREATE INDEX `skem_files_nrp_idx` ON `skem_files` (`nrp`,`updated_at`);
--> statement-breakpoint
CREATE TABLE `skem_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`file_id` text NOT NULL,
	`file_name` text NOT NULL,
	`event_type` text NOT NULL,
	`event_key` text NOT NULL,
	`message` text NOT NULL,
	`reason` text,
	`read_at` integer,
	`telegram_sent_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `skem_notifications_user_idx` ON `skem_notifications` (`user_id`,`created_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `skem_notifications_dedup_idx` ON `skem_notifications` (`user_id`,`file_id`,`event_type`,`event_key`);
--> statement-breakpoint
CREATE TABLE `skem_sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
