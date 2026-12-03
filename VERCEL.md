# Alamat kelas melalui Vercel

Alamat utama: https://tekkomc.web.id
Alamat https://www.tekkomc.web.id dan https://tekkomc.vercel.app langsung mengarah ke domain utama dengan redirect permanen 308. Path dan query tetap dipertahankan. Vercel tidak mengizinkan redirect berantai, sehingga domain utama tidak lagi mengarah ke www.
Backend cadangan: https://kelas.nabilsyahputra911.workers.dev

## Arsitektur

Browser -> Vercel external rewrite -> Cloudflare Worker kelas -> D1 / Google Drive.

Vercel menyediakan alamat pendek dan meneruskan halaman, aset, API, serta file ke backend yang sudah ada. Ini bukan migrasi penuh aplikasi ke Vercel Functions. Database, hak admin/PJ, password, jadwal, modul dan cron tetap memakai layanan yang sama; tidak ada impor data kedua atau dua salinan data kelas.

Hanya folder deploy/vercel-gateway diterbitkan ke Vercel. Folder itu tidak berisi OAuth, password, backup, atau token. Tidak ada Function atau Routing Middleware Vercel yang membuffer upload. Sesi pada alamat Vercel berbeda dari cookie alamat Workers, sehingga pengguna masuk kembali sekali di alamat baru.

## Identitas project

- Project: tekkomc (prj_x5Io2SHAVgIkuLoFTrhh1suQDhDH)
- Tim: muhammad-nabil-syah-putras-projects (team_fjvTCvBUYlwTxVFw59bnHHKe)
- Paket: Hobby, tanpa aktivasi paket berbayar.
- CLI: versi 65.9.0 dipatok pada perintah npm.
- Akses: Standard Protection; domain produksi dapat dibuka mahasiswa, deployment preview dan URL deployment otomatis memerlukan akun Vercel. Login NRP/password aplikasi tetap wajib.

## Pembaruan rutin

Untuk mengubah UI atau API aplikasi, jalankan dari root project:

~~~powershell
npm.cmd run hosting:deploy
~~~

Vercel langsung meneruskan ke versi backend terbaru; tidak perlu upload source aplikasi ke Vercel lagi. Jalankan hosting:migrate dahulu hanya jika ada migrasi baru. Jangan mengimpor data awal lagi.

Jika konfigurasi gateway atau alamat Worker berubah:

~~~powershell
npm.cmd run vercel:prepare
npm.cmd run vercel:preview
# Setelah konfigurasi siap diterbitkan:
npm.cmd run vercel:deploy
~~~

Perintah memakai project dan tim secara eksplisit. vercel:prepare membaca URL backend dari .cloudflare/deployment.json dan memperbarui destination di deploy/vercel-gateway/vercel.json.

## Origin dan cache

Cloudflare .cloudflare/production.json memakai CLASS_PUBLIC_ORIGINS berupa daftar origin HTTPS lengkap, dipisahkan koma. Domain produksi yang diizinkan adalah https://tekkomc.vercel.app, https://tekkomc.web.id, dan https://www.tekkomc.web.id. Origin preview yang sudah dikonfigurasi tetap dipertahankan. Tidak ada wildcard *.vercel.app.

Login, perubahan data, dan upload memerlukan Origin yang valid. Untuk gateway, x-forwarded-host dan x-forwarded-proto harus sesuai origin yang dikonfigurasi. Header forwarded dari host sembarang tidak otomatis dipercaya. Jika ingin mencoba login melalui preview baru, tambahkan hanya origin preview itu secara eksplisit, deploy backend, lalu hapus setelah selesai.

Halaman dan API privat diberi Cache-Control private, no-store serta CDN-Cache-Control/Vercel-CDN-Cache-Control no-store. Aset publik tetap dapat dicache. Modul tetap privat di Drive dan memerlukan sesi kelas; preview PDF tetap lewat /api/files.

## Batas dan pengelolaan

- Paket gratis tetap memiliki kuota masing-masing layanan; tidak ada jaminan lebih cepat karena request melewati Vercel lalu Cloudflare.
- External rewrite Vercel memiliki timeout maksimal 120 detik. Upload modul tetap dibatasi aplikasi 25 MB; koneksi lambat bisa terkena timeout proxy. Alamat Workers tersedia untuk akses langsung jika diperlukan.
- Jangan menonaktifkan atau menghapus Worker kelas/D1; keduanya masih melayani web Vercel. Bot ethol-bot tidak diubah.
- Jangan mengganti source Vercel ke root project Next.js/Vinext: gateway sengaja diterbitkan dari deploy/vercel-gateway.
- Untuk Branding Google, gunakan /about, /privacy, /terms pada alamat Vercel. Callback OAuth helper tetap http://127.0.0.1:8977/google-drive/callback.
- Google OAuth Testing yang belum dipindah In production tetap memiliki keterbatasan token Testing. Ikuti HOSTING.md untuk menyelesaikannya.

## Status

16 November 2026: backend Cloudflare diterbitkan ulang dengan layout kolom Nama / NRP pada cover kelompok dan izin origin kedua domain baru. Vercel CLI memverifikasi keduanya sebagai configured-correctly tanpa konflik DNS. DNS tetap dikelola IDWebHost: A domain utama 216.198.79.1 dan CNAME www ke 00b49aa8b1fb6d63.vercel-dns-017.com. Sertifikat untuk domain utama diterbitkan setelah ditemukan hanya www yang memiliki sertifikat. HTTPS domain utama mengembalikan redirect 308 ke www; /login di www mengembalikan 200, dan validasi API dari origin www merespons 400 untuk NRP yang sengaja tidak valid. Berkas UI pada domain baru memiliki SHA-256 yang sama dengan build lokal. Login memakai akun mahasiswa belum diuji dalam pemeriksaan ini.

1 November 2026: Vercel mengembalikan READY dan memasang domain tekkomc.vercel.app. Deployment pertama otomatis menjadi produksi oleh Vercel. TypeScript dan build Cloudflare berhasil. Belum dilakukan uji login/upload dari browser pada alamat Vercel.

Referensi: https://vercel.com/docs/routing/rewrites dan https://vercel.com/docs/limits.

## Routing gateway
Project Settings Vercel wajib memakai Root Directory `deploy/vercel-gateway`, Framework Preset Other, Output Directory `public`, serta Build Command dan Install Command kosong. Pengaturan ini berlaku untuk deploy otomatis dari GitHub; `--cwd` pada deploy CLI sebelumnya tidak mengatur Root Directory deploy Git. Root Directory yang masih `.` membuat push ke `main` menerbitkan folder aplikasi yang salah dan menghasilkan `404 NOT_FOUND`.

Gateway menggunakan routes dengan src /(.*) ke backend /$1 sebelum pencocokan filesystem. Jangan menambahkan public/index.html: file itu bisa mendahului rewrites standar dan menampilkan halaman cadangan. scripts/prepare-vercel.mjs mempertahankan aturan routes ini setiap deployment.
