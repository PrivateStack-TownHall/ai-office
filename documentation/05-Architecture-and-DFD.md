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
| Modul bersama | `applications/shared/` | Daftar agen, peran, aturan pemilihan tim (`agents.js`), dan aturan penyerahan hasil antar semua agen (`handoff.js`). |
| Antarmuka | `applications/frontend/src/` | React + Vite (JS): `constants/`, `utils/`, `services/`, `context/`, `hooks/` (`useBackendEvents`, `useTelegram`, `useClock`, `useFullscreen`), `components/`, `layouts/`, `features/{tasks,team,telegram}/`, dan engine animasi imperatif `office-engine/`. |
| Build | `applications/frontend/vite.config.js` | Mem-bundle React UI dan modul `applications/shared/` ke `dist/` (dengan aset statis dari `public/assets/`). |
| Multi-provider AI | `applications/backend/src/ai/` | Adapter modular (`codex.cjs`, `gemini.cjs`, `openai-compatible.cjs`) dan `provider-router.cjs` untuk pemilihan provider/model per agen serta fallback otomatis. |
| Konfigurasi & runner | `applications/backend/src/config.cjs`, `codex-runner.cjs` | Pembacaan `.env`, penyusunan prompt, antrean paralel (maks. 4), batas waktu, pembatalan, dan pemanggilan router AI. |
| Orkestrator & Firestore | `applications/backend/src/task-orchestrator.cjs`, `src/firebase/` | Orkestrasi penuh tugas web di backend, penyimpanan `tasks/{taskId}` + `reports/{agentId}` (`task-store.cjs`), serta arsip `agentReports` (`report-archive.cjs`). |
| Server HTTP & SSE | `applications/backend/src/office-server.cjs` | Menyajikan `dist/`, endpoint `/health`, `/events` (SSE), `/api/tasks`, `/tasks` (kompatibel), dan `/telegram`. |
| Bridge Telegram | `applications/backend/src/telegram/telegram.cjs` | Pemasangan pemilik, pengambilan pesan, delegasi, review, dan pengiriman balasan. |
| Desain sumber | `designs/` | Denah aktif (`floor-plans/`), sprite aktif (`character-sprites/`), serta arsip referensi (`reference/`). |

## Kontrak lokal

- `GET /` menyajikan `dist/index.html` dan aset statis dengan proteksi *path traversal*. `GET /health` melaporkan status antrean, provider AI aktif, `firestore`, dan `taskStore`.
- `GET /events` membuka aliran **Server-Sent Events** (`snapshot` & `update`) untuk pembaruan real-time ke React UI.
- `GET /api/tasks`, `POST /api/tasks`, `POST /api/tasks/:id/cancel`, dan `POST /api/tasks/:id/read` mengelola siklus penuh tugas web di backend.
- `POST /tasks` tetap dipertahankan untuk kompatibilitas pekerjaan tunggal berbasis ID.
- `POST /telegram` menangani status, pemasangan, dan pembaruan tautan pasangan. Permintaan dari frontend menggunakan origin server yang sama.

Runtime saat ini adalah satu proses Node.js lokal di `applications/backend/src/`.

## Susunan frontend

Entry point berada di `applications/frontend/index.html` dan `src/main.jsx`. CSS dipisah di `src/styles/` (`tokens.css`, `office.css`, `panel.css`). Logika animasi karakter dan sprite keying diisolasi di `src/office-engine/` agar tidak memicu re-render React. Hasil build berada di `dist/` (di-ignore dari Git, dibangun lewat `npm run build`).
