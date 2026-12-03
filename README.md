# Ruang Kelas — D4 Teknik Komputer C
Portal kelas berbasis React, Vinext, Cloudflare Workers, dan D1. Login aplikasi menggunakan NRP dan password, dengan sesi yang disimpan di server. Semua perubahan dan izin diperiksa di server.

## Instal di HP

Buka alamat HTTPS portal kelas, lalu pilih **Instal aplikasi** di halaman login atau di menu **Lainnya**. Setelah terpasang, buka **TKC 25 Sinau** dari layar utama untuk masuk ke kelas dalam jendela aplikasi.

- **Android · Chrome** — Buka menu ⋮, pilih **Instal dan buat pintasan** atau **Tambahkan ke layar utama**, lalu pilih **Instal**.
- **iPhone · Safari** — Pilih **Bagikan** lalu **Tambah ke Layar Utama**. Aktifkan **Buka sebagai App Web** bila tersedia dan ketuk **Tambah**.

Jadwal, tugas, dan materi kelas diakses melalui koneksi internet.

## Penggunaan pertama
1. Buka /login. Akun untuk 28 NRP pada daftar kelas sudah tersedia. Akun baru memakai NRP sebagai password sementara dan wajib menggantinya sebelum masuk dashboard. Password pribadi akun yang sudah ada tidak direset.
2. Akun pengurus yang sudah ada tetap dipertahankan. Nama profil mengikuti daftar kelas dan NRP akun tidak dapat diubah melalui profil.
3. Sebanyak 11 mata kuliah, 7 dosen, dan 11 jadwal Semester 3 diisi dari gambar jadwal pemilik kelas. Periksa melalui Jadwal kuliah. Perubahan selanjutnya dilakukan dari halaman pengurus. Nomor telepon dan email dosen belum diisi.
4. Pilih Pengelolaan kelas > Mata kuliah > Atur PJ, lalu pilih nama mahasiswa dan simpan. Semua mahasiswa kelas dapat menambahkan tugas. PJ mengelola tugas dan modul untuk mata kuliah yang ditanganinya.
5. Mahasiswa menandai tugas selesai secara pribadi. Tanda selesai bukan bukti pengumpulan.

## Pengumpulan tugas
Tugas dapat mencatat cara pengumpulan (melalui PJ, langsung ke dosen, online, atau lainnya) dan bentuk tugas (softfile, hardfile, atau keduanya). Tautan selalu opsional; petunjuk tambahan ditulis di Keterangan. Pilihan ini muncul di daftar/detail tugas dan pengingat Telegram. Tugas lama tetap dapat dibuka dan diedit tanpa mengisi pilihan baru. Data disimpan pada payload tugas yang sudah ada, tanpa migrasi database.

## Pergantian semester
Buat semester baru melalui Pengelolaan kelas. Pilih salin data jika ingin membawa mata kuliah, dosen, dan jadwal dari semester terpilih. PJ pada hasil salinan dikosongkan. Pilih ulang PJ, periksa jadwal, lalu jadikan semester baru aktif. Data lama tetap dapat dipilih sebagai arsip. Tugas, progres, dan modul tidak disalin otomatis.

## Cover maker
Nama anggota kelompok mengikuti template PDF: label Nama pada anggota pertama, titik dua sejajar di tiap baris, dan kolom NRP terpisah di kanan dengan pemisah /. Nama panjang dibungkus sebelum kolom NRP; nama kelompok tetap ditampilkan di atas daftar anggota. Uji renderer: `node --experimental-strip-types --test tests/cover-renderer.test.mjs`.

Template individu dan kelompok menggunakan gambar asli di public/cover-templates. Data diisi pada kedua area abu-abu. Nama/NRP dapat dipilih dari daftar kelas; mata kuliah mengisi dosen dari jadwal. Kelompok mendukung 2-10 anggota tanpa duplikasi. Teks yang terlalu panjang ditolak agar tidak keluar kotak.
Pilih PDF (A4), PNG, atau JPG lalu Unduh cover. Semua format berasal dari canvas pratinjau yang sama. Ekspor dilakukan di browser tanpa mengunggah data cover ke server. PDF berupa gambar satu halaman A4.

## SKEM Template

Menu SKEM Template memakai template PDF asli pada `public/skem/formulir.pdf`. Nama/NRP mengikuti akun. Default program studi adalah D4 Teknik Komputer, departemen Departemen Teknik Informatika dan Komputer, dan verifikator Pak Anom dari data dosen dengan jabatan Dosen Wali. Tanggal pernyataan dihitung ulang saat ekspor dalam WIB; tanggal terbit template dan kolom keputusan/tanggal/TTD verifikator dipertahankan.

TTD mahasiswa berupa PNG transparan, maksimal 2 MB sebelum disesuaikan. Editor memangkas margin dan menyimpan PNG hasil maksimal 256 KB secara privat per akun pada tabel D1 `member_signatures`; TTD juga dapat dikelola melalui Profil saya. Jalankan `npm run db:local` untuk migrasi lokal dan terapkan migrasi 0008 pada hosting saat akan menerbitkan fitur.

Bukti PNG/JPG/PDF hanya diproses di memori browser: maksimal 10 file, 20 halaman, 10 MB per file, dan 40 MB total. Tiap gambar/halaman PDF dipaskan proporsional pada halaman lampiran dan dapat diatur posisi, ukuran, putaran, serta urutannya. Bukti tidak dikirim atau disimpan ke server/localStorage. Draft bertahan saat berpindah menu; unduh PDF sebelum memuat ulang atau menutup tab. Halaman bukti PDF dirender lokal hingga sisi terpanjang 2048 piksel, sementara formulir asli tetap berisi teks/vector.

Bukti dapat diseret langsung di preview dengan mouse atau sentuhan, serta diputar bebas melalui pegangan putar dan slider rotasi 0–359°. Tombol putar tetap menyediakan langkah 90°. Saat bukti difokuskan, tombol panah menggeser 1 poin PDF, atau 10 poin dengan Shift. Posisi dan batas gambar saat diputar menggunakan koordinat yang sama pada preview dan PDF unduhan; gambar tetap di dalam area lampiran. Preview memakai template PDF dengan lapisan bukti interaktif sehingga drag tidak memicu pembuatan ulang PDF.

Setelah mengunduh, mahasiswa tetap meminta persetujuan/TTD Dosen Wali dan mengajukan ke sistem kampus. Pedoman sumber tersedia melalui tombol Pedoman SKEM. Berkas worker, font, CMap, dan WASM PDF.js disiapkan otomatis dari dependensi lokal oleh `scripts/prepare-skem-pdf.mjs` saat dev/build; tidak memakai CDN.

Pengisian dibagi menjadi tab Identitas, Informasi Kegiatan, Verifikator, dan TTD & Lampiran. Isian serta TTD sementara tetap ada saat berganti tab. Pratinjau selalu menyediakan halaman 2 meski belum ada bukti. Tambah halaman lampiran mengulang halaman kedua template; unggahan mengisi halaman kosong yang dipilih, lalu halaman kosong lainnya sebelum menambah halaman baru. Zoom out/in 50–200% dan Pas halaman hanya mengubah tampilan pratinjau, tanpa mengubah ukuran/posisi pada PDF hasil. Input unggah tersembunyi dibatasi di panelnya agar hanya konten aplikasi yang menggulir.

Uji fitur: `node --experimental-strip-types --test tests/skem-*.test.mjs`.

## Modul dan penyimpanan
- PJ dan pengurus dapat mengunggah PDF, PNG, JPG, WebP, TXT, CSV, DOC/DOCX, PPT/PPTX, XLS/XLSX, atau ZIP (maksimal 25 MB per file), atau tetap memakai tautan materi.
- File online disimpan privat di Google Drive milik pengurus dengan folder Ruang Kelas / Semester / Mata Kuliah / Nama file. D1 menyimpan metadata di module_files dan ID folder di drive_folders. Mode lokal tetap mendukung emulator R2.
- PDF, gambar, dan teks memiliki preview di aplikasi. Office dan ZIP dapat diunduh; gunakan versi PDF untuk preview dokumen Office. Preview teks dibatasi 128 KB pertama.
- Semua akses file memerlukan sesi kelas yang aktif. API unggah memeriksa PJ semester/mata kuliah asal dan tujuan; mahasiswa biasa hanya membaca. File lama di Google Drive dipindahkan ke Sampah saat diganti atau modul dihapus.
- Mode lokal memakai emulator R2 di .wrangler/state. Folder ini berisi data lokal, tidak masuk Git, dan perlu dipertahankan agar unggahan lokal tidak hilang. Binding baru memerlukan server dev dimuat ulang.
- Hosting online disiapkan untuk Cloudflare Workers Free + D1 + Google Drive, tanpa aktivasi R2 atau Supabase. Hubungkan OAuth Google sekali lewat npm run drive:connect, lalu ikuti HOSTING.md untuk membuat database, memindahkan data lokal, dan deploy. Alamat deployment dan status koneksi tercatat pada bagian Deployment di bawah.

## Pencarian dan pilihan
Ikon pencarian mencari halaman, tugas, modul, mata kuliah, jadwal, kontak dosen, pengumuman, serta arsip semester. Pengurus juga dapat mencari mahasiswa. Hasil membawa pengguna ke semester dan data terkait. Semua daftar pilihan aplikasi memakai combobox dengan pencarian teks dan navigasi keyboard.

## Pengembangan
- Buka terminal dari folder utama proyek ini yang berisi package.json.
- Gunakan Node.js 22.13 atau lebih baru.
- Paket yang sudah terpasang tersedia di node_modules. Pada komputer baru, jalankan npm run install:ci.
- Jalankan npm run dev untuk menyiapkan database lokal dan membuka server pengembangan. Alamat lokal ditampilkan di terminal.
- Persiapan database dijalankan otomatis sebelum server dimulai; migrasi yang sudah diterapkan tidak diulang.
- Gunakan npm run db:generate setelah mengubah schema database, kemudian npm run db:local untuk menerapkannya secara lokal.
- Gunakan npm run build untuk membuat versi produksi.

Pada Windows PowerShell yang memblokir npm.ps1, gunakan npm.cmd sebagai pengganti npm, misalnya npm.cmd run dev.

Login aplikasi: /login
NRP menjadi identitas login dan tidak boleh duplikat. Password di-hash dengan PBKDF2 SHA-256 dan salt acak. Sesi disimpan sebagai hash token di database; cookie memakai HttpOnly dan SameSite=Lax, serta Secure di HTTPS. Percobaan login dibatasi. Akun uji tidak dibuat di database kelas.
Database menyimpan semester, data kelas, anggota, undangan, dan progres. Jangan simpan data bersama ke localStorage.

## Status
Template cover sudah memakai lampiran pemilik. Kontak dosen yang belum tersedia dapat diisi pengurus. Tidak ada jadwal maupun nomor dosen rekaan. Kontak dosen hanya untuk informasi yang diizinkan dibagikan.

Jadwal awal disimpan di data/semester-3.json dan dimasukkan satu kali oleh lib/initial-schedule.ts. Penanda impor mencegah duplikasi dan menjaga perubahan atau penghapusan yang dilakukan pengurus. Semester lain tetap dikelola melalui Pengelolaan kelas.

Pendaftaran dan login cukup menggunakan NRP dan password yang dibuat sendiri.

Daftar mahasiswa kelas disimpan di data/class-roster.json. File asli berisi nama dan NRP sehingga tidak di-commit (lihat .gitignore); repository hanya memuat contoh dummy data/class-roster.example.json, yang otomatis disalin saat dev/build bila file asli belum ada. Nama akun diisi berdasarkan NRP saat penyediaan akun kelas; akun yang sudah ada disesuaikan satu kali. Dashboard menampilkan nama lengkap, dan cover maker mengambil nama dari profil. NRP berakhiran 77 dan 83 tidak tercantum pada gambar sehingga tidak diberi nama rekaan.


## PJ dan akun kelas
- PJ ditetapkan per mata kuliah pada semester tertentu. Pengurus dapat mengganti PJ kapan saja; hak akses diperiksa ulang di server pada setiap perubahan.
- Semua mahasiswa yang sudah masuk dapat menambahkan tugas untuk mata kuliah di semester yang dipilih.
- PJ dapat mengubah dan menghapus tugas serta mengelola modul mata kuliahnya. Pengurus dapat mengelola seluruh data.
- Pembuatan akun lokal dapat dijalankan ulang dengan node --experimental-strip-types scripts/provision-accounts.mjs. Perintah ini hanya membuat kredensial yang belum ada, dan mempertahankan password pribadi serta peran yang sudah ada.
- Akun sementara hanya dapat mengganti password atau keluar sampai password diganti. Setelah pergantian, sesi lama dicabut.
## Referensi dosen resmi
- data/lecturer-directory.json menyimpan 17 dosen beserta gelar dan 3 staf dari https://tekkom.pens.ac.id/dosen-dan-staff/, diperiksa 1 November 2026.
- Ketujuh nama dosen Semester 3 yang cocok sudah dilengkapi gelarnya di database lokal. ID dosen, nomor kontak, dan hubungan ke jadwal tetap dipertahankan.
- Pembaruan otomatis hanya mencocokkan nama yang dikenal, lalu ditandai satu kali. Perubahan nama manual berikutnya tidak ditimpa saat halaman dimuat ulang. Penyimpanan nama tanpa gelar yang cocok tetap dinormalisasi ke nama resmi.
- Cover maker menawarkan seluruh direktori dosen. Form tambah/edit dosen menyediakan bagian Gunakan nama dari direktori PENS. Staf disimpan sebagai referensi terpisah dan tidak otomatis dianggap sebagai dosen atau asisten kelas.
- Daftar ini adalah salinan referensi yang tersimpan, bukan sinkronisasi langsung. Gelar baru dapat diperbarui pada file referensi dan melalui pengelolaan aplikasi.

## Password dan deadline tugas
- Profil saya menyediakan ganti password: password saat ini, password baru 8-128 karakter yang berbeda dari NRP/password sebelumnya, dan konfirmasi. Server memeriksa password lama, membatasi percobaan, lalu mencabut sesi lain dan membuat sesi baru pada perangkat saat ini.
- Penggantian password sementara pada login pertama tetap memakai halaman terpisah seperti sebelumnya.

### Lupa password melalui pengurus

- Halaman login menyediakan “Lupa password?” dengan petunjuk menghubungi Muhammad Nabil Syah Putra (NRP 3225600080). Nama dan NRP hanya untuk mencari akun, bukan bukti kepemilikan.
- Masuk menggunakan akun tersebut yang memiliki peran admin, buka **Pengelolaan kelas → Mahasiswa terdaftar → Reset password**, verifikasi pemilik melalui chat pribadi yang sudah dikenal atau tatap muka, centang konfirmasi, lalu buat dan salin tautan reset. Sampaikan sendiri melalui komunikasi pribadi. Tidak ada pesan otomatis atau reset akun pengurus sendiri.
- Tautan berlaku 10 menit dan sekali pakai. Pembuatan tautan baru membatalkan tautan sebelumnya. Password dan sesi mahasiswa tetap berlaku sampai tautan berhasil ditukar. Password baru harus berbeda dari NRP dan password lama; setelah berhasil semua sesi lama dicabut dan mahasiswa masuk kembali.
- Token ada dalam fragment URL dan dihapus dari address bar setelah dibaca; database menyimpan hash token. Halaman reset tidak boleh di-refresh sebelum selesai karena token hanya disimpan di memori halaman. Jika perlu, buka kembali tautan asli selama masih berlaku. Perubahan password melalui profil juga membatalkan tautan yang masih beredar.
- Jalankan `npm run db:local` untuk migrasi lokal. Sebelum menerbitkan kode ini ke produksi, terapkan migrasi `0009_password_recovery.sql` menggunakan `npm run hosting:migrate`, kemudian deploy. Alamat tautan memakai origin HTTPS dalam `CLASS_PUBLIC_ORIGINS` (origin localhost hanya untuk pengembangan).
- Tugas aktif hanya ditampilkan selama deadline belum tercapai (deadline > waktu saat ini). Tugas tanpa deadline tetap muncul. Dashboard, jumlah tugas, daftar tugas, dan pencarian menggunakan aturan yang sama.
- Timer memperbarui tampilan saat deadline tiba; perpindahan kembali ke tab juga mengecek ulang. Tidak perlu memuat ulang halaman secara manual.
- Data dan tanda selesai tidak dihapus dari database. Pengurus dan PJ terkait dapat melihat tugas lama melalui filter Kedaluwarsa lalu memperpanjang deadline; tugas kembali aktif setelah disimpan dengan deadline mendatang.
- Server menolak perubahan tanda selesai setelah deadline berakhir.

## Upload Google Drive dan hosting
Lihat [HOSTING.md](HOSTING.md) untuk izin Google, perintah deployment, kuota, dan backup. Upload dilakukan PJ dari web; nama semester/mata kuliah berasal dari database. Koneksi memakai izin drive.file dan kredensial tetap di server.

## Deployment 1 November 2026
Web sudah diterbitkan di https://kelas.nabilsyahputra911.workers.dev menggunakan Workers Free, D1 webkelas-d4tk-c, dan Google Drive privat. Seluruh migrasi sampai 0006 serta data kelas lokal sudah dipindahkan. Akun dan password yang sudah ada dipertahankan; sesi lokal tidak dibawa.
Halaman publik: /about, /privacy, dan /terms, untuk informasi aplikasi dan Branding Google. OAuth Google masih Testing saat deployment pertama; setelah Branding selesai dan status In production, jalankan drive:connect kembali lalu hosting:deploy agar Worker menggunakan token baru.

## Alamat Vercel
Alamat utama kelas: https://tekkomc.vercel.app. Vercel meneruskan web ke backend Cloudflare yang sama, sehingga data tidak dipindahkan atau disalin. Lihat [VERCEL.md](VERCEL.md) untuk arsitektur, pembaruan, dan batas proxy. Pengguna perlu masuk ulang pada alamat baru.

### Alamat setiap menu

Semua menu dapat dibuka langsung pada domain Cloudflare `https://kelas.nabilsyahputra911.workers.dev` maupun Vercel `https://tekkomc.vercel.app`:

| Menu | Path |
| --- | --- |
| Dashboard | `/` |
| Tugas | `/tasks` |
| Modul | `/modules` |
| Jadwal | `/schedule` |
| Kontak dosen | `/lecturers` |
| Template Cover | `/cover` |
| SKEM Template | `/skem` |
| Monitoring SKEM | `/skem-monitor` |
| Profil saya | `/profile` |
| Pengelolaan kelas (pengurus) | `/admin` |

Tautan langsung mempertahankan halaman tujuan melalui login dan penggantian password sementara. Parameter `next` hanya menerima path menu kelas. Pergantian menu memperbarui URL dan mendukung Back/Forward tanpa menghapus draft SKEM; memuat ulang halaman tetap menghapus draft sesuai perilaku editor. Path yang tidak dikenal mengembalikan 404.

## TKC 25 Sinau: akses kelas dan filter materi
- Login tanpa tautan pendaftaran atau kebijakan; /signup mengarah ke /login dan API register mengembalikan 403.
- Login serta seluruh sesi wajib memiliki NRP pada data/class-roster.json. Akun di luar daftar tidak dapat memakai dashboard/API/file, termasuk jika sebelumnya memiliki sesi. Data akun tidak dihapus. Untuk perubahan anggota kelas, perbarui daftar resmi dan sediakan akun lewat pengelola.
- Daftar tugas dan modul menyediakan tombol filter per mata kuliah, dengan pilihan Semua mata kuliah. Pada HP, tombol tersusun dua baris dan dapat digeser horizontal; pilihan aktif ditandai warna biru. Filter dapat digabung dengan pencarian serta status tugas. Pilihan terpisah per halaman/semester dan direset setelah menyimpan materi baru agar hasilnya terlihat.

## Foto dosen
17 foto resmi dari https://tekkom.pens.ac.id/dosen-dan-staff/ disimpan di public/lecturer-photos. Sumber masing-masing foto tercatat di data/lecturer-directory.json (photoSourceUrl dan photoCheckedAt). API mencocokkan nama/gelar dosen dengan direktori saat menampilkan kontak; tidak perlu migrasi database atau mengunggah ulang foto ketika ganti semester. Foto dimuat lazy, berukuran tetap, dan kembali ke inisial jika tidak tersedia.

## Baris judul cover
Enter pada judul dipertahankan sebagai baris baru, termasuk baris kosong. Setiap baris tetap dibungkus jika terlalu panjang dan ukuran font menyesuaikan kotak template. Preview, PDF, PNG, dan JPG memakai renderer canvas yang sama untuk cover individu maupun kelompok.

## Gerakan antarmuka
Perpindahan halaman, hasil filter, dialog, menu ponsel, dan notifikasi memakai transisi singkat. Dialog tetap terpasang selama animasi penutupan 150 ms; membuka dialog baru membatalkan penutupan sebelumnya. Indikator navigasi mengelompokkan pengukuran resize lewat requestAnimationFrame. Pada HP, latar modal tanpa blur mengurangi biaya render. Preferensi reduced motion menonaktifkan animasi CSS, pergerakan indikator, dan animasi penutupan.

## Pengingat tugas dan Telegram
- Lonceng membuka notifikasi deadline H-3 (72 jam), H-1 (24 jam), dan saat deadline, ditampilkan dalam WIB. Pengingat web tidak menampilkan tugas yang sudah ditandai selesai. Pengumuman kelas tetap tersedia.
- Bot @TeknikKomputerC_Bot mengirim hanya ke chat pribadi mahasiswa yang mengaktifkannya. Mahasiswa masuk ke web, membuka lonceng, memilih Aktifkan pengingat Telegram, lalu membuka bot dan menekan Start. Akun diikat lewat tautan sekali pakai; pengguna Telegram yang belum terhubung hanya menerima petunjuk, bukan data tugas. Tugas yang ditandai selesai oleh mahasiswa tersebut tidak dikirim. Pengiriman grup tidak digunakan lagi.
- Cron memeriksa setiap menit. Telegram/jaringan/antrian dapat menunda pengiriman; ini bukan alarm yang dijamin tepat per detik. Pengingat deadline memiliki jendela pemulihan 15 menit. Satu pesan per chat per pemeriksaan mencegah banjir pesan.
- Catatan pengiriman memakai akun penerima, tugas, timestamp deadline, dan tahap; perubahan deadline menghasilkan jadwal baru. Tahap yang sudah terlewat tidak dikirim sekaligus. Retry mengikuti pembatasan Telegram, maksimal 5 percobaan per tahap. Lease database mencegah cron bersamaan mengirim tahap yang sama. Kegagalan setelah Telegram menerima pesan tetapi sebelum database menyimpan hasil masih dapat menyebabkan duplikasi saat retry.
- Persiapan: simpan TELEGRAM_BOT_TOKEN di .cloudflare/secrets.json, jalankan npm run telegram:prepare, npm run hosting:migrate, npm run hosting:deploy, lalu npm run telegram:activate. Semua kredensial tetap di konfigurasi privat/server. npm run telegram:status memeriksa webhook tanpa menampilkan token.
- Tautan aktivasi berlaku 10 menit dan sekali pakai. Satu akun web memiliki satu chat Telegram pribadi. Semua mahasiswa kelas dengan akun aktif dapat berlangganan tanpa akses pengurus; akun luar kelas dan akun yang belum mengganti password sementara tidak dapat mengaktifkan.
- /stop di chat pribadi atau Nonaktifkan pengingat di web menghentikan pengiriman. /start mengaktifkan kembali akun yang sebelumnya terhubung. Bot yang diblokir otomatis dinonaktifkan. Webhook diverifikasi memakai secret Telegram. Link penghubung kedaluwarsa dan log pengiriman berumur lebih dari 30 hari dibersihkan setiap hari.

## Pesan bot dan cek status
Pesan bot menggunakan sapaan interaktif dan emoji. Menu chat pribadi menyediakan /start, /status, dan /stop. /status menampilkan status aktif/jeda, jumlah tugas aktif yang belum selesai, jumlah tugas dalam jendela pengingat, dan deadline terdekat tanpa mengubah langganan. Tombol Cek status di web mengirim pesan tersebut ke chat milik pengguna; memuat panel biasa memakai GET tanpa mengirim pesan. Akun yang belum terhubung diberi petunjuk aktivasi, dan permintaan cek status dari web dibatasi 3 kali per menit. Menu bot dapat diperbarui dengan node scripts/connect-telegram.mjs commands.

## Pemberitahuan unggahan SKEM baru
Setiap PDF SKEM yang berhasil dikirim lewat `/api/skem/upload` memicu pesan bot ke chat pribadi pengelola (default NRP 3225600080), berisi nama, NRP, nama berkas, waktu WIB, dan tombol ke berkas Drive. Penerima dapat diganti melalui variabel `SKEM_UPLOAD_NOTIFY_NRP` (beberapa NRP dipisah koma). Pengelola harus sudah mengaktifkan pengingat Telegram dari lonceng web; kegagalan kirim tidak menggagalkan unggahan. PDF yang dimasukkan langsung ke Drive tanpa melalui web belum terdeteksi.
