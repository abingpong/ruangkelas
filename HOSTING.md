# Hosting gratis: Cloudflare dan Google Drive

## Susunan layanan

- Cloudflare Workers Free menjalankan web dan API, menggunakan alamat HTTPS `workers.dev`.
- Cloudflare D1 menyimpan akun, sesi, semester, mata kuliah, PJ, jadwal, tugas, progres, metadata modul, dan pemetaan folder Drive.
- Google Drive milik pengurus menyimpan file modul. Tidak perlu mengaktifkan R2 berbayar atau memakai Supabase untuk jalur ini.
- Login mahasiswa tetap NRP/password. Hanya pemilik Drive memberi izin Google sekali saat setup; PJ mengunggah melalui web.

Susunan folder dibuat saat upload pertama:

```text
Ruang Kelas/
  Semester 3/
    Jaringan Komputer/
      Modul 01.pdf
    Matematika Diskrit/
      Materi Pertemuan 1.pdf
  Semester 4/
    Nama Mata Kuliah/
      Nama File.pdf
```

Nama folder mengikuti semester dan mata kuliah dari database. ID folder dicatat sehingga upload serentak memakai folder yang sama. Rename semester/mata kuliah diterapkan pada folder saat folder tersebut dipakai kembali. Mengubah mata kuliah modul tanpa mengganti file juga memindahkan file ke folder tujuan.

## 1. Siapkan izin Google sekali

Integrasi Google Drive di chat tidak memberikan OAuth client atau refresh token kepada aplikasi yang dihosting. Karena itu, gunakan OAuth project milik pemilik penyimpanan kelas:

1. Masuk ke [Google Cloud Console](https://console.cloud.google.com/) memakai akun Google pemilik Drive. Buat project bernama `Ruang Kelas`.
2. Buka **APIs & Services > Library**, cari **Google Drive API**, lalu Enable. Jalur ini tidak membutuhkan aktivasi layanan berbayar.
3. Buka **Google Auth Platform**. Isi Branding dengan nama aplikasi `Ruang Kelas` dan email milikmu. Pilih Audience **External** untuk akun Google pribadi.
4. Pada Data Access, gunakan scope `https://www.googleapis.com/auth/drive.file`. Scope ini membatasi aplikasi ke file/folder yang dibuat atau diizinkan kepada aplikasi, bukan seluruh isi Drive.
5. Pindahkan publishing status ke **In production** sebelum login untuk penggunaan seterusnya. Jika status masih Testing, refresh token Drive berlaku tujuh hari. Status ini adalah pengaturan izin OAuth, bukan mengubah file Drive menjadi publik. Untuk percobaan awal di Testing, tambahkan email pemilik ke Test users.
6. Buka Clients > Create client > **Web application**. Tambahkan Authorized redirect URI berikut persis:

```text
http://127.0.0.1:8977/google-drive/callback
```

7. Unduh JSON client dan simpan sebagai `.cloudflare/google-oauth-client.json` di folder utama project. File ini tidak masuk Git. Jangan tempel client secret/refresh token ke chat atau file source.
8. Jalankan dari folder project:

```powershell
npm.cmd run drive:connect
```

Browser membuka izin Google. Pilih akun pemilik Drive dan beri izin menyimpan file. Script membuat atau memakai kembali folder `Ruang Kelas`, lalu menyimpan konfigurasi privat ke `.dev.vars` untuk lokal dan `.cloudflare/secrets.json` untuk deployment. Token tidak dicetak di terminal.

Restart server dev setelah berhasil. Jika izin pernah dicabut atau token kedaluwarsa, jalankan kembali `drive:connect` dengan akun dan OAuth project yang sama. Folder serta file yang sudah ada tidak dibuat ulang oleh proses sambung ulang.

Referensi: [scope Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [OAuth server](https://developers.google.com/identity/protocols/oauth2/web-server), [masa berlaku refresh token](https://developers.google.com/identity/protocols/oauth2#expiration).

## 2. Buat database online

```powershell
npm.cmd run hosting:login
npm.cmd run hosting:setup
npm.cmd run hosting:migrate
```

- Selesaikan login resmi Cloudflare di browser. Gunakan akun Workers Free.
- `hosting:setup` membuat D1 `webkelas-d4tk-c` dengan petunjuk lokasi Asia Pasifik. Identitas akun/database disimpan di `.cloudflare/production.json`.
- Jika akunmu memiliki beberapa Cloudflare account, pilih Account ID dari `wrangler whoami`, lalu jalankan `npm.cmd run hosting:setup -- ACCOUNT_ID`.
- `hosting:migrate` menerapkan seluruh migrasi D1. Jalankan lagi saat ada migrasi baru; migrasi lama tidak diterapkan ulang.

## 3. Pindahkan data kelas lalu deploy

```powershell
npm.cmd run hosting:import
npm.cmd run hosting:deploy
```

- Impor membuat backup privat di `work/backups/`, mempertahankan password hash dan peran akun, serta membawa data semester, PJ, jadwal, tugas, dan progres. Sesi login lokal tidak dibawa.
- File lama dari emulator R2 disalin ke Drive menggunakan struktur semester/mata kuliah. File yang sudah ada di Drive tetap memakai ID yang sama.
- Impor hanya berjalan pada database aplikasi kosong, dan berhenti jika ada data online agar perubahan online tidak tertimpa. Impor yang selesai memiliki penanda sehingga tidak dijalankan ulang.
- Deployment membuat build dengan binding D1 produksi dan memasang kredensial Google sebagai Worker secrets. Deploy ditolak jika akun/data lokal belum diimpor atau Drive belum dihubungkan.
- URL yang benar adalah URL `workers.dev` yang dikembalikan Cloudflare setelah deployment berhasil. Konfigurasi lokal saja belum berarti web sudah online.

## Penggunaan dan batas gratis

- Setiap file maksimal 25 MB. Hak PJ mata kuliah asal dan tujuan diperiksa server.
- File Drive tidak dibuat public. Preview PDF/gambar/teks dan unduhan melewati API aplikasi yang memeriksa sesi mahasiswa.
- Batas internal unggahan kelas adalah 10 GiB ketika memakai Drive. Kuota Google yang tersedia tetap mengikuti sisa ruang akun, berbagi dengan Gmail/Photos; batas internal tidak menjamin sisa kapasitas akun sebesar itu.
- File yang diganti/dihapus dari web dipindahkan ke Sampah Drive. Kosongkan Sampah secara manual jika ingin mengembalikan kapasitas penyimpanan.
- Google Drive dan Workers tetap memiliki batas penggunaan/API. Tidak ada paket berbayar yang diaktifkan oleh script project.
- Server lokal tetap dapat memakai emulator R2 sebelum Drive dihubungkan. File lokal dan database online merupakan penyimpanan terpisah.

Referensi kuota: [Google storage](https://support.google.com/mail/answer/9312312), [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/), [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/).

## Pembaruan dan backup

Setelah perubahan kode, gunakan `hosting:migrate` jika ada migrasi baru, lalu `hosting:deploy`. Jangan menjalankan impor ulang untuk pembaruan rutin.

```powershell
npm.cmd run db:backup
npm.cmd run db:export-local
```

`db:backup` mengekspor database online; file modul tetap berada di Drive dan dapat disalin melalui Drive. `db:export-local` membuat backup lokal dengan data kelas serta file emulator. File yang sudah disimpan di Drive direferensikan dengan ID, bukan diduplikasi. Simpan `.cloudflare/` dan backup di tempat privat; keduanya tidak masuk Git.

Pembersihan sesi, pembatasan percobaan login, serta reservasi upload yang kedaluwarsa dijalankan setiap hari pukul 03.00 WIB. Data tugas lama tetap disimpan untuk arsip pengurus/PJ.

## Status deployment pertama
Deployment berhasil 1 November 2026: https://kelas.nabilsyahputra911.workers.dev

Untuk Branding Google, gunakan:
- Application home page: https://kelas.nabilsyahputra911.workers.dev/about
- Application privacy policy link: https://kelas.nabilsyahputra911.workers.dev/privacy
- Application terms of service link: https://kelas.nabilsyahputra911.workers.dev/terms

Login Drive pertama memakai test user. Setelah status Google dipindahkan ke In production, ulangi drive:connect dan hosting:deploy untuk mengganti token Testing. Cloudflare tetap memakai Workers Free; pengaturan limits.cpu_ms manual dihilangkan karena hanya didukung paket berbayar.

## Kompatibilitas koneksi Drive
Request Google Drive dari Worker memakai redirect manual dan menolak respons pengalihan secara eksplisit. Cloudflare Workers tidak mendukung redirect:error; mode tersebut melempar TypeError sebelum request dikirim, meskipun API Google serta kredensial valid.

## Gateway Vercel
Alamat kelas yang lebih pendek adalah https://tekkomc.vercel.app. Cloudflare Worker kelas, D1, dan Drive tetap menjadi backend yang aktif. Lihat [VERCEL.md](VERCEL.md). Standard Protection Vercel melindungi preview, sedangkan domain produksi dapat dibuka mahasiswa dengan login NRP/password aplikasi.
