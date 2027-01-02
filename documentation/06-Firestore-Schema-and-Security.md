# Penyimpanan lokal dan rancangan Firestore

## Data yang dipakai sekarang

| Lokasi | Data | Dampak operasional |
| --- | --- | --- |
| Firestore `tasks/{taskId}` & `tasks/{taskId}/reports/{agentName}` | Tugas web & salinan tugas Telegram (tanpa `chatId`/`messageId`), fase, log, provider/model AI, dan laporan per agen | Menjadi penyimpanan utama tugas; antrean tulis lokal di `.data/task-queue/` menjaga agar tulis tetap aman saat Firestore offline. |
| Firestore `agentReports/{id}` | Arsip laporan agen selesai (data lama tetap dijaga utuh) | Disinkronkan melalui `.data/report-queue/`; tidak pernah menimpa atau menghapus data lama. |
| `applications/backend/.data/telegram.json` | Pemilik bot, posisi pembacaan pesan (`offset`), antrean balasan (`outbox`), mapping `chatId`/`messageId`, dan token bot terlindungi DPAPI | Tetap lokal agar token DPAPI yang terikat akun Windows tidak pernah keluar ke cloud. |
| localStorage browser (`ai-office-tasks-v2`, `ai-office-telegram-read`) | Mode demo offline dan tanda baca Telegram lokal | Mode live memakai backend/Firestore sebagai sumber utama. |

Server mendengarkan pada loopback. Endpoint POST memeriksa host, origin, dan tipe konten. Bot menerima tugas dari chat pribadi pemilik yang sudah dipasangkan. Token bot dilindungi menggunakan Windows DPAPI untuk akun Windows yang menjalankan aplikasi. Brief, hasil, dan metadata di file JSON tetap dapat dibaca oleh pengguna yang memiliki akses file tersebut.

## Riwayat permintaan dan jawaban Telegram

Pada tiap tugas, tasks[].text memuat isi brief setelah awalan /tugas dilepas. parts[].answer memuat laporan spesialis, result memuat review Vincent, sedangkan log dan times memuat riwayat fase dan waktu. Kegagalan dicatat di error. chatId dan messageId menghubungkan tugas ke pesan asal. Antrean outbox menyimpan balasan sampai dikirim atau ditolak secara permanen.

Perintah seperti /status atau /bantuan tidak menjadi entri riwayat tugas. Untuk membaca jawaban, gunakan chat bot atau buka detail tugas di web. Brief dan laporan yang dibutuhkan dikirim ke penyedia AI melalui Codex untuk diproses.

## Rancangan untuk tahap migrasi

| Usulan lokasi | Isi yang dibutuhkan |
| --- | --- |
| `tasks/{taskId}` | Pemilik, kanal asal, brief, fase, anggota tim, waktu, dan hasil review Vincent. |
| `tasks/{taskId}/reports/{agentId}` | Status tiap spesialis, hasil, waktu penyerahan, atau informasi kegagalan. |

Sebelum migrasi, tetapkan identitas pemilik, hak baca per tugas, serta komponen backend yang boleh menulis hasil. Rancang perubahan fase review yang aman terhadap laporan duplikat agar satu tugas menghasilkan satu review. Tentukan pula cara mencadangkan data lokal dan mencocokkan hasil setelah pemindahan.

Skema ini merupakan bahan desain. Aplikasi lokal dapat dijalankan tanpa proyek Firebase, koleksi Firestore, aturan cloud, atau kredensial Gemini.

## Arsip hasil yang tersedia sekarang

Backend dapat menyalin hasil agen baru ke `agentReports/{id}`. Setiap dokumen menyimpan agen, brief, hasil, kanal, waktu selesai dan referensi hasil sumber. Antrean sinkronisasi tersimpan di `applications/backend/.data/report-queue/`. Backend memakai Firebase Admin SDK. Aturan Firestore menutup akses klien langsung. Riwayat web dan data operasional bot tetap menggunakan lokasi lokal di atas.
