import type {Metadata} from "next";
import PublicInformation from "../../components/public-information";
export const metadata:Metadata={title:"Tentang TKC 25 Sinau"};
export default function About(){return <PublicInformation title="Satu ruang untuk kegiatan kelas." description="Portal perkuliahan D4 Teknik Komputer C untuk mengatur jadwal, tugas, dan materi kuliah.">
  <section><h2>Kegiatan kuliah lebih teratur</h2><p>Mahasiswa dapat melihat jadwal per hari, mencatat progres tugas sendiri, membaca modul, menemukan kontak dosen yang dibagikan kelas, dan membuat cover tugas individu atau kelompok.</p></section>
  <section><h2>Dikelola bersama sesuai mata kuliah</h2><p>Semua mahasiswa kelas dapat menambahkan tugas. Pengurus menetapkan PJ yang mengelola tugas dan modul mata kuliahnya. Data tersusun per semester agar pergantian mata kuliah dan PJ mudah dikelola.</p></section>
  <section><h2>Penyimpanan modul di Google Drive</h2><p>Pemilik penyimpanan memberi izin aplikasi untuk membuat folder dan menyimpan modul di Drive miliknya. Folder mengikuti urutan Ruang Kelas, semester, lalu mata kuliah. Mahasiswa mengakses modul dari web menggunakan akun NRP; izin Google diberikan oleh pemilik penyimpanan kelas.</p></section>
  <section><h2>Informasi dan bantuan</h2><p>Pelajari <a href="/privacy">penggunaan data dan izin Google Drive</a> serta <a href="/terms">ketentuan penggunaan portal</a>. Hubungi pengelola melalui <a href="mailto:nabilsyahputra911@gmail.com">nabilsyahputra911@gmail.com</a> untuk bantuan akun atau pengelolaan data.</p></section>
</PublicInformation>;}
