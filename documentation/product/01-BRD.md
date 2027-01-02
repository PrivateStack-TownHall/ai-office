# Business Requirements Document

## Tujuan bisnis

AI Office membantu satu pemilik membagi pekerjaan kepada agen AI, melihat progres di denah virtual, kemudian membaca laporan dan review. Animasi kantor memberi konteks visual. Teks pada detail tugas tetap menjadi sumber hasil pekerjaan.

## Pengguna utama

Satu pemilik memakai aplikasi lokal dari komputer Windows. Pemilik dapat mengirim pekerjaan lewat web atau lewat chat pribadi bot Telegram yang telah dipasangkan.

## Kebutuhan bisnis

| Kebutuhan | Hasil yang diharapkan |
| --- | --- |
| Mengetahui pembagian kerja | Agen yang menerima pekerjaan, fase, dan laporan tampil di panel. |
| Menggabungkan beberapa spesialis | Dua sampai empat agen mengerjakan brief tim dan Vincent meninjau hasil gabungannya. |
| Menemukan hasil | Detail, panel Hasil, amplop, dan riwayat membuka kembali pekerjaan. |
| Mengirim pekerjaan melalui Telegram | Pemilik dapat mengirim brief dan menerima hasil review melalui chat yang sama. |
| Menjalankan tanpa layanan berbayar tambahan | Provider AI mengikuti sesi OAuth/CLI atau kredensial yang dipilih pemilik. Firebase bersifat opsional dan lokal memakai emulator bila dikonfigurasi. |

## Ruang lingkup saat ini

Aplikasi lokal mencakup frontend React, backend Node.js, provider AI modular, bot Telegram, denah 16:9, karakter tim dan NPC. Integrasi Firestore diaktifkan melalui konfigurasi server dan mendukung emulator. Proyek cloud, autentikasi multi-pengguna, deployment publik, serta billing tidak menjadi prasyarat untuk mode lokal.

## Ukuran keberhasilan

- Brief diterima dan ditampilkan bersama fase yang dapat dipahami.
- Laporan agen dapat dibuka sesudah selesai.
- Tugas tim menampilkan semua laporan dan review Vincent.
- Kegagalan provider atau server terlihat sebagai status tugas.
- Pemilik dapat menggunakan aplikasi dan bot dengan konfigurasi lokal yang jelas.
