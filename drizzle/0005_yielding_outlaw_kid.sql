CREATE TABLE `storage_reservations` (
	`id` text PRIMARY KEY NOT NULL,
	`size` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_sessions_user_idx` ON `auth_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `auth_sessions_expiry_idx` ON `auth_sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `completions_user_task_idx` ON `completions` (`user_id`,`task_id`);--> statement-breakpoint
CREATE INDEX `records_semester_kind_idx` ON `records` (`semester_id`,`kind`);