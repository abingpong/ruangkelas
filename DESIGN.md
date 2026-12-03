# Arah desain Ruang Kelas

## Referensi dan warna
- Mengikuti komposisi referensi: latar abu-abu hangat, header terang berbentuk pil, navigasi ikon charcoal di kiri, dan panel abu-abu terang membulat dengan garis putih.
- Latar luar #c6c5c3, ruang kerja #eae9e6, panel #eeedea, permukaan formulir #f8f7f4, teks charcoal #30312f, aksen biru #536b98, dan ringkasan biru lembut #a9bddc. Warna dikelola melalui token CSS agar mudah diganti.
- Manrope untuk antarmuka; Segoe UI sebagai fallback. Cover cetak tetap memakai Times New Roman.
- Tanpa gambar dekoratif dan animasi pembukaan. Biru lembut dipakai pada sapaan, indikator pilihan, dan ringkasan semester. Tombol utama serta rail desktop memakai charcoal; indikator rail aktif berwarna terang. Status peringatan memakai kuning pucat dan kesalahan memakai coral lembut.

## Dashboard
- Ringkasan satu layar tanpa grafik: sapaan nama lengkap, pilihan semester, jumlah mata kuliah/modul/tugas, jadwal hari ini, dan tugas terdekat.
- Desktop memakai dua panel sejajar; HP menyusun jadwal dan tugas secara vertikal. Tinggi memakai viewport dinamis (dvh).
- Pratinjau dibatasi sesuai tinggi layar. Tombol Lihat semua selalu membuka daftar lengkap; data tidak dipotong dari sumbernya.
- Pada layar pendek, ringkasan angka disembunyikan dan panel dibuat sejajar agar informasi utama tetap terbaca.
- Jendela yang sangat pendek tetap dapat digulir untuk menjaga keterbacaan dan akses saat zoom.
- Tanda selesai tetap milik masing-masing mahasiswa. Tidak ada data contoh atau grafik progres.
- Pengumuman dan tautan ETHOL/MIS tersedia di bagian bawah.

## Navigasi dan akses
- Header berisi identitas situs, pencarian, notifikasi, dan profil; deretan navigasi atas dihapus. Perpindahan halaman memakai fade dan pergeseran 7px selama 240ms; satu indikator gelembung bergeser mengikuti menu aktif selama 360ms, menggunakan transform agar gerak tetap halus. Rail ikon menyediakan semua fitur termasuk cover maker dan pengelolaan.
- Kerangka header dan sidebar identik di semua halaman. Hanya area konten yang dapat digulir, dengan ruang scrollbar tetap agar lebar halaman tidak bergeser.
- Pada ponsel, navigasi dibuka melalui tombol menu dan panel disusun ulang mengikuti lebar layar.
- Pengelolaan kelas menampilkan semester di atas, lalu panel mata kuliah dan mahasiswa sejajar pada desktop; pada HP keduanya tersusun vertikal.
- Pengurus mengatur PJ per mata kuliah. PJ hanya mengelola tugas/modul mata kuliahnya; semester baru tidak mewarisi PJ.
- TKC 25 Sinau memakai login NRP/password tanpa pendaftaran publik dan tanpa tautan kebijakan di halaman login. /signup dialihkan ke /login dan API register ditolak. Hanya NRP dalam daftar kelas yang dapat login atau memakai sesi. Password awal wajib diganti sebelum dashboard terbuka.
- Fokus keyboard terlihat, dialog mendukung Escape dan penahanan fokus, serta preferensi pengurangan gerak dihormati.
- Cover maker menggunakan template asli pengguna, dengan ekspor PDF A4, PNG, dan JPG.

## Pencarian, modul, dan cover
- Pencarian kanan atas mencakup seluruh halaman, data lintas semester, dan mahasiswa untuk pengurus. Hasil membuka semester/data yang sesuai.
- Semua pilihan memakai combobox bergaya aplikasi, bisa dicari dengan mengetik dan dioperasikan lewat keyboard.
- Modul dapat berupa file atau tautan. PDF/gambar/teks dipreview di dialog; format Office/ZIP menyediakan unduh. Hak akses tetap diperiksa server.
- File online disimpan privat di Google Drive dengan folder semester dan mata kuliah otomatis; metadata dan pemetaan folder disimpan di D1. Form menampilkan tujuan folder, akses tetap lewat sesi kelas, dan batas unggah 25 MB. R2 hanya dipakai sebagai emulator lokal.
- Cover individu dan kelompok memakai dua template asli pengguna. Judul dan data diisi pada kotak abu-abu tanpa mengubah latar.
- Anggota kelompok dipilih dari daftar kelas (2–10 orang). PDF A4, PNG, dan JPG diekspor dari canvas pratinjau yang sama.
- Seluruh teks cover berwarna hitam. Ukuran huruf kotak data dicari dari ukuran terbesar yang muat, dengan lebar label diukur otomatis, teks panjang dibungkus, dan sisa tinggi dibagikan sebagai jarak antarbaris. Aturan yang sama berlaku untuk cover individu maupun kelompok serta semua format ekspor.
- Nama dosen memakai referensi resmi Teknik Komputer PENS. Penggantian gelar mempertahankan ID dan kontak; direktori lengkap tersedia pada pilihan dosen cover serta formulir kontak dosen. Staf tidak dimasukkan otomatis sebagai dosen.

## Profil dan batas waktu tugas
- Data diri dan formulir ganti password ditampilkan sejajar pada desktop dan bertumpuk pada HP. Password lama wajib diverifikasi; hasil dan kesalahan ditampilkan di dekat formulir.
- Tugas hilang dari tampilan aktif tepat ketika deadline tercapai, termasuk badge navbar dan hasil pencarian. Tugas tanpa deadline tidak disembunyikan.
- Arsip Kedaluwarsa hanya tersedia untuk pengurus dan PJ yang berhak mengelola tugas tersebut, agar deadline dapat diperbaiki tanpa kehilangan data.
- Sidebar memiliki grup perkuliahan berurutan Dashboard, Tugas, Modul, Jadwal, dan Kontak Dosen; grup berikutnya berisi Template Cover, SKEM Template, dan Monitoring SKEM. Judul dan seluruh teks isian cover memakai Times New Roman; pengukuran teks otomatis dan semua format ekspor menggunakan font yang sama.
- Bukti SKEM dapat diseret langsung di preview dengan mouse/sentuhan dan diputar bebas melalui pegangan atau slider rotasi. Tombol panah menyediakan alternatif keyboard untuk menggeser bukti; koordinat mengikuti pembesaran preview dan hasil PDF, dengan batas area lampiran tetap dijaga.
- Halaman Jadwal Kuliah dikelompokkan per hari (Senin–Minggu), lalu diurutkan berdasarkan jam mulai. Hanya hari yang memiliki sesi ditampilkan. Kelompok hari memakai dua kolom pada desktop lebar dan satu kolom pada layar kecil; pencarian dan tombol pengelolaan tetap tersedia.

## Navigasi HP
- Pada layar hingga 760px, navigasi utama berupa bar putih mengambang di bawah dengan sudut membulat dan bayangan tipis, mengikuti referensi pengguna.
- Tombol: Beranda, Cari, Cover di tengah yang terangkat, Tugas, dan Lainnya. Indikator aktif memakai gelembung yang bergeser; aksen biru lembut dan teks charcoal mengikuti tema aplikasi.
- Lainnya membuka panel semua menu, termasuk modul, jadwal, dosen, profil, pengelolaan untuk pengurus, dan keluar. Navigasi desktop memakai sidebar dengan dua grup; header menyimpan identitas situs dan kontrol akun.
- Ruang bawah konten memperhitungkan tinggi bar serta safe area perangkat agar konten tidak tertutup. Ringkasan dashboard dipadatkan pada HP pendek.

## Monitoring SKEM
- Mengambil tabel laporan publik dari pens.id/skem-monitor melalui server, dengan filter NRP dari sesi login. NRP tidak diterima dari parameter pengguna.
- Tabel menampilkan tanggal, kegiatan, tingkat, partisipasi, validasi, nilai kredit, dan keterangan, dengan pagination 100 baris; status memuat, kosong, dan gagal dibedakan.
- Tautan sumber resmi dan muat ulang tersedia. Sumber menggunakan endpoint internal Google Data Studio sehingga pemetaan dapat perlu diperbarui jika laporan berubah.
