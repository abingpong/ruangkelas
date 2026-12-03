CREATE TABLE `member_signatures` (
	`user_id` text PRIMARY KEY NOT NULL,
	`png_base64` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
