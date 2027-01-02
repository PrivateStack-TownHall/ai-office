# Menjalankan dan merawat AI Office

## Memulai di Windows

Dari folder utama, klik dua kali `Buka AI Office.cmd`. Untuk melihat log, jalankan server di terminal PowerShell dari folder utama:

```powershell
node .\applications\backend\src\office-server.cjs
# atau
npm start
```

Buka [kantor lokal](http://127.0.0.1:42817/). Server menggunakan Node.js, sedangkan jawaban AI memerlukan instalasi dan sesi Codex CLI yang berfungsi untuk akun Windows tersebut. Periksa dengan `node --version` dan `codex login status`. Jalankan `codex login` jika sesi perlu dipasang. Satu instance server cukup untuk web dan bot.

## Menghubungkan Telegram

Siapkan akun Telegram yang sudah login, komputer Windows dengan internet, Node.js 24 dan sesi Codex aktif. Buka @BotFather, kirim /newbot, lalu simpan token bot khusus AI Office. Nomor HP dan chat ID tidak perlu diisi.

1. Jalankan kantor dan buka panel Telegram. Masukkan token dari BotFather.
2. Buka tautan pemasangan dari panel dengan akun pemilik, lalu tekan Start dalam sepuluh menit. Panel dapat membuat tautan baru jika waktu habis.
3. Kirim /tugas Jacky, buat satu pantun ABAB tentang kopi pagi. Lihat status di denah atau kirim /status. Vincent mengirim review ke chat pribadi yang dipasangkan.
4. Biarkan komputer, koneksi internet, dan server tetap aktif untuk menerima tugas. Tab web boleh ditutup.

### Konfigurasi backend

Server membaca applications/backend/.env saat mulai. Jika file hilang, salin .env.example di folder yang sama. Variabel sistem yang terisi mendapat prioritas. Setelah mengedit konfigurasi, hentikan server yang sedang berjalan dan jalankan kembali.

| Variabel | Kapan diisi |
| --- | --- |
| TELEGRAM_BOT_TOKEN | Opsional untuk pemasangan awal melalui file. Jika sudah memasukkan token di panel, kosongkan. Setelah server berhasil menyimpan token dengan DPAPI, kosongkan juga salinan teks di .env. Server memakai token tersimpan pada startup berikutnya. |
| AI_FALLBACK_ORDER | Urutan fallback otomatis provider AI, default `codex,gemini,openai-compatible`. |
| CODEX_ENABLED / CODEX_EXECUTABLE / CODEX_MODEL | Pengaturan Codex CLI (`CODEX_ENABLED=true` default). |
| GEMINI_API_KEY / GEMINI_MODEL | Isi `GEMINI_API_KEY` untuk mengaktifkan Gemini API (default `gemini-2.5-flash`). |
| OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL | Untuk OpenAI, OpenRouter, atau Ollama lokal (mis. `OPENAI_BASE_URL=http://127.0.0.1:11434/v1`). |
| AI_AGENT_VINCENT .. AI_AGENT_LETICIA | Opsional, atur `provider` atau `provider:model` berbeda per agen (mis. `AI_AGENT_JACKY=gemini:gemini-2.5-flash`). |

Simpan token pribadi. Saat .env kosong, login Codex dan pemasangan lewat panel tetap berfungsi. Gunakan satu instance AI Office per bot.

## Membangun ulang tampilan

Setelah mengubah kode frontend, jalankan dari folder utama:

```powershell
npm run build
```

Hasilnya berada di `applications/frontend/dist/` (tidak disimpan di Git; `Buka AI Office.cmd` juga membangunnya otomatis jika belum ada). Muat ulang tab `http://127.0.0.1:42817/` untuk melihat hasil build. Untuk pengembangan dengan HMR, jalankan `npm run dev` (Vite proxy meneruskan `/tasks`, `/telegram`, dan `/health` ke server lokal port `42817`). Aset gambar aktif berada di `applications/frontend/public/assets/` (salinan dari `designs/`).

## Pemeriksaan operasional

| Gejala | Pemeriksaan |
| --- | --- |
| Kantor sulit dibuka | Akses [status server](http://127.0.0.1:42817/health). Jika belum merespons, jalankan server dari terminal dan baca pesan awalnya. |
| Port sudah dipakai | Periksa apakah halaman status menampilkan AI Office. Gunakan instance yang sudah berjalan jika sesuai. |
| Tugas AI gagal atau tertunda | Periksa sesi Codex, koneksi, serta nilai `running` dan `queued` pada status server. Kapasitas lokal empat pekerjaan bersamaan, dengan batas waktu dua menit per proses Codex. |
| Bot belum merespons | Periksa status pada panel Telegram, pastikan chat pribadi sudah dipasangkan, lalu periksa apakah komputer dan server aktif. |
| Pindah folder atau mencadangkan | Tunggu tugas dan pengiriman selesai, hentikan server, lalu sertakan `applications/backend/.data/` jika ada. Riwayat web tersimpan terpisah di browser. |

## Deploy berikutnya

Distribusi versi ini menggunakan server lokal Windows. Untuk hosting publik, keputusan lanjutan mencakup autentikasi pemilik, penyimpanan tugas persisten, runtime agen di server, dan pengelolaan rahasia bot. Evaluasi Vercel untuk frontend dan Render atau layanan Firebase untuk backend pada tahap migrasi. Reorganisasi folder ini tidak memerlukan deploy cloud.

## Firestore untuk pengembangan

Konfigurasi lokal berada di `applications/backend/firebase.json` dan `applications/backend/firestore.rules`, menggunakan project emulator `demo-ai-office` di `127.0.0.1:8187`. Peluncur utama membuka emulator yang belum aktif. Untuk membukanya sendiri, jalankan `Buka Firestore Lokal.cmd`. Gunakan Ctrl+C pada emulator agar snapshot diekspor ke `applications/backend/.data/firestore-export/` untuk sesi berikutnya. Jika memulai server dari terminal, jalankan emulator terlebih dahulu.

Untuk memasang dependensi backend dari salinan proyek yang baru, jalankan `npm ci` di `applications/backend/`. Atur `AI_OFFICE_FIREBASE_PROJECT` dan `FIRESTORE_EMULATOR_HOST` di .env backend lalu restart server. Kosongkan project untuk mematikan arsip. Mode cloud memerlukan project milik pengguna yang memang ditujukan untuk AI Office, database Firestore dan kredensial ADC backend. Jangan deploy `firestore.rules` AI Office (`allow read, write: if false`) langsung ke project cloud yang dipakai bersama aplikasi lain (mis. `privatestack-prod` / `TownHall`). Kosongkan host emulator hanya setelah target cloud siap. Status arsip tersedia di /health.

Uji regresi dan unit backend/shared dari folder utama dengan `npm test` (menjalankan `node --test tests/*.test.cjs` di `applications/backend/`). Pengujian ini memakai data lokal, runner simulasi, dan bot simulasi.
