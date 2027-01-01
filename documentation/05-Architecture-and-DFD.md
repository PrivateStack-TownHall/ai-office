# Arsitektur dan aliran data

```mermaid
flowchart LR
    U[Pemilik] -->|Brief atau klik hasil| UI[Frontend di browser]
    UI <-->|Riwayat web dan tanda baca| LS[(localStorage)]
    UI <-->|Tugas dan status| API[Server HTTP lokal]
    TG[Chat pemilik] <-->|Telegram Bot API| BOT[Bridge Telegram]
    BOT <-->|Tugas, laporan, antrean kirim| DISK[(File lokal)]
    API <-->|Status bot dan tugas Telegram| BOT
    API --> Q[Antrean pekerjaan]
    BOT --> Q
    Q <-->|Brief peran atau laporan untuk review| AI[Proses Codex CLI]
```

| Komponen | Lokasi | Tanggung jawab |
| --- | --- | --- |
| Modul bersama | `applications/shared/` | Daftar agen, peran, aturan pemilihan tim (`agents.js`), dan aturan penyerahan hasil (`handoff.js`). |
| Antarmuka | `applications/frontend/src/` | React + Vite (JS): `constants/`, `utils/`, `services/`, `context/`, `hooks/`, `components/`, `layouts/`, `features/{tasks,team,telegram}/`, dan engine animasi imperatif `office-engine/`. |
| Build | `applications/frontend/vite.config.js` | Mem-bundle React UI dan modul `applications/shared/` ke `dist/` (dengan aset statis dari `public/assets/`). |
| Konfigurasi & runner | `applications/backend/src/config.cjs`, `codex-runner.cjs` | Pembacaan `.env`, resolusi Codex CLI, penyusunan prompt, antrean paralel, dan batas waktu proses. |
| Server HTTP | `applications/backend/src/office-server.cjs` | Menyajikan halaman, memvalidasi permintaan, dan menghubungkan antrean, Telegram, serta arsip. |
| Arsip laporan | `applications/backend/src/firebase/report-archive.cjs` | Menulis spool lokal dan menyinkronkan laporan ke Firestore saat diaktifkan. |
| Bridge Telegram | `applications/backend/src/telegram/telegram.cjs` | Pemasangan pemilik, pengambilan pesan, delegasi, review, dan pengiriman balasan. |
| Desain sumber | `designs/` | Denah aktif (`floor-plans/`), sprite aktif (`character-sprites/`), serta arsip referensi (`reference/`). |

## Kontrak lokal

- `GET /` menyajikan halaman hasil build. `GET /health` melaporkan nama aplikasi, kapasitas paralel, jumlah proses aktif, panjang antrean, dan status arsip Firestore.
- `POST /tasks` menerima JSON untuk memulai, memeriksa, atau membatalkan pekerjaan web berdasarkan ID. Untuk review tim, frontend mengirim laporan anggota ke peran Vincent.
- `POST /telegram` menangani status, pemasangan, dan pembaruan tautan pasangan. Permintaan dari frontend menggunakan origin server yang sama.

Runtime saat ini adalah satu proses Node.js lokal di `applications/backend/src/`.

## Susunan frontend

Entry point berada di `applications/frontend/index.html` dan `src/main.jsx`. CSS dipisah di `src/styles/` (`tokens.css`, `office.css`, `panel.css`). Logika animasi karakter dan sprite keying diisolasi di `src/office-engine/` agar tidak memicu re-render React. Hasil build berada di `dist/` (di-ignore dari Git, dibangun lewat `npm run build`).
