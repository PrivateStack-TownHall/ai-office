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
| Antarmuka | `applications/frontend/src/` | Denah, sprite, animasi, ikon, panel tugas, modal hasil, amplop, riwayat, dan tampilan Telegram. |
| Build | `applications/frontend/build.cjs` | Menggabungkan sumber UI, modul bersama, dan aset desain menjadi `public/AI-Office.html`. |
| Konfigurasi & runner | `applications/backend/src/config.cjs`, `codex-runner.cjs` | Pembacaan `.env`, resolusi Codex CLI, penyusunan prompt, antrean paralel, dan batas waktu proses. |
| Server HTTP | `applications/backend/src/office-server.cjs` | Menyajikan halaman, memvalidasi permintaan, dan menghubungkan antrean, Telegram, serta arsip. |
| Arsip laporan | `applications/backend/src/report-archive.cjs` | Menulis spool lokal dan menyinkronkan laporan ke Firestore saat diaktifkan. |
| Bridge Telegram | `applications/backend/src/telegram/telegram.cjs` | Pemasangan pemilik, pengambilan pesan, delegasi, review, dan pengiriman balasan. |
| Desain sumber | `designs/` | Denah aktif (`floor-plans/`), sprite aktif (`character-sprites/`), serta arsip referensi (`reference/`). |

## Kontrak lokal

- `GET /` menyajikan halaman hasil build. `GET /health` melaporkan nama aplikasi, kapasitas paralel, jumlah proses aktif, panjang antrean, dan status arsip Firestore.
- `POST /tasks` menerima JSON untuk memulai, memeriksa, atau membatalkan pekerjaan web berdasarkan ID. Untuk review tim, frontend mengirim laporan anggota ke peran Vincent.
- `POST /telegram` menangani status, pemasangan, dan pembaruan tautan pasangan. Permintaan dari frontend menggunakan origin server yang sama.

Runtime saat ini adalah satu proses Node.js lokal di `applications/backend/src/`.

## Susunan frontend

Template berada di `applications/frontend/src/index.html`, CSS di `src/styles/`, dan JavaScript modular di `src/scripts/` (`icons.js`, `sprites.js`, `scene.js`, `group.js`, `app.js`, `panel.js`, `telegram.js`). Build menggabungkan berkas tersebut, modul `applications/shared/`, serta gambar ke halaman mandiri di `public/AI-Office.html` (di-ignore dari Git dan dibangun ulang lewat `npm run build`).
