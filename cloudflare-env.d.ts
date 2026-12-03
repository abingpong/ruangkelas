declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    CLASS_PUBLIC_ORIGINS?: string;
    BUCKET?: R2Bucket;
    GOOGLE_DRIVE_CLIENT_ID?: string;
    GOOGLE_DRIVE_CLIENT_SECRET?: string;
    GOOGLE_DRIVE_REFRESH_TOKEN?: string;
    GOOGLE_DRIVE_ROOT_ID?: string;
    TELEGRAM_BOT_TOKEN?: string;
    TELEGRAM_BOT_USERNAME?: string;
    TELEGRAM_WEBHOOK_SECRET?: string;
    SKEM_PORTAL_URL?: string;
    SKEM_INTEGRATION_SECRET?: string;
    SKEM_UPLOAD_NOTIFY_NRP?: string;
    SKEM_WHATSAPP_NUMBER?: string;
    SKEM_DRIVE_UPLOAD_URL?: string;
  }
}
