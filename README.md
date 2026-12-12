# Ruang Kelas — D4 Teknik Komputer C (TKC 25 Sinau)

Portal manajemen kelas terpadu untuk mahasiswa **D4 Teknik Komputer C — Politeknik Elektronika Negeri Surabaya (PENS)** yang mencakup jadwal kuliah, daftar tugas & pengingat Telegram otomatis, arsip modul Google Drive, Cover Maker, serta Generator & Monitoring SKEM.

- **Alamat Utama (Vercel Gateway):** https://tekkomc.vercel.app
- **Backend Origin (Cloudflare Workers):** https://kelas.nabilsyahputra911.workers.dev

---

## Fitur Utama

### 1. Akademik, Jadwal & Tugas
- **Jadwal & Arsip Semester:** Jadwal kuliah mingguan serta pengelolaan pergantian semester (duplikasi mata kuliah, dosen, dan jadwal tanpa menyalin tugas lama).
- **Manajemen Tugas:** Filter per mata kuliah, pencatatan cara & bentuk pengumpulan (softfile/hardfile), penyembunyian otomatis tugas yang melewati deadline (tetap dapat dilihat/diperpanjang oleh PJ & pengurus lewat filter *Kedaluwarsa*), serta tanda selesai pribadi.
- **Direktori Dosen & Pencarian Global:** Referensi 17 dosen & staf resmi PENS (`data/lecturer-directory.json`) lengkap dengan foto, serta pencarian cepat antar halaman, tugas, modul, jadwal, pengumuman, dan arsip.

### 2. Modul & Penyimpanan Google Drive Privat
- PJ mata kuliah dan pengurus dapat mengunggah materi hingga **25 MB/file** (PDF, gambar, teks, dokumen Office, atau ZIP) maupun tautan materi.
- File tersimpan privat di Google Drive pengurus (`Ruang Kelas / Semester / Mata Kuliah / Nama file`) dengan metadata di Cloudflare D1 (dan emulator R2 lokal saat pengembangan).
- Pratinjau PDF, gambar, dan teks langsung tersedia di aplikasi.

### 3. Cover Maker (`/cover`)
- Membuat cover tugas **individu** maupun **kelompok (2–10 anggota)** berbasis template PDF resmi (`public/cover-templates/`).
- Pengisian nama/NRP langsung dari daftar kelas, dukungan judul multi-baris, dan ekspor langsung di browser menjadi **PDF (A4)**, **PNG**, atau **JPG** tanpa mengunggah data ke server.

### 4. SKEM Template & Monitoring (`/skem`, `/skem-monitor`)
- Mengisi formulir SKEM berbasis template PDF asli (`public/skem/formulir.pdf`) dengan pembagian tab (*Identitas*, *Informasi Kegiatan*, *Verifikator*, *TTD & Lampiran*).
- **Editor TTD & Lampiran Interaktif:** Simpan tanda tangan PNG privat di D1 (`member_signatures`) serta atur bukti PNG/JPG/PDF langsung di browser (geser, ubah ukuran, putar 0–359°, tanpa mengunggah file bukti ke server/localStorage).
- **Monitoring & Notifikasi Unggahan:** Pengurus memantau progres SKEM mahasiswa dan menerima notifikasi Telegram saat ada PDF SKEM baru diunggah melalui `/api/skem/upload`.

### 5. Pengingat Tugas & Bot Telegram (`@TeknikKomputerC_Bot`)
- Notifikasi web dan pesan bot pribadi untuk tenggat **H-3 (72 jam)**, **H-1 (24 jam)**, dan saat deadline (WIB) menggunakan cron Cloudflare Workers per menit.
- Perintah bot chat pribadi: `/start`, `/status`, dan `/stop` (diikat melalui tautan aktivasi sekali pakai berlaku 10 menit dari ikon lonceng di web).

### 6. Autentikasi, Peran & Keamanan
- Login berbasis **NRP** sesuai daftar resmi kelas (`data/class-roster.json`); password di-hash dengan **PBKDF2 SHA-256** dan sesi disimpan di server memakai cookie `HttpOnly` (`SameSite=Lax`).
- Wajib ganti password sementara saat login pertama, fitur ganti password di profil, serta pemulihan password melalui tautan reset sekali pakai (berlaku 10 menit) yang dibuat oleh pengurus.
- Pembagian hak akses server-side untuk **Mahasiswa**, **PJ Mata Kuliah**, dan **Pengurus/Admin**.

---

## Peta Halaman Aplikasi

| Menu / Halaman | Path | Keterangan |
| :--- | :--- | :--- |
| **Dashboard** | `/` | Ringkasan jadwal, tugas aktif, dan aktivitas kelas |
| **Tugas** | `/tasks` | Daftar tugas, filter mata kuliah, status selesai & deadline |
| **Modul** | `/modules` | Materi kuliah & pratinjau file Google Drive |
| **Jadwal** | `/schedule` | Jadwal kuliah mingguan per semester aktif |
| **Kontak Dosen** | `/lecturers` | Direktori dosen PENS & kontak resmi |
| **Template Cover** | `/cover` | Pembuat cover tugas individu & kelompok |
| **SKEM Template** | `/skem` | Pengisi formulir SKEM, TTD, dan lampiran bukti |
| **Monitoring SKEM** | `/skem-monitor` | Pemantauan progres & verifikasi SKEM |
| **Profil Saya** | `/profile` | Ganti password, TTD pribadi, dan info akun |
| **Pengelolaan Kelas** | `/admin` | Manajemen semester, mata kuliah, PJ, mahasiswa & reset password |
| **Halaman Publik** | `/about`, `/privacy`, `/terms` | Informasi aplikasi dan kepatuhan verifikasi Google OAuth |

---

## Teknologi & Arsitektur

- **Framework & UI:** Next.js 16 (App Router) + React 19 + Vinext, Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons
- **Runtime, Database & Storage:** Cloudflare Workers, Cloudflare D1 (SQLite) + Drizzle ORM, Google Drive API (`drive.file`), Vercel Gateway (`deploy/vercel-gateway/`)
- **Dokumen & Notifikasi:** `pdf-lib` & `pdfjs-dist` (seluruh worker, font, CMap, dan WASM disiapkan lokal tanpa CDN via `scripts/prepare-skem-pdf.mjs`), Telegram Bot API

---

## Struktur Proyek

```text
├── app/                     # Halaman App Router & Route Handlers API (/api/*)
├── components/              # Komponen dashboard, Cover Maker, SKEM, jadwal, UI shadcn
├── db/ & drizzle/           # Schema Drizzle ORM dan migrasi SQL D1
├── data/                    # Direktori dosen, jadwal awal, dan template roster contoh
├── public/                  # Aset statis, template cover, formulir SKEM, foto dosen
├── scripts/                 # Otomasi dev/build, D1 lokal, Cloudflare, Google Drive, Telegram
├── deploy/vercel-gateway/   # Konfigurasi proxy gateway Vercel menuju Cloudflare Workers
└── tests/                   # Pengujian unit renderer Cover Maker & SKEM
```

---

## Instalasi PWA di HP

Buka `https://tekkomc.vercel.app`, lalu pilih **Instal aplikasi** di halaman login atau menu **Lainnya** (ikon **TKC 25 Sinau**):
- **Android (Chrome):** Menu `⋮` → **Instal aplikasi** / **Tambahkan ke layar utama**.
- **iPhone (Safari):** **Bagikan** → **Tambah ke Layar Utama** (aktifkan *Buka sebagai App Web*).

---

## Pengembangan Lokal & Pengujian

1. **Prasyarat:** **Node.js `>= 22.13.0`**.
2. **Instalasi dependensi** (pada komputer baru):
   ```sh
   npm run install:ci
   ```
3. **Jalankan server pengembangan** (otomatis menjalankan migrasi D1 lokal dan menyalin `data/class-roster.example.json` bila `data/class-roster.json` belum ada):
   ```sh
   npm run dev
   ```
   *(Di Windows PowerShell yang memblokir eksekusi skrip `.ps1`, gunakan `npm.cmd run dev`.)*
4. **Migrasi database & build produksi:**
   ```sh
   npm run db:generate
   npm run db:local
   npm run lint
   npm run build
   ```
5. **Menjalankan pengujian renderer Cover & SKEM:**
   ```sh
   node --experimental-strip-types --test tests/cover-renderer.test.mjs
   node --experimental-strip-types --test tests/skem-*.test.mjs
   ```

---

## Deployment & Dokumentasi Terkait

- **Cloudflare Workers & D1:** `npm run hosting:setup`, `npm run hosting:migrate`, `npm run hosting:deploy`, `npm run db:backup`
- **Integrasi Google Drive & Telegram:** `npm run drive:connect`, `npm run telegram:prepare`, `npm run telegram:activate`, `npm run telegram:status`
- **Vercel Gateway:** `npm run vercel:deploy`

Panduan lengkap tersedia pada dokumen berikut:
- [HOSTING.md](HOSTING.md) — Setup Cloudflare Workers, D1, Google Drive OAuth, kuota & backup
- [VERCEL.md](VERCEL.md) — Arsitektur proxy Vercel Gateway ke Cloudflare
- [DESIGN.md](DESIGN.md) — Sistem desain dan gaya antarmuka aplikasi
