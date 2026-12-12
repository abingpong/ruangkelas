# Ruang Kelas (D4 Teknik Komputer C, TKC 25 Sinau)

[English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

## English

Ruang Kelas is the class portal and PWA for D4 Computer Engineering C at Politeknik Elektronika Negeri Surabaya (PENS). It holds weekly schedules, assignments with Telegram deadline reminders, private Google Drive course files, a browser Cover Maker, and a SKEM form filler and monitor.

- Main site (Vercel gateway): https://tekkomc.vercel.app
- Backend origin (Cloudflare Workers): https://kelas.nabilsyahputra911.workers.dev

### What it does

- Schedules and tasks: Weekly timetables, semester rollover (copies courses, lecturers, and schedules without copying old tasks), per course task filters, submission mode tracking (softfile or hardfile), automatic hiding once deadlines pass (still reachable by course reps and admins under the Expired filter), personal done toggles, official directory of 17 PENS lecturers (`data/lecturer-directory.json`), and global search.
- Private Google Drive modules: Course reps and admins upload files up to 25 MB (PDF, images, text, Office documents, or ZIP) or external links. Files land in the admin's Google Drive under `Ruang Kelas / Semester / Course / Filename` while Cloudflare D1 stores metadata (and local dev uses Wrangler's R2 emulator). PDFs, images, and text files preview inside the app.
- Browser Cover Maker (`/cover`): Builds individual and group (2 to 10 members) assignment covers on top of official PDF templates in `public/cover-templates/`, pulling student names and NRPs from the class roster and exporting PDF (A4), PNG, or JPG locally in the browser without sending cover data to the server.
- SKEM form and monitor (`/skem`, `/skem-monitor`): Fills `public/skem/formulir.pdf` across tabbed steps, saves private PNG signatures in D1 (`member_signatures`), and lets students drag, resize, and rotate (`0 to 359` degrees) PNG, JPG, or PDF evidence locally in memory without uploading raw evidence files. Admins track progress and receive Telegram alerts when PDFs are uploaded through `/api/skem/upload`.
- Telegram reminders (`@TeknikKomputerC_Bot`): Web bell notifications plus private Telegram alerts 3 days before, 1 day before, and at deadline (WIB), run by a per minute Cloudflare Workers cron job (`/start`, `/status`, `/stop`).
- Auth and access control: Login uses NRP numbers listed in `data/class-roster.json`. Passwords use PBKDF2 SHA 256 hashes, sessions live in D1 behind `HttpOnly` cookies, temporary passwords must be changed on first login, and admins can issue one time 10 minute reset links. Permissions distinguish Students, Course Reps, and Admins on the server.

### Routes

| Menu | Path | Purpose |
| :--- | :--- | :--- |
| Dashboard | `/` | Active tasks, schedule overview, class updates |
| Tasks | `/tasks` | Task list, course filter, completion state, deadlines |
| Modules | `/modules` | Course files and inline previews |
| Schedule | `/schedule` | Weekly timetable for the selected semester |
| Lecturers | `/lecturers` | Official PENS lecturer directory and contacts |
| Cover Maker | `/cover` | Individual and group cover generator |
| SKEM Template | `/skem` | SKEM form editor, signature, and evidence placement |
| SKEM Monitor | `/skem-monitor` | Submission tracking and verification |
| My Profile | `/profile` | Password update, saved signature, account info |
| Class Admin | `/admin` | Semesters, courses, course reps, roster, password resets |
| Public Pages | `/about`, `/privacy`, `/terms` | Public app info for Google OAuth verification |

### Tech stack and project layout

Built with Next.js 16, React 19, Vinext, Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons, Cloudflare Workers, Cloudflare D1 with Drizzle ORM, Google Drive API (`drive.file`), Vercel reverse proxy (`deploy/vercel-gateway/`), `pdf-lib`, `pdfjs-dist` (local assets bundled via `scripts/prepare-skem-pdf.mjs`), and Telegram Bot API.

```text
├── app/                     # Next.js App Router pages and API routes (/api/*)
├── components/              # Dashboard, Cover Maker, SKEM, schedule, and UI components
├── db/ & drizzle/           # Drizzle schema and D1 SQL migrations
├── data/                    # Lecturer directory, semester schedules, sample class roster
├── public/                  # Cover templates, SKEM PDF form, lecturer photos
├── scripts/                 # Dev/build helpers, local D1, Cloudflare, Drive, Telegram scripts
├── deploy/vercel-gateway/   # Vercel gateway configuration
└── tests/                   # Cover and SKEM renderer tests
```

### Local setup and tests

Requires Node.js 22.13.0 or newer:

```sh
npm run install:ci
npm run dev
npm run lint
npm run build
```

On Windows PowerShell where `npm.ps1` is blocked, run `npm.cmd run dev`. `npm run dev` runs local D1 migrations and copies `data/class-roster.example.json` if `data/class-roster.json` is missing.

Run the renderer test suites:

```sh
node --experimental-strip-types --test tests/cover-renderer.test.mjs
node --experimental-strip-types --test tests/skem-*.test.mjs
```

---

## Bahasa Indonesia

Ruang Kelas adalah portal web dan PWA untuk mahasiswa D4 Teknik Komputer C di Politeknik Elektronika Negeri Surabaya (PENS). Di dalamnya tersedia jadwal kuliah, daftar tugas beserta pengingat Telegram, arsip modul di Google Drive, pembuat cover tugas, serta pengisian dan pemantauan SKEM.

- Alamat utama (Vercel gateway): https://tekkomc.vercel.app
- Origin backend (Cloudflare Workers): https://kelas.nabilsyahputra911.workers.dev

### Fitur utama

- Jadwal dan tugas: Jadwal mingguan, manajemen pergantian semester (menyalin mata kuliah, dosen, dan jadwal tanpa membawa tugas lama), filter tugas per mata kuliah, catatan cara dan bentuk pengumpulan, penyembunyian otomatis tugas yang sudah melewati batas waktu (masih bisa dilihat dan diperpanjang PJ atau pengurus di filter Kedaluwarsa), tanda selesai pribadi, direktori 17 dosen resmi PENS (`data/lecturer-directory.json`), dan pencarian global.
- Modul dan penyimpanan Google Drive privat: PJ mata kuliah dan pengurus dapat mengunggah file hingga 25 MB (PDF, gambar, teks, dokumen Office, atau ZIP) maupun tautan materi. File disimpan di Google Drive pengurus (`Ruang Kelas / Semester / Mata Kuliah / Nama file`) dengan metadata di Cloudflare D1, serta mode lokal memakai emulator R2. PDF, gambar, dan teks bisa dipratinjau langsung di web.
- Cover Maker (`/cover`): Membuat cover tugas individu atau kelompok (2 sampai 10 anggota) memakai template PDF di `public/cover-templates/`. Nama dan NRP diambil dari daftar kelas, mendukung baris judul bertingkat, dan diekspor langsung di browser ke PDF (A4), PNG, atau JPG tanpa mengirim isi cover ke server.
- SKEM Template dan Monitoring (`/skem`, `/skem-monitor`): Mengisi formulir `public/skem/formulir.pdf` lewat beberapa tab, menyimpan tanda tangan PNG pribadi di D1 (`member_signatures`), dan mengatur posisi, ukuran, serta rotasi bukti PNG, JPG, atau PDF (0 sampai 359 derajat) langsung di memori browser tanpa mengunggah bukti mentah ke server. Pengurus dapat memantau progres dan menerima notifikasi Telegram saat PDF diunggah ke `/api/skem/upload`.
- Pengingat tugas dan bot Telegram (`@TeknikKomputerC_Bot`): Notifikasi lonceng web serta pesan bot pribadi pada 3 hari sebelum deadline, 1 hari sebelum deadline, dan saat tenggat (WIB) lewat cron Cloudflare Workers per menit (`/start`, `/status`, `/stop`).
- Autentikasi dan keamanan: Login memakai NRP yang terdaftar di `data/class-roster.json`. Password di hash dengan PBKDF2 SHA 256, sesi disimpan di server dengan cookie `HttpOnly`, akun baru wajib mengganti password sementara saat masuk pertama kali, dan pengurus dapat membuat tautan reset password sekali pakai yang berlaku 10 menit.

### Memasang sebagai aplikasi di HP

Buka https://tekkomc.vercel.app lalu ketuk Instal aplikasi di halaman login atau menu Lainnya (ikon TKC 25 Sinau). Di Android Chrome pilih menu tiga titik lalu Instal aplikasi, sedangkan di iPhone Safari pilih Bagikan lalu Tambah ke Layar Utama.

### Deployment dan dokumentasi

Perintah pengelolaan Cloudflare, Google Drive, Telegram, dan Vercel tersedia di `package.json` (`hosting:*`, `drive:connect`, `telegram:*`, `vercel:deploy`). Panduan lengkapnya ada di [HOSTING.md](HOSTING.md), [VERCEL.md](VERCEL.md), dan [DESIGN.md](DESIGN.md).
