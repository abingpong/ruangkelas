# Pemulihan password melalui pengurus

Status: disetujui pengguna pada 17 November 2026; lanjut implementasi di workspace saat ini.

## Tujuan

Mahasiswa yang lupa password dapat memulihkan akun dengan bantuan Muhammad Nabil Syah Putra, NRP 3225600080, sesuai data/class-roster.json. NRP dan nama hanya mengidentifikasi akun; keduanya bukan bukti kepemilikan.

## Pendekatan

- Dipilih pengguna: bantuan pengurus melalui akun NRP miliknya sendiri. Tidak memerlukan pengiriman email atau Telegram.
- Telegram: dapat memakai integrasi yang ada, tetapi membutuhkan akun yang sudah terhubung; tidak dipilih.
- Email kampus: memerlukan alamat terverifikasi dan pengiriman email; tidak dipilih.

## Alur mahasiswa

Tombol “Lupa password?” pada halaman login membuka petunjuk menghubungi Muhammad Nabil Syah Putra (NRP 3225600080) secara langsung. Mahasiswa menyampaikan NRP dan diverifikasi pengurus melalui komunikasi pribadi atau pertemuan langsung yang sudah dikenal. Tidak ada kontak, nomor telepon, atau tautan komunikasi yang direka.

Setelah verifikasi, mahasiswa menerima tautan reset secara pribadi dari pengurus, membuka formulir password baru dan konfirmasi, lalu masuk kembali. Tidak ada reset otomatis berdasarkan kecocokan nama/NRP, dan tidak ada pengiriman pesan otomatis.

## Alur pengurus

Pada daftar mahasiswa di Pengelolaan kelas, hanya akun NRP 3225600080 yang juga memiliki peran admin dan sudah mengganti password sementara dapat membuat tautan reset. Pengurus memilih mahasiswa dan mengonfirmasi bahwa identitas sudah diperiksa, lalu menyalin tautan untuk disampaikan sendiri. Akun pengurus sendiri tidak dapat direset melalui fitur ini.

## Keputusan implementasi yang diusulkan

- Gunakan token acak kriptografis, simpan hash saja di D1, berlaku 10 menit dan sekali pakai. Tautan baru menggantikan tautan sebelumnya untuk mahasiswa yang sama.
- Pembuatan tautan tidak mengganti password dan tidak mengakhiri sesi mahasiswa.
- Penukaran token serta perubahan password dilakukan secara atomik. Password baru mengikuti aturan yang ada, berbeda dari password lama dan NRP. Setelah berhasil, cabut semua sesi dan token reset akun tersebut; pengguna masuk kembali secara manual.
- Tautan kedaluwarsa atau sudah dipakai menampilkan pesan umum. Terapkan pembatasan percobaan serta pemeriksaan origin pada endpoint mutasi.
- Gunakan origin publik yang dikonfigurasi untuk membuat tautan; jangan menerima domain dari isian pengguna.
- Jangan muat sumber pihak ketiga pada formulir reset. Lindungi token dari referrer dan cache.
- Migrasi menambah tabel token reset. Perubahan tidak menyentuh password akun yang sudah ada sampai pemilik menukarkan token yang sah.

## Cakupan dan pemeriksaan

Ubah halaman login, daftar mahasiswa pengurus, endpoint pemulihan, formulir reset, skema/migrasi D1, dan dokumentasi. Uji pembatasan akses ke NRP pengurus, validasi password, token kedaluwarsa/sekali pakai, penukaran bersamaan, serta pencabutan sesi. Jalankan pemeriksaan tipe dan pemeriksaan terarah sesuai perubahan.

Deploy dan migrasi produksi belum termasuk; implementasi disiapkan serta diperiksa lokal terlebih dahulu.
