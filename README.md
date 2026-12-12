# Ruang Kelas — D4 Teknik Komputer C (TKC 25 Sinau)

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Overview

An integrated class management web portal and PWA for **D4 Computer Engineering C — Politeknik Elektronika Negeri Surabaya (PENS)**. It centralizes weekly schedules, assignments with automated Telegram reminders, private Google Drive course modules, an in-browser Cover Maker, and an interactive SKEM Generator & Monitoring system.

- **Primary URL (Vercel Gateway):** https://tekkomc.vercel.app
- **Backend Origin (Cloudflare Workers):** https://kelas.nabilsyahputra911.workers.dev

### Key Features

1. **Academics, Schedules & Assignments:** Weekly timetables, semester rollover/archiving (copies courses, lecturers, and schedules without copying old tasks), per-course task filtering, submission type tracking (softfile/hardfile), automatic hiding of expired deadlines (viewable/extendable via *Expired* filter), personal completion checkboxes, official directory of 17 PENS lecturers (`data/lecturer-directory.json`), and global search.
2. **Course Modules & Private Google Drive Storage:** Course reps (PJ) and admins can upload materials up to **25 MB/file** (PDF, images, text, Office docs, ZIP) or external links. Files are stored in the admin's private Google Drive (`Ruang Kelas / Semester / Course / Filename`) with metadata in Cloudflare D1 (and local R2 emulation during development), plus inline previews for PDFs, images, and text.
3. **In-Browser Cover Maker (`/cover`):** Generates individual and group (2–10 members) assignment covers using official PDF templates (`public/cover-templates/`), auto-filling student names/NRPs from the roster and exporting **PDF (A4)**, **PNG**, or **JPG** purely client-side.
4. **SKEM Template & Monitoring (`/skem`, `/skem-monitor`):** Fills the official SKEM form (`public/skem/formulir.pdf`) across structured tabs, manages private PNG signatures in D1 (`member_signatures`), and lets students drag, resize, and rotate (`0–359°`) PNG/JPG/PDF evidence locally in the browser without uploading raw evidence files to the server. Admins can monitor submissions and receive Telegram notifications when PDFs are uploaded via `/api/skem/upload`.
5. **Task Reminders & Telegram Bot (`@TeknikKomputerC_Bot`):** Web bell notifications and private Telegram bot reminders at **H-3 (72h)**, **H-1 (24h)**, and at deadline (WIB) powered by per-minute Cloudflare Workers cron jobs (`/start`, `/status`, `/stop`).
6. **Authentication, Roles & Security:** NRP-based login restricted to the official class roster (`data/class-roster.json`), **PBKDF2 SHA-256** password hashing, server-side `HttpOnly` sessions, forced first-login password change, one-time 10-minute password reset links issued by admins, and role-based enforcement for **Students**, **Course Reps (PJ)**, and **Admins**.

### Route Map

| Menu / Page | Path | Description |
| :--- | :--- | :--- |
| **Dashboard** | `/` | Overview of schedules, active tasks, and class updates |
| **Tasks** | `/tasks` | Task list, course filter, completion status & deadlines |
| **Modules** | `/modules` | Course materials & Google Drive file previews |
| **Schedule** | `/schedule` | Weekly class timetable for the active semester |
| **Lecturers** | `/lecturers` | Official PENS lecturer directory & contacts |
| **Cover Maker** | `/cover` | Individual & group assignment cover generator |
| **SKEM Template** | `/skem` | SKEM form filler, signature editor & evidence attachment |
| **SKEM Monitor** | `/skem-monitor` | SKEM submission monitoring & verification |
| **My Profile** | `/profile` | Password change, personal signature & account info |
| **Class Admin** | `/admin` | Semesters, courses, PJ assignment, roster & password reset |
| **Public Pages** | `/about`, `/privacy`, `/terms` | App information & Google OAuth verification pages |

### Tech Stack & Project Structure

- **Frontend:** Next.js 16 (App Router) + React 19 + Vinext, Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons
- **Backend & Storage:** Cloudflare Workers, Cloudflare D1 (SQLite) + Drizzle ORM, Google Drive API (`drive.file`), Vercel Gateway (`deploy/vercel-gateway/`)
- **PDF & Notifications:** `pdf-lib` & `pdfjs-dist` (local assets bundled without CDN via `scripts/prepare-skem-pdf.mjs`), Telegram Bot API

```text
├── app/                     # Next.js App Router pages & API Route Handlers (/api/*)
├── components/              # Dashboard, Cover Maker, SKEM, schedule & shadcn/ui components
├── db/ & drizzle/           # Drizzle ORM schema and Cloudflare D1 SQL migrations
├── data/                    # Lecturer directory, initial schedules, and sample class roster
├── public/                  # Static assets, cover templates, SKEM PDF form, lecturer photos
├── scripts/                 # Dev/build runners, local D1, Cloudflare, Google Drive & Telegram setup
├── deploy/vercel-gateway/   # Vercel reverse-proxy gateway to Cloudflare Workers
└── tests/                   # Renderer unit tests for Cover Maker & SKEM
```

### Local Development & Tests

Requires **Node.js `>= 22.13.0`**:

```sh
npm run install:ci   # on a fresh machine
npm run dev          # applies local D1 migrations & copies class-roster.example.json if needed
npm run lint
npm run build
```

*(On Windows PowerShell where `npm.ps1` is blocked, use `npm.cmd run dev`.)*

Run Cover & SKEM renderer tests:

```sh
node --experimental-strip-types --test tests/cover-renderer.test.mjs
node --experimental-strip-types --test tests/skem-*.test.mjs
```

---

## Bahasa Indonesia

### Gambaran Umum

Portal manajemen kelas terpadu untuk mahasiswa **D4 Teknik Komputer C — Politeknik Elektronika Negeri Surabaya (PENS)** yang mencakup jadwal kuliah, daftar tugas & pengingat Telegram otomatis, arsip modul Google Drive, Cover Maker, serta Generator & Monitoring SKEM.

- **Alamat Utama (Vercel Gateway):** https://tekkomc.vercel.app
- **Backend Origin (Cloudflare Workers):** https://kelas.nabilsyahputra911.workers.dev

### Fitur Utama

1. **Akademik, Jadwal & Tugas:** Jadwal kuliah mingguan serta pengelolaan pergantian semester (duplikasi mata kuliah, dosen, dan jadwal tanpa menyalin tugas lama), filter tugas per mata kuliah, pencatatan cara & bentuk pengumpulan (softfile/hardfile), penyembunyian otomatis tugas yang melewati deadline (tetap dapat dilihat/diperpanjang oleh PJ & pengurus lewat filter *Kedaluwarsa*), tanda selesai pribadi, direktori 17 dosen & staf resmi PENS (`data/lecturer-directory.json`), serta pencarian global.
2. **Modul & Penyimpanan Google Drive Privat:** PJ mata kuliah dan pengurus dapat mengunggah materi hingga **25 MB/file** (PDF, gambar, teks, dokumen Office, atau ZIP) maupun tautan materi. File tersimpan privat di Google Drive pengurus (`Ruang Kelas / Semester / Mata Kuliah / Nama file`) dengan metadata di Cloudflare D1 (dan emulator R2 lokal saat pengembangan), serta pratinjau langsung PDF, gambar, dan teks di aplikasi.
3. **Cover Maker (`/cover`):** Membuat cover tugas **individu** maupun **kelompok (2–10 anggota)** berbasis template PDF resmi (`public/cover-templates/`), mengisi nama/NRP langsung dari daftar kelas, mendukung judul multi-baris, dan mengekspor **PDF (A4)**, **PNG**, atau **JPG** langsung di browser tanpa mengunggah data ke server.
4. **SKEM Template & Monitoring (`/skem`, `/skem-monitor`):** Mengisi formulir SKEM berbasis template PDF asli (`public/skem/formulir.pdf`), menyimpan tanda tangan PNG privat di D1 (`member_signatures`), serta mengatur lampiran bukti PNG/JPG/PDF langsung di browser (geser, ubah ukuran, putar 0–359° tanpa mengunggah bukti ke server). Pengurus memantau progres SKEM dan menerima notifikasi Telegram saat PDF SKEM baru diunggah via `/api/skem/upload`.
5. **Pengingat Tugas & Bot Telegram (`@TeknikKomputerC_Bot`):** Notifikasi web dan pesan bot pribadi untuk tenggat **H-3 (72 jam)**, **H-1 (24 jam)**, dan saat deadline (WIB) menggunakan cron Cloudflare Workers per menit (`/start`, `/status`, `/stop`).
6. **Autentikasi, Peran & Keamanan:** Login berbasis **NRP** sesuai daftar resmi kelas (`data/class-roster.json`), password hash **PBKDF2 SHA-256**, sesi server cookie `HttpOnly` (`SameSite=Lax`), wajib ganti password sementara saat login pertama, tautan reset password sekali pakai (10 menit) lewat pengurus, serta kontrol akses **Mahasiswa**, **PJ Mata Kuliah**, dan **Pengurus/Admin**.

### Instalasi PWA di HP

Buka `https://tekkomc.vercel.app`, lalu pilih **Instal aplikasi** di halaman login atau menu **Lainnya** (ikon **TKC 25 Sinau**):
- **Android (Chrome):** Menu `⋮` → **Instal aplikasi** / **Tambahkan ke layar utama**.
- **iPhone (Safari):** **Bagikan** → **Tambah ke Layar Utama** (aktifkan *Buka sebagai App Web*).

### Deployment & Dokumentasi Terkait

- **Cloudflare Workers & D1:** `npm run hosting:setup`, `npm run hosting:migrate`, `npm run hosting:deploy`, `npm run db:backup`
- **Google Drive & Telegram:** `npm run drive:connect`, `npm run telegram:prepare`, `npm run telegram:activate`, `npm run telegram:status`
- **Vercel Gateway:** `npm run vercel:deploy`

Panduan lengkap tersedia di:
- [HOSTING.md](HOSTING.md) — Setup Cloudflare Workers, D1, Google Drive OAuth, kuota & backup
- [VERCEL.md](VERCEL.md) — Arsitektur proxy Vercel Gateway ke Cloudflare
- [DESIGN.md](DESIGN.md) — Sistem desain dan gaya antarmuka aplikasi
