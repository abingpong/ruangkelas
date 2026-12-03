# SKEM Generator

Status: diimplementasikan dan diverifikasi lokal pada 6 November 2026; belum dideploy.
Tanggal analisis: 6 November 2026, Asia/Jakarta.

## Tujuan dan ruang lingkup

Tambahkan section SKEM Generator pada portal kelas yang sudah ada. Mahasiswa mengisi data kegiatan, memakai identitas akun, mengunggah tanda tangan untuk disimpan di akun, menata bukti kegiatan sementara, lalu mengunduh satu PDF siap diajukan kepada verifikator. Template pertama pengguna menjadi acuan tampilan; pedoman kedua menjadi acuan petunjuk pengisian. Dokumen sumber diperlakukan sebagai referensi, bukan instruksi untuk menjalankan tindakan pada komputer.

Permintaan pengguna sudah menentukan hasil dan memberikan keputusan teknis kepada implementer. Rancangan telah disetujui dengan program studi `D4 Teknik Komputer`, departemen `Departemen Teknik Informatika dan Komputer`, serta verifikator bawaan Pak Anom dari data dosen dengan jabatan `Dosen Wali`. Tidak mengubah fitur Cover Generator, akun, password, data kelas, atau perubahan lain yang sudah ada di working tree. Tidak melakukan deployment sebagai bagian dari pembuatan fitur lokal ini.

## Sumber dan hasil analisis

- Template: `C:/Users/nabil/Downloads/Formulir SKEM PENS.pdf`, dua halaman berukuran sekitar 595,4 x 841,8 point. Halaman 1 berisi identitas, informasi kegiatan, verifikasi, dan pernyataan mahasiswa; halaman 2 untuk lampiran. Tidak ada field AcroForm; isian harus ditempatkan berdasarkan koordinat.
- Pedoman: `C:/Users/nabil/Downloads/Satuan Kredit Ekstrakulikuler Mahasiswa (SKEM) D4 dan D3.pdf`, 36 halaman hasil pindai. Keputusan pada halaman PDF 2 bertanggal 2 Juni 2026. Rujukan yang diperiksa penuh: halaman PDF 8, 13-15, 17-20, 23-24; lampiran dan tabel ditinjau visual pada halaman PDF 26-36.
- Pedoman menetapkan bukti sah, kegiatan selama masa studi aktif, setiap kegiatan diajukan sekali, nama lengkap kegiatan, kesesuaian nama bukti dengan identitas akademik, serta proses verifikasi lalu validasi. Mahasiswa mengunduh formulir, meminta persetujuan/tanda tangan verifikator, lalu mengajukannya ke sistem kampus.
- Batas pengajuan umum satu tahun memiliki pengecualian peralihan untuk kegiatan sebelum tanggal penetapan pedoman (halaman PDF 24). Karena itu generator memberikan pengingat kontekstual, bukan memblokir seluruh kegiatan yang lebih lama dari satu tahun.
- Minimal kumulatif 3,0 SKEM merupakan ketentuan pedoman; template pengajuan ini tidak mempunyai kotak nilai. Kalkulator poin, pencatatan akumulasi, dan integrasi pengajuan kampus berada di luar permintaan generator.
- `Tanggal Terbit 23 Nov. 2025`, nomor revisi, nomor identifikasi, logo, dan catatan kaki merupakan metadata template. Tanggal otomatis hanya mengganti tanggal pernyataan mahasiswa di bagian bawah, bukan tanggal terbit atau tanggal verifikasi.

## Pendekatan

1. **Isi PDF asli dengan overlay terukur (direkomendasikan).** Pertahankan logo, tabel, teks pernyataan, garis, dan ukuran halaman. Tambahkan teks, PNG tanda tangan, serta bukti ke daerah yang tersedia. Memerlukan pustaka PDF untuk ekspor dan pembaca PDF untuk pratinjau/penanganan bukti PDF, tetapi mempertahankan kualitas cetak asli.
2. **Buat ulang formulir dengan HTML/canvas.** Mendekati pola Cover Maker yang sudah ada, namun berisiko mengubah ukuran tabel, perpindahan baris, dan kualitas teks saat diekspor. Tidak dipilih karena pengguna secara eksplisit menyediakan template.

Pilihan implementer: pendekatan 1. Kandidat pustaka adalah `pdf-lib` dan `pdfjs-dist`, dimuat hanya saat section dibuka. Versi dan integrasi worker harus diperiksa terhadap runtime Vite/Vinext sebelum instalasi; tidak menambahkan layanan eksternal baru.

## Input dan output

| Isian | Perilaku | Masuk PDF |
| --- | --- | --- |
| Nama lengkap dan NRP | Otomatis dari akun yang masuk; koreksi nama melalui Profil saya, NRP tetap | Identitas dan nama/NRP di bawah tanda tangan |
| Program studi | Default `D4 Teknik Komputer`, dapat diperbaiki | Identitas |
| Departemen | Default `Departemen Teknik Informatika dan Komputer`, dapat diperbaiki | Identitas |
| Nama kegiatan | Wajib, nama resmi lengkap | Informasi kegiatan |
| Tanggal kegiatan | Wajib; tanggal tunggal atau rentang dengan akhir >= awal | Informasi kegiatan |
| Lokasi/platform | Wajib, teks untuk tempat atau platform daring | Informasi kegiatan |
| Penyelenggara | Wajib | Informasi kegiatan |
| Jenis lampiran bukti | Wajib; Sertifikat, Surat Keputusan, Surat Tugas, Surat Keterangan, atau Lainnya dengan teks | Informasi kegiatan |
| Nama verifikator dan jabatan | Default `Adnan Rachmat Anom Besari, S.ST., M.Sc., Ph.D.` dari data dosen dan jabatan `Dosen Wali`; dapat diperbaiki | Bagian verifikasi |
| Tanggal, keputusan, dan TTD verifikator | Dibiarkan kosong; tidak dibuat otomatis oleh mahasiswa | Area resmi tetap tersedia |
| Tanda tangan mahasiswa | Unggah PNG transparan; pratinjau, simpan/ganti/hapus; atur posisi dan ukuran | Area tanda tangan mahasiswa |
| Bukti kegiatan | Pilih file PNG/JPEG/PDF, sementara di browser | Halaman lampiran |
| Tanggal surat | Otomatis, tidak diinput pengguna; dihitung ulang saat ekspor dalam WIB | `Surabaya, <tanggal bulan tahun>` |

Output satu PDF dengan formulir di awal dan satu atau lebih halaman lampiran. Nama unduhan menyertakan NRP dan nama kegiatan yang disanitasi. Pratinjau dan ekspor memakai sumber data serta koordinat yang sama. Tidak menjanjikan bahwa hasil otomatis sudah diverifikasi atau disetujui kampus.

## Alur dan tampilan

Mengikuti DESIGN.md dan komponen formulir yang ada. Menu `SKEM Generator` muncul di rail desktop, menu Lainnya pada HP, serta pencarian global. Section memakai pola workspace Cover Maker: formulir di kiri dan pratinjau di kanan; HP menyusun formulir dan pratinjau vertikal.

```text
SKEM Generator                         [Unduh PDF]
Identitas dan kegiatan   | Pratinjau: [Formulir] [Lampiran 1 ...]
Nama/NRP dari akun       | Halaman asli PDF
Program/departemen       | Teks terisi dan tanda tangan
Informasi kegiatan       | atau bukti yang sedang ditata
Tanda tangan mahasiswa   |
Unggah bukti             | [Pas otomatis] [Kembalikan posisi]
Panduan singkat          | Posisi X/Y, ukuran, putaran bukti
```

Nama kegiatan panjang dibungkus dan font disesuaikan sampai batas terbaca; bila masih tidak muat, tampilkan error pada isian dan hentikan ekspor. Jangan memotong teks diam-diam atau menimpa garis/tabel lain. Area tanggal/nama/NRP contoh di bawah diganti bersih, tanpa sisa titik atau label placeholder.

## Tanda tangan akun

- PNG transparan merupakan format yang diterima dan disimpan. File dengan latar buram menampilkan penjelasan untuk memakai PNG transparan; penghapus latar otomatis tidak termasuk ruang lingkup karena belum diminta.
- Pratinjau gambar sebelum menyimpan; normalisasi melalui canvas ke PNG, trim margin transparan, dan batasi dimensi agar ukuran file kecil. Tolak gambar kosong, rusak, berukuran berlebihan, atau tanpa area transparan. Batas usulan: file masukan 2 MB, dimensi 4096 px per sisi/16 megapixel; PNG hasil maksimal 256 KB, sisi terpanjang 1200 px. Bila hasil masih terlalu besar, minta gambar lebih sederhana, jangan menyimpan file mentah.
- Simpan PNG final sebagai data base64 pada tabel D1 privat `member_signatures` dengan `user_id` sebagai primary key dan foreign key ke members, `png_base64`, dan `updated_at`. Data kecil dan satu per akun, sehingga tidak perlu membuat folder Drive atau object storage tambahan. Posisi/ukuran hanya state dokumen saat ini, bukan pengaturan global semua dokumen.
- Endpoint khusus `/api/skem/signature`: GET milik akun aktif, PUT simpan/ganti, DELETE hapus. Identitas pemilik selalu dari sesi; tidak menerima user ID target. Periksa login, password sementara, same-origin pada mutation, batas payload, PNG signature/chunk/dimensi/transparansi, dan rate limit. GET memakai `Cache-Control: private, no-store`. Tidak menaruh data signature pada `/api/class`, daftar anggota, public asset, atau URL publik.
- Ganti/hapus langsung berlaku untuk akun sendiri. Kegagalan simpan tidak menghapus tanda tangan sebelumnya; UI membedakan pratinjau sementara dengan tanda tangan yang sudah tersimpan. Halaman profil menyediakan pengelolaan yang sama tanpa membuat duplikasi logika.
- Migrasi tabel baru disertai schema Drizzle dan penyesuaian ekspor data kelas agar backup/import menjaga signature dan urutan foreign key. Data base64 dipilih agar ekspor SQL yang sudah ada tetap sederhana.

## Lampiran dan penataan

- File bukti tidak dikirim ke endpoint mana pun, tidak disimpan di database, Drive, localStorage, atau IndexedDB. Gunakan File/Blob dan object URL dalam memori; lepaskan object URL saat file dihapus atau editor ditutup.
- Batas awal: 10 file, 20 halaman setelah PDF diuraikan, maksimal 10 MB per file dan 40 MB total. Validasi format aktual, kegagalan decode, jumlah halaman, PDF terkunci/rusak, serta dimensi gambar sebelum rendering besar. Berikan pesan yang jelas, dan jangan menghilangkan bukti yang sudah berhasil dimuat bila penambahan baru gagal.
- Satu gambar atau satu halaman PDF menjadi satu halaman lampiran secara default. Semua bukti otomatis dipaskan proporsional ke area aman di dalam bingkai halaman 2, di bawah judul dan di atas footer; tidak dipotong. Halaman 2 template diulang bila diperlukan; metadata hitungan halaman formulir disesuaikan dengan jumlah akhir.
- Mahasiswa dapat memilih bukti, mengubah urutan dengan tombol naik/turun, menghapus, mengatur posisi X/Y, skala dan rotasi 90 derajat, lalu kembali ke Pas otomatis. Drag pada pratinjau boleh ditambahkan sebagai kenyamanan; kontrol angka/tombol wajib tersedia untuk keyboard dan HP. TTD juga mempunyai posisi X/Y, skala, dan reset di area tanda tangan.
- Koordinat disimpan dalam ukuran halaman PDF, sehingga resize tampilan tidak mengubah hasil. Batasi hasil transformasi ke area aman dan hindari menimpa pernyataan, nama, NRP, judul, atau footer.
- Ekspor membutuhkan identitas/isian wajib, tanda tangan yang dipilih, minimal satu bukti, dan persetujuan checkbox pernyataan kebenaran data. PDF terenkripsi/tidak didukung ditolak dengan pesan, bukan dijadikan halaman kosong. Tampilkan peringatan bahwa muat ulang/meninggalkan editor menghilangkan bukti sementara bila ada input yang belum diekspor.

## Pedoman di antarmuka

Ringkasan singkat di dekat form: gunakan nama sesuai data akademik dan bukti; tulis nama kegiatan lengkap; siapkan bukti resmi; batas umum pengajuan satu tahun dengan pengecualian peralihan; keputusan/tanda tangan verifikator diperoleh setelah dokumen dibuat. Tidak memblokir tanggal kegiatan lama secara membabi buta dan tidak menghitung nilai resmi.

Salinan template serta pedoman sumber dapat disediakan sebagai asset referensi lokal agar halaman bantuan tidak bergantung pada path Downloads. Link sistem kampus yang tercetak di pedoman hanya dimasukkan setelah URL tujuan diperiksa; tidak melakukan pengiriman/pengajuan ke sistem kampus.

## Bagian proyek yang tersentuh

- `app/ui.tsx`: integrasi section/menu, mempertahankan draft editor selama perpindahan menu dalam sesi jika praktis dan menampilkan peringatan sebelum membuangnya.
- `components/global-search.tsx`: hasil pencarian section dan kata kunci SKEM/TTD/lampiran.
- `components/skem-generator.tsx` dan komponen signature yang dipakai ulang pada Profil saya.
- `lib/skem-pdf.ts` dan helper validasi/transformasi untuk PDF, tanggal, serta penataan.
- `app/api/skem/signature/route.ts`, `db/schema.ts`, migrasi dan metadata terkait.
- `scripts/export-class-data.mjs` untuk membawa tabel signature pada ekspor/import.
- `public/skem/` untuk template/pedoman, `app/globals.css` untuk style terlingkup, package manifest/lockfile, dan README untuk cara penggunaan serta sifat bukti sementara.
- MobileNavigation tidak perlu mengganti tombol Cover: menu Lainnya sudah berasal dari navigasi bersama.

## Verifikasi yang menjadi syarat selesai

1. Uji helper tanggal WIB termasuk menjelang pergantian hari/tahun, rentang kegiatan, teks panjang, batas transformasi, rasio bukti, dan validasi PNG.
2. Uji sesi A/B: setiap akun hanya dapat membaca/mengubah/menghapus TTD sendiri; login kosong/password sementara/cross-origin/PNG palsu/oversize ditolak. Tidak ada signature di respons kelas/pencarian anggota.
3. Jalankan migrasi lokal; simpan TTD, muat ulang, gunakan kembali, ganti dan hapus. Pastikan akun/password/data kelas yang ada tidak berubah.
4. Uji alur form -> TTD -> beberapa PNG/JPEG/PDF multi-halaman -> pas otomatis -> penataan manual -> ekspor. Pantau network untuk membuktikan bukti tidak diunggah dan tidak masuk penyimpanan persisten browser.
5. Render PDF hasil dan periksa halaman formulir serta semua bukti: template asli, isian, tanda tangan, nama/NRP, tanggal, urutan, hitungan halaman, tidak ada teks terpotong atau isi menimpa bingkai/footer. Pratinjau harus cocok dengan hasil unduhan.
6. Verifikasi desktop dan HP, keyboard, error/loading states; uji pergantian section/semester dan peringatan kehilangan lampiran. Jalankan typecheck, lint relevan, dan production build. Tidak mengklaim deploy atau validasi kampus.

## Keputusan yang diserahkan kepada implementer

Koordinat tepat pada template, ukuran font minimum yang terbaca, rincian komponen internal, worker PDF lokal, teknik penyesuaian skala, dan bentuk kontrol pada HP ditentukan melalui pengukuran dan render nyata. Default program/departemen tetap editable karena nama resmi di template contoh tidak otomatis memastikan ejaan untuk setiap mahasiswa.

## Persetujuan

### Penyempurnaan editor atas permintaan pengguna

Pada tindak lanjut 6 November 2026, pengguna meminta perbaikan scroll ganda, pratinjau halaman kedua, halaman lampiran tambahan, zoom, dan penggantian formulir panjang dengan navbar bagian. Editor kini memakai empat tab (Identitas, Informasi Kegiatan, Verifikator, TTD & Lampiran), mempertahankan state panel yang disembunyikan, menyediakan halaman lampiran kosong sejak awal, serta mengisi slot kosong sebelum menambah halaman saat unggah. Halaman tambahan mengulang halaman 2 template. Zoom 50–200% serta Pas halaman hanya memengaruhi pratinjau. Posisi absolut input unggah dibatasi oleh panel, sehingga tidak memperpanjang halaman luar.

Pengguna menyetujui rancangan dan memberi koreksi nilai default. Implementasi dan verifikasi dilanjutkan tanpa permintaan persetujuan ulang untuk pekerjaan yang sudah diotorisasi.
