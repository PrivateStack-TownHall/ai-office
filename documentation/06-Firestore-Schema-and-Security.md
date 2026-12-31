# Penyimpanan lokal dan rancangan Firestore

## Data yang dipakai sekarang

| Lokasi | Data | Dampak operasional |
| --- | --- | --- |
| localStorage browser, `ai-office-tasks-v2` | Tugas dan hasil dari web | Riwayat melekat pada profil browser dan origin kantor. |
| localStorage browser, `ai-office-telegram-read` | ID tugas Telegram yang sudah dibaca | Membuka kantor dari profil berbeda dapat menampilkan tanda baca berbeda. |
| Memori proses Node.js | Antrean eksekusi dan pekerjaan web berdasarkan ID | Restart mengakhiri sesi pekerjaan web di memori. |
| `applications/backend/.data/telegram.json` | Pemilik bot, posisi pembacaan pesan, tugas, laporan, antrean balasan, dan token terlindungi | File dibuat saat diperlukan. Cadangkan secara privat jika memakai integrasi bot. |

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
