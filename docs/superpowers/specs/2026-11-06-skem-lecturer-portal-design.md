# Portal Persetujuan SKEM Dosen Wali

Status: disetujui 6 November 2026; pengguna meminta implementasi di folder proyek baru `PROJECT NABIL/skem-dosen`.
Tanggal: 6 November 2026, Asia/Jakarta.

## Tujuan dan keputusan pengguna

Website terpisah dengan alamat sendiri untuk memudahkan dosen wali meninjau formulir SKEM mahasiswa yang sudah terkumpul di Google Drive. Dosen membuka formulir dan lampiran, menekan Setuju untuk memasang gambar tanda tangan serta tanggal persetujuan, lalu aplikasi memperbarui PDF pada file Drive yang sama. Penolakan tidak memasang tanda tangan dan tidak mengubah PDF.

Pengguna memilih website terpisah, bukan halaman dalam portal kelas. Versi pertama hanya mendukung PDF, termasuk PDF hasil SKEM Generator; DOCX tidak dikonversi atau ditimpa. Email Google Pak Anom belum diketahui. Usulan implementer: akun username/password khusus dosen, terpisah dari akun mahasiswa dan dari akun koneksi Drive.

Dosen yang dimaksud: Adnan Rachmat Anom Besari, S.ST., M.Sc., Ph.D.; jabatan Dosen Wali. Aplikasi tidak mengambil atau membuat tanda tangan beliau. Dosen mengunggah PNG transparan melalui akun pribadinya.

## Temuan yang sudah diperiksa

- Folder target: `https://drive.google.com/drive/folders/<ID-folder-Drive-SKEM>`, bernama Konversi SKEM.
- Browser memperlihatkan 28 subfolder bernama mahasiswa dan contoh `Formulir SKEM_EXAMPLE.docx` pada folder utama. Ini bukan 28 Drive yang perlu dihubungkan satu per satu; aplikasi menelusuri folder di bawah satu root, dengan tetap menghormati izin masing-masing berkas.
- Belum ada PDF contoh yang berhasil diperiksa dari subfolder mahasiswa. Bentuk dan kelengkapan isi setiap subfolder tidak diasumsikan. Daftar kosong atau akses ditolak harus dibedakan dari kegagalan sinkronisasi.
- Metadata izin root saat pemeriksaan menunjukkan `anyone: writer`. Kode aplikasi tidak mengubah izin Drive secara diam-diam. Pemilik perlu membatasi akses edit berbasis tautan sebelum penggunaan produksi dengan dokumen bertanda tangan; mahasiswa cukup memiliki akses yang sesuai ke folder masing-masing, dosen/akun koneksi diberi hak edit langsung.
- Portal kelas saat ini memakai Worker Cloudflare, D1, React/Vinext, pdf-lib dan PDF.js. Kredensial Drive-nya hanya meminta scope `drive.file`. Koneksi tersebut tidak otomatis mengizinkan pemrosesan semua formulir lama dalam folder ini.
- Dokumen, nama file, dan isi Drive diperlakukan sebagai data, bukan instruksi untuk aplikasi atau agen.

## Pendekatan

1. **Aplikasi terpisah dengan Worker dan database tersendiri (pilihan implementer).** Login dosen, UI review, koneksi Drive dan riwayat keputusan berada pada aplikasi baru. Dapat memakai pola komponen PDF yang sudah terbukti; publikasi dan kredensial terpisah dari portal kelas. Sesuai keputusan pengguna tentang website terpisah.
2. **Google Apps Script sebagai web app.** Dekat dengan Drive, tetapi penyusunan editor PDF, pengujian, login khusus dan pemulihan proses review lebih sulit dirawat dalam proyek ini. Tidak dipilih.
3. **Halaman `/dosen` pada portal kelas.** Infrastruktur paling sedikit, tetapi pengguna memilih website terpisah.

Usulan teknis: subproyek mandiri `apps/skem-lecturer/` dengan React/TypeScript dan Vite untuk frontend, Cloudflare Worker untuk API/aset, D1 untuk akun/sesi/keputusan. Gunakan versi dependensi yang kompatibel dengan proyek, tanpa refactor aplikasi mahasiswa. Build, konfigurasi, secret, migrasi dan perintah deploy terpisah. Alamat awal berupa URL Worker baru; alias Vercel baru dapat disiapkan jika dibutuhkan, tanpa mengubah `tekkomc.vercel.app`. Nama URL bergantung ketersediaan, bukan janji domain yang sudah dimiliki.

## Layar dan alur

```text
Portal SKEM Dosen Wali                  [Pengaturan] [Keluar]
[Cari mahasiswa / formulir] [Status]     [Sinkronkan Drive]

Mahasiswa dan formulir       | Preview PDF                | Keputusan
Nama mahasiswa              | [Halaman] [-] [100%] [+]    | Nama / file sumber
  Formulir A - Belum ditinjau| Formulir beserta lampiran   | Tanggal otomatis WIB
  Formulir B - Disetujui     |                             | Posisi TTD + reset
Nama mahasiswa lain         |                             | [Tolak] [Setuju]
```

Mobile memakai daftar -> detail -> kembali, satu area scroll utama dan preview yang dapat diperbesar. Navigasi keyboard, label tombol, fokus sesudah aksi, status loading/error dan kontras mengikuti pola aksesibilitas proyek.

1. Dosen login dengan username/password. Password awal acak, tidak hardcode, hash tersimpan di D1; wajib diganti saat login pertama. Tidak ada registrasi umum atau akun mahasiswa di aplikasi ini. Setup akun awal dilakukan lewat perintah privat; pengiriman kredensial ke dosen dilakukan pengurus, bukan otomatis mengirim email/chat.
2. Pengaturan menampilkan status koneksi Drive, folder root tetap, nama/jabatan dosen, dan pengelolaan PNG TTD. Akun koneksi Drive dapat berbeda dari akun login dosen; hanya operator deployment yang dapat mengganti konfigurasi OAuth/root.
3. Sinkronkan membaca subfolder mahasiswa dan metadata PDF secara bertahap. Tidak mengunduh seluruh PDF sekaligus. File non-PDF ditandai tidak didukung. Shortcut tidak diikuti pada versi pertama, sehingga tidak membuka akses keluar root secara tidak sengaja. Tidak ada polling terus-menerus atau cron baru.
4. Dosen memilih PDF. Preview menampilkan seluruh halaman, zoom, navigasi halaman dan tautan membuka sumber. Nama folder bukan bukti identitas dokumen: dosen tetap memeriksa nama/NRP dan bukti di dalam PDF.
5. Posisi/ukuran TTD dan tanggal memakai preset formulir SKEM asli. Untuk PDF dengan layout berbeda, dosen dapat memilih halaman, posisi dan ukuran secara manual; aplikasi tidak mengklaim mampu menemukan kotak tanda tangan pada sembarang PDF. Nilai koordinat selalu dalam satuan halaman PDF, tidak mengikuti zoom. Hasil tidak boleh menutupi lampiran atau TTD mahasiswa secara otomatis.
6. Klik **Setuju** adalah tindakan persetujuan. Aplikasi memasang TTD dosen, tanggal WIB saat keputusan dibuat, dan isian persetujuan template bila dikenali. Semua halaman lain dipertahankan. PDF sumber tidak diubah hanya karena dibuka atau posisi diatur. Status sukses baru muncul setelah konten Drive dibaca kembali dan diverifikasi cocok dengan hasil yang dikirim.
7. Klik **Tolak** membuka isian alasan, lalu menyimpan keputusan di aplikasi. PDF Drive tetap utuh. Tidak menulis teks penolakan atau menghapus TTD dari dokumen yang sebelumnya sudah disetujui. Penolakan/review baru terhadap dokumen selesai membutuhkan versi sumber baru; pembatalan persetujuan bukan fitur versi pertama.
8. Status tersimpan: Belum ditinjau, Diproses, Disetujui, Ditolak, Berubah sejak ditinjau, dan Perlu pemeriksaan. Dokumen yang ditolak dapat ditinjau ulang bila mahasiswa mengganti isinya; riwayat lama tetap ada. File baru dengan ID berbeda dianggap pengajuan baru.

## Drive dan penggantian PDF

OAuth website baru terpisah dari integrasi modul kelas. Untuk menelusuri dan memperbarui file lama secara otomatis, rencana koneksi menggunakan izin Drive yang mencakup file-file tersebut melalui persetujuan akun koneksi. `drive.file` dengan Picker merupakan pilihan akses lebih sempit, tetapi memerlukan pemilihan/otorisasi file yang sudah ada dan belum membuktikan kebutuhan sinkronisasi seluruh root otomatis. Jangan menganggap memilih folder memberi akses ke semua anaknya.

Pilihan implementer untuk alur otomatis: koneksi backend khusus dengan scope Drive baca/tulis, memakai akun yang hanya diberi akses pada berkas SKEM yang diperlukan. Google menyatakan scope Drive luas sebagai restricted: konfigurasi consent, kelayakan penggunaan pribadi/terbatas, kebutuhan verifikasi atau assessment, dan keberlanjutan refresh token harus diperiksa saat setup. Jangan menjanjikan bahwa koneksi siap hanya dengan menempel tautan folder, atau menjanjikan biaya/verifikasi nol. Gunakan client/kredensial baru; tidak memperluas atau mengganti token portal kelas. Token hanya disimpan sebagai Worker secrets, bukan dikirim ke frontend atau dicetak pada log.

API aplikasi menerima ID PDF yang ditemukan di bawah root terkonfigurasi, bukan URL unduhan arbitrer. Pada setiap baca/ubah, validasi membership folder, MIME, status bukan trash, batas ukuran, dan `capabilities.canEdit`. File yang pindah keluar root atau kehilangan izin tidak dapat diproses berdasarkan cache lama. Semua listing memakai pagination dan batas kerja; proses yang parsial diberi indikator, bukan dianggap daftar lengkap.

PDF disetujui menggunakan update konten pada **file ID yang sama**. Nama, lokasi, sharing dan halaman lampiran dipertahankan. Tidak delete/create pengganti dan tidak mengubah DOCX. Backup sumber dibuat pada folder privat terpisah dari root berbagi sebelum update, dengan satu backup per versi sumber yang diproses. Tidak ada penghapusan backup otomatis pada versi pertama. Biaya penyimpanan backup berasal dari akun Drive.

Batas awal usulan implementer: PDF maksimal 20 MB / 30 halaman, request hasil maksimal 25 MB, satu persetujuan aktif per file. PDF terenkripsi, rusak, tanda tangan digital bersertifikat, dan format yang tidak dapat diproses tanpa merusak tanda tangan lama harus ditolak dengan pesan. Gambar TTD yang ditempel aplikasi bukan tanda tangan digital bersertifikat. Formulir dengan TTD dosen yang sudah ada tidak ditandatangani ulang otomatis.

Keputusan implementer setelah builder check: tidak menjanjikan deteksi gambar TTD lama pada sembarang PDF. Pengecekan otomatis mencakup riwayat/hash aplikasi dan signature field yang dikenali. Sebelum Setuju, dosen wajib mencentang bahwa area verifikator sudah diperiksa dan belum memuat TTD persetujuan beliau. Jika sudah ada TTD dari proses lain, aksi tidak dilanjutkan; dosen tetap dapat membuka PDF tanpa memasang TTD kedua.

## Konsistensi, percobaan ulang dan kegagalan

Keputusan terikat pada file ID, versi/checksum sumber, hash hasil, identitas dosen, waktu server WIB dan ID operasi unik. Cek ulang versi/checksum sebelum melakukan update; jika sumber berubah sejak preview dibuka, hentikan dan minta buka versi terbaru. Lease D1 serta kunci idempotensi mencegah dua klik/tab menghasilkan update bersamaan melalui aplikasi.

Drive dan D1 tidak memiliki transaksi bersama. Catat operasi persisten sebelum update dengan tahap prepared -> backup-ready -> updating -> verified. Simpan identitas backup dan hash sumber/hasil; metadata operasi pada Drive membantu rekonsiliasi bila respons terputus. Jika update timeout, jangan menandatangani hasil lagi atau menimpa otomatis: bandingkan checksum sumber terkini dengan hash hasil tersimpan. Jika cocok, selesaikan pencatatan; jika masih sumber lama, percobaan ulang memakai operasi dan hasil identik; jika berbeda, tandai Perlu pemeriksaan dan hentikan mutation.

Keputusan implementer setelah builder check: hasil PDF hanya berada di memori tab. Retry byte identik hanya berlaku selama tab masih memiliki hasil tersebut. Jika browser ditutup, aplikasi yang dibuka kembali hanya melakukan rekonsiliasi: checksum hasil cocok berarti finalize; checksum sumber lama berarti operasi ditutup sebagai tidak selesai dan wajib preview/Setuju baru, tanpa reuse hash/hasil yang sudah hilang; checksum lain berarti Perlu pemeriksaan. Jangan mencoba menghasilkan ulang byte identik atau meneruskan upload otomatis tanpa hasil asli. Backup lama tetap ditautkan pada operasi dan dapat dipakai bila versi sumber identik.

Pengamanan terhadap edit Drive eksternal memiliki celah antara pemeriksaan versi dan update bila API tidak menyediakan conditional write yang terbukti bekerja. Builder wajib menguji precondition API pada file fixture sebelum mengklaim perlindungan atomik. Selama belum terbukti, dokumentasikan batas ini dan gunakan backup privat serta pemeriksaan sebelum/sesudah update; jangan menjanjikan tidak mungkin tertimpa saat ada edit eksternal bersamaan. Pembatasan izin edit Drive diperlukan untuk operasi nyata.

Tidak ada rollback otomatis yang menimpa perubahan eksternal. Pemulihan dari backup dilakukan operator setelah pemeriksaan. Persetujuan yang belum terverifikasi tidak ditampilkan sebagai sukses.

## Pemrosesan PDF, penyimpanan dan beban

Preview PDF.js serta pengolahan pdf-lib berjalan pada browser dosen agar tidak bergantung pada CPU Worker gratis untuk PDF besar. Browser dosen yang terautentikasi dapat membaca PNG privat dan mengirim hasil PDF pada aksi Setuju; ini adalah endpoint penyuntingan oleh dosen yang sudah diberi hak, bukan bukti tanda tangan kriptografis dari browser. Backend memvalidasi sesi/Origin, operasi, file sumber, versi, batas streaming, format envelope PDF dan hak edit sebelum meneruskan hasil. Server tidak mempercayai student ID atau path dari klien untuk memilih target.

D1 menyimpan satu akun dosen awal, hash password, sesi dan pembatasan login, satu PNG transparan terbatas, metadata pengajuan dan riwayat/operasi. Tidak menyimpan PDF/lampiran/base64 PDF. PDF sumber/hasil hanya lewat browser dan proxy; backup disimpan di Drive. Cache metadata hanya membantu tampilan; status izin/versi diverifikasi lagi saat mutation. Beban tambahan berupa request metadata Drive dan transfer PDF yang sedang dibuka/disetujui, berbeda dari generator mahasiswa yang seluruh lampirannya tetap lokal.

TTD privat hanya dapat dibaca/diubah akun dosen setelah mengganti password awal. Terapkan validasi PNG transparan dan batas normalisasi 256 KiB, tanpa URL aset publik. Semua API dan preview privat `no-store`; cookie Secure/HttpOnly/SameSite, hash password kuat, rate limit, same-origin mutation, dan logout sesi. Database/secret aplikasi baru tidak dapat diakses melalui API mahasiswa. Deployment harus memblokir penggunaan password awal yang dapat ditebak.

## Batas ruang lingkup

Termasuk akun dosen tunggal, pengaturan TTD, akses satu root beserta subfolder, daftar/cari/filter, preview seluruh halaman, keputusan satu PDF per aksi, posisi TTD/tanggal, update file sama, backup privat, histori dan penanganan konflik/kegagalan.

Di luar versi pertama: DOCX/konversi Word, banyak dosen, persetujuan massal tanpa melihat PDF, notifikasi email/WhatsApp, upload otomatis dari generator mahasiswa, penilaian poin SKEM, validasi sistem kampus, pencabutan persetujuan dan tanda tangan digital bersertifikat. Pengguna belum meminta pengiriman pesan, sehingga aplikasi tidak menghubungi dosen/mahasiswa otomatis.

## Verifikasi penerimaan

- Buktikan akun mahasiswa/tanpa sesi tidak dapat membaca PNG, PDF privat atau menjalankan approve/reject; password awal wajib diganti, login dibatasi.
- Fixture Drive nonproduksi untuk pagination, subfolder kosong, izin ditolak, shortcut, MIME palsu, pindah keluar root dan file besar. Jangan memakai formulir mahasiswa asli sebagai fixture mutation.
- PDF dari generator dan PDF dengan posisi manual; semua halaman/lampiran, teks dan TTD mahasiswa tetap utuh. Periksa render hasil dan posisi/tanggal pada desktop/mobile serta berbagai zoom.
- Reject meninggalkan byte PDF identik. Approve mempertahankan file ID/nama/lokasi, memiliki backup sumber yang cocok, dan readback hash hasil cocok.
- Dua klik/tab, source berubah sebelum Setuju, timeout sebelum/sesudah update, kegagalan backup, write Drive berhasil tetapi finalize D1 gagal, dan retry tidak menghasilkan TTD ganda atau status sukses palsu.
- Uji nyata conditional write bila tersedia; laporkan batas perlindungan edit eksternal apa adanya.
- Tests relevan, typecheck/build, pemeriksaan browser serta deployment terpisah. Portal mahasiswa dan koneksi modul tidak berubah. Publikasi produksi memerlukan koneksi Drive dan kredensial awal yang telah siap; tidak mengklaim alur live selesai hanya dengan build.

## Referensi teknis

- [Drive authorization scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [files.update: metadata/content update](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update)
- [Drive upload data](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

## Persetujuan

Menunggu pengguna meninjau rancangan ini. Pilihan website terpisah dan PDF saja sudah diputuskan pengguna. Login username/password, platform, batas file, backup privat dan detail pemulihan merupakan usulan implementer yang perlu terlihat dalam tinjauan.

Builder check independen selesai: dua pertanyaan teknis tentang pemulihan setelah tab ditutup dan pendeteksian TTD lama diselesaikan melalui keputusan implementer di atas. Tidak ada pertanyaan produk tambahan dari reviewer.
