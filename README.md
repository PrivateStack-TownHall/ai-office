# AI Office

![Banner AI Office — kantor pixel art untuk kolaborasi agen](designs/ai-office-banner.png)

AI Office adalah aplikasi kantor virtual bergaya RPG 16-bit untuk mendelegasikan tugas ke agen AI, mengikuti aktivitas mereka di denah, dan meninjau hasilnya. Aplikasi bisa dijalankan lokal melalui web atau dihubungkan ke bot Telegram.

## Jalankan

Gunakan Node.js 24 atau lebih baru. Setelah mengunduh proyek, pasang dependensi dari folder utama.

```powershell
npm ci --prefix applications/backend
npm ci --prefix applications/frontend
```

Di Windows, klik dua kali `Buka AI Office.cmd` untuk membangun frontend bila diperlukan, menjalankan server, dan membuka [AI Office](http://127.0.0.1:42817).

Untuk pengembangan, jalankan backend dan frontend di dua terminal dari folder proyek:

```powershell
npm start
npm run dev
```

Buka [Vite di port 5005](http://localhost:5005). Backend lokal menggunakan port 42817. Setelah mengubah frontend, jalankan npm run build. Untuk menjalankan pemeriksaan backend dan modul bersama, gunakan npm test.

Implementasi utama kedua peluncur Windows disimpan di documentation/operations/scripts/. File .cmd pada root adalah pintasan agar mudah dijalankan.

## Cara kerja

1. Tulis brief di Tugas baru, lalu pilih satu sampai empat agen atau biarkan Vincent menentukan rutenya.
2. Denah menampilkan Vincent di papan briefing dan agen bergerak ke workstation mereka.
3. Agen mengerjakan tugas melalui provider AI yang aktif. Laporan tim dikumpulkan untuk ditinjau Vincent.
4. Buka detail tugas dari panel Hasil, amplop, atau riwayat aktivitas. Tugas yang datang dari Telegram dapat mengirim review kembali ke chat pemilik yang sudah dipasangkan.

Jacky menangani riset, Clara menangani desain, Marco menangani pengembangan, dan Nancy menangani QA. Zukky adalah NPC admin dan Tommy adalah NPC barista.

## Denah dan interaksi

Di [kantor Sydney](designs/floor-plans/briefing-sydney.png), klik agen untuk memberi tugas. Klik Zukky atau Tommy untuk mengajak agen yang sedang senggang mengobrol. Gelembung dialog muncul bergantian di atas pembicara. Saat senggang, agen sesekali keluar lewat pintu kiri untuk makan atau ke toilet lewat pintu kanan.

Gunakan **Panel kerja** untuk membuka atau menutup panel kanan. Klik notifikasi tugas untuk melihat hasilnya dan pilih **Job done** setelah memeriksa laporan. Tombol aktivitas di bawah denah membuka riwayat tugas.

## Provider AI dan konfigurasi

Backend membaca `applications/backend/.env` saat mulai. Gunakan [contoh konfigurasi](applications/backend/.env.example) untuk menyiapkan file lokal. Variabel `AI_FALLBACK_ORDER` menentukan urutan provider saat terjadi kendala.

- Codex memakai sesi CLI lokal.
- Untuk Gemini OAuth, masuk lewat `agy login` dan atur `GEMINI_AUTH=oauth`. Untuk Gemini API, isi `GEMINI_API_KEY`.
- Untuk layanan OpenAI-compatible, atur `OPENAI_BASE_URL` dan `OPENAI_MODEL`.

Token Telegram dimasukkan lewat panel Telegram dan disimpan lokal dengan perlindungan Windows DPAPI. Lihat panduan operasi untuk konfigurasi dan pemecahan masalah.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| applications/frontend/ | React, Vite, stylesheet, engine sprite, dan aset runtime. |
| applications/backend/ | HTTP API lokal, orkestrasi tugas, provider AI, Telegram, dan adapter Firestore. |
| applications/shared/ | Kontrak agen dan aturan handoff untuk frontend dan backend. |
| designs/ | Banner, sumber denah, sprite, dan bahan referensi desain. |
| documentation/product/ | BRD, PRD, dan use case. |
| documentation/workflow/ | Alur delegasi, pelaksanaan, dan review. |
| documentation/technical/ | Arsitektur, DFD, Firestore, dan keamanan. |
| documentation/operations/ | Deployment, troubleshooting, dan skrip .cmd. |
| archive/ | Prototipe awal untuk konteks historis. |

## Dokumentasi

- [Pusat dokumentasi](documentation/README.md)
- [BRD](documentation/product/01-BRD.md) — tujuan bisnis dan cakupan.
- [PRD](documentation/product/02-PRD.md) — kebutuhan dan perilaku produk.
- [Use cases](documentation/product/03-Use-Cases.md) — skenario pengguna dan kriteria penerimaan.
- [Workflow](documentation/workflow/04-Workflow.md) — delegasi, review, dan serah terima.
- [Architecture & DFD](documentation/technical/05-Architecture-and-DFD.md) — komponen dan aliran data.
- [Firestore & security](documentation/technical/06-Firestore-Schema-and-Security.md) — penyimpanan, privasi, dan emulator.
- [Deployment & operations](documentation/operations/07-Deployment-and-Operations.md) — instalasi dan troubleshooting.
- [Dokumentasi desain](designs/README.md)
- [Dialog karakter](applications/frontend/src/office-engine/dialogue.js) — katalog 150 kalimat yang dipicu oleh aktivitas dan ekspresi sprite.
