# Deployment and Operations

## Kebutuhan

- Windows untuk peluncur `.cmd` dan perlindungan token DPAPI.
- Node.js 24 atau lebih baru.
- Sesi Codex CLI lokal untuk provider Codex.
- Akses internet hanya diperlukan untuk provider cloud dan Telegram.

## Mulai lokal

Klik dua kali `Buka AI Office.cmd`, lalu buka `http://127.0.0.1:42817`. Script membangun frontend jika output build belum tersedia. Backend dan frontend produksi disajikan oleh proses Node yang sama.

## Mode pengembangan

Jalankan di dua terminal dari folder utama:

```powershell
npm start
npm run dev
```

Backend listen pada `127.0.0.1:42817`. Vite menggunakan port **5005**. Buka `http://localhost:5005`. Vite meneruskan API ke backend. Jalankan `npm run build` untuk memperbarui UI yang disajikan langsung oleh backend.

## Konfigurasi AI

Salin `applications/backend/.env.example` menjadi `.env` bila konfigurasi lokal diperlukan. File `.env` diabaikan Git. Setelah mengubah nilai, restart backend.

- `AI_FALLBACK_ORDER` mengatur urutan provider.
- `CODEX_ENABLED`, `CODEX_EXECUTABLE`, dan `CODEX_MODEL` mengatur Codex CLI.
- `GEMINI_AUTH=oauth`, `GEMINI_EXECUTABLE`, serta `GEMINI_OAUTH_MODEL` memakai sesi OAuth Antigravity CLI.
- `GEMINI_API_KEY` dan `GEMINI_MODEL` mengaktifkan Gemini API.
- `OPENAI_API_KEY`, `OPENAI_BASE_URL`, dan `OPENAI_MODEL` mengatur provider OpenAI-compatible.
- `AI_AGENT_VINCENT`, `AI_AGENT_JACKY`, `AI_AGENT_CLARA`, `AI_AGENT_MARCO`, dan `AI_AGENT_NANCY` dapat mengatur provider/model khusus per agen.

Jangan salin nilai rahasia ke README, issue, atau log.

## Telegram

Buat bot lewat BotFather, simpan token melalui panel Telegram, kemudian buka tautan pairing dari akun pemilik. Bot memproses chat pribadi yang sudah dipasangkan. Server harus tetap berjalan agar polling update dan pengiriman hasil diteruskan.

## Firestore emulator

Emulator opsional berada di `applications/backend/firebase.json`, memakai port 8187. Jalankan `Buka Firestore Lokal.cmd` sebelum backend ketika konfigurasi mengaktifkannya. Backend juga dapat berjalan tanpa Firestore. Periksa `/health` untuk status task store.

## Pemeriksaan dan pemulihan

| Masalah | Tindakan |
| --- | --- |
| Halaman tidak terbuka | Jalankan `npm run build`, lalu periksa `http://127.0.0.1:42817/health`. |
| Vite tidak mulai | Pastikan port 5005 kosong. Vite memakai strictPort sehingga gagal eksplisit jika port sedang dipakai. |
| Server tidak mulai | Periksa port 42817 dan jalankan `npm start` dari folder utama. |
| Jawaban AI gagal | Periksa sesi CLI/provider, koneksi provider, dan status `/health`. |
| Bot diam | Pastikan pairing aktif, token valid, dan backend tetap berjalan. |
| Perubahan aset tidak muncul | Salin sumber yang diperbarui ke `applications/frontend/public/assets/`, rebuild, kemudian refresh halaman. |

## Perintah

```powershell
npm run build
npm test
```

Build menghasilkan `applications/frontend/dist/`, yang diabaikan Git. Test backend dijalankan oleh Node test runner. Jangan deploy ke layanan cloud sebelum autentikasi, pengelolaan rahasia, rules Firestore, dan persistensi production disiapkan.


## Skrip peluncur

Implementasi Buka AI Office.cmd dan Buka Firestore Lokal.cmd berada di documentation/operations/scripts/. Pintasan dengan nama yang sama di root proyek meneruskan eksekusi ke skrip tersebut.
