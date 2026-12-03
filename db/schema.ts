import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";
export const members=sqliteTable("members",{id:text("id").primaryKey(),email:text("email").notNull().unique(),name:text("name").notNull(),nrp:text("nrp").notNull().default(""),className:text("class_name").notNull().default(""),role:text("role").notNull().default("student"),username:text("username").unique(),passwordHash:text("password_hash"),mustChangePassword:integer("must_change_password").notNull().default(0)},(t)=>[uniqueIndex("members_credential_nrp_unique").on(t.nrp).where(sql.raw("password_hash IS NOT NULL AND nrp <> ''"))]);
export const semesters=sqliteTable("semesters",{id:text("id").primaryKey(),name:text("name").notNull(),active:integer("active").notNull().default(0)});
export const records=sqliteTable("records",{id:text("id").primaryKey(),semesterId:text("semester_id").notNull().references(()=>semesters.id),kind:text("kind").notNull(),payload:text("payload").notNull()},t=>[index("records_semester_kind_idx").on(t.semesterId,t.kind)]);
export const completions=sqliteTable("completions",{id:text("id").primaryKey(),userId:text("user_id").notNull(),taskId:text("task_id").notNull()},t=>[index("completions_user_task_idx").on(t.userId,t.taskId)]);
export const invitations=sqliteTable("invitations",{email:text("email").primaryKey(),role:text("role").notNull().default("student"),codeHash:text("code_hash")});
export const authSessions=sqliteTable("auth_sessions",{tokenHash:text("token_hash").primaryKey(),userId:text("user_id").notNull().references(()=>members.id),expiresAt:integer("expires_at").notNull()},t=>[index("auth_sessions_user_idx").on(t.userId),index("auth_sessions_expiry_idx").on(t.expiresAt)]);
export const authLimits=sqliteTable("auth_limits",{key:text("key").primaryKey(),attempts:integer("attempts").notNull().default(0),resetAt:integer("reset_at").notNull()});
export const passwordResets=sqliteTable("password_resets",{
  tokenHash:text("token_hash").primaryKey(),userId:text("user_id").notNull().unique().references(()=>members.id,{onDelete:"cascade"}),
  passwordHash:text("password_hash").notNull(),expiresAt:integer("expires_at").notNull(),
},t=>[index("password_resets_expiry_idx").on(t.expiresAt)]);
export const moduleFiles=sqliteTable("module_files",{
  id:text("id").primaryKey(),
  moduleId:text("module_id").notNull().unique().references(()=>records.id,{onDelete:"cascade"}),
  objectKey:text("object_key").notNull().unique(),
  name:text("name").notNull(),
  mime:text("mime").notNull(),
  size:integer("size").notNull(),
  uploaderId:text("uploader_id").notNull().references(()=>members.id),
  createdAt:integer("created_at").notNull(),
});

// Short-lived capacity reservations make concurrent uploads respect the class quota.
export const storageReservations=sqliteTable("storage_reservations",{id:text("id").primaryKey(),size:integer("size").notNull(),expiresAt:integer("expires_at").notNull()});

export const memberSignatures=sqliteTable("member_signatures",{
  userId:text("user_id").primaryKey().references(()=>members.id,{onDelete:"cascade"}),
  pngBase64:text("png_base64").notNull(),
  updatedAt:integer("updated_at").notNull(),
});

// Pre-generated IDs keep simultaneous uploads in the same semester/course folder.
export const driveFolders=sqliteTable("drive_folders",{folderKey:text("folder_key").primaryKey(),driveId:text("drive_id").notNull().unique()});

export const telegramTargets=sqliteTable("telegram_targets",{
  id:text("id").primaryKey(),userId:text("user_id").notNull().references(()=>members.id),chatId:text("chat_id").notNull().unique(),kind:text("kind").notNull(),title:text("title").notNull(),active:integer("active").notNull().default(1),createdAt:integer("created_at").notNull(),
});
export const telegramLinks=sqliteTable("telegram_links",{
  tokenHash:text("token_hash").primaryKey(),userId:text("user_id").notNull().references(()=>members.id),kind:text("kind").notNull(),expiresAt:integer("expires_at").notNull(),
});
export const telegramDeliveries=sqliteTable("telegram_deliveries",{
  id:text("id").primaryKey(),targetId:text("target_id").notNull().references(()=>telegramTargets.id,{onDelete:"cascade"}),taskId:text("task_id").notNull(),due:integer("due").notNull(),stage:text("stage").notNull(),status:text("status").notNull(),attempts:integer("attempts").notNull().default(1),leaseToken:text("lease_token").notNull(),retryAt:integer("retry_at").notNull(),sentAt:integer("sent_at"),
},t=>[index("telegram_deliveries_due_idx").on(t.due)]);

export const skemFiles=sqliteTable("skem_files",{
  fileId:text("file_id").primaryKey(),
  nrp:text("nrp").notNull(),
  fileName:text("file_name").notNull(),
  locationState:text("location_state").notNull(),
  decisionStatus:text("decision_status").notNull(),
  reason:text("reason"),
  verifiedFolderId:text("verified_folder_id"),
  approvedAt:text("approved_at"),
  driveUrl:text("drive_url"),
  updatedAt:integer("updated_at").notNull(),
  notifiedVerifiedAt:integer("notified_verified_at"),
  notifiedRejectedAt:integer("notified_rejected_at"),
},t=>[index("skem_files_nrp_idx").on(t.nrp,t.updatedAt)]);

export const skemNotifications=sqliteTable("skem_notifications",{
  id:text("id").primaryKey(),
  userId:text("user_id").notNull().references(()=>members.id,{onDelete:"cascade"}),
  fileId:text("file_id").notNull(),
  fileName:text("file_name").notNull(),
  eventType:text("event_type").notNull(),
  eventKey:text("event_key").notNull(),
  message:text("message").notNull(),
  reason:text("reason"),
  readAt:integer("read_at"),
  telegramSentAt:integer("telegram_sent_at"),
  createdAt:integer("created_at").notNull(),
},t=>[index("skem_notifications_user_idx").on(t.userId,t.createdAt),uniqueIndex("skem_notifications_dedup_idx").on(t.userId,t.fileId,t.eventType,t.eventKey)]);

export const skemSyncState=sqliteTable("skem_sync_state",{
  key:text("key").primaryKey(),
  value:text("value").notNull(),
  updatedAt:integer("updated_at").notNull(),
});
