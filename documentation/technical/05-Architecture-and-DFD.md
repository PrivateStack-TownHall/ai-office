# Architecture and Data Flow

## Diagram komponen

```mermaid
flowchart LR
  U[Browser pemilik] <--> FE[React frontend]
  FE <--> API[Node.js backend lokal]
  TG[Telegram pemilik] <--> BOT[Telegram bridge]
  API <--> BOT
  API --> ORCH[Task orchestrator]
  BOT --> ORCH
  ORCH --> ROUTER[Provider router]
  ROUTER --> CODEX[Codex CLI]
  ROUTER --> GEMINI[Gemini OAuth atau API]
  ROUTER --> COMP[OpenAI-compatible API]
  ORCH --> STORE[Task store]
  STORE --> FS[(Firestore bila dikonfigurasi)]
  BOT --> LOCAL[(Penyimpanan lokal)]
```

## Modul

| Modul | Tanggung jawab |
| --- | --- |
| `applications/shared/` | Definisi agen, pilihan tim, dan handoff lintas frontend/backend. |
| `applications/frontend/src/` | React UI, modal reusable, task/team/Telegram, API client, dan state aplikasi. |
| `applications/frontend/src/office-engine/` | Gerak karakter, jalur, sprite, status NPC, serta animasi denah tanpa re-render setiap frame. |
| `applications/backend/src/office-server.cjs` | HTTP server lokal, aset build, endpoint API, validasi origin, dan SSE. |
| `applications/backend/src/task-orchestrator.cjs` | Menjalankan tugas tunggal, paralel, berurutan, dan review. |
| `applications/backend/src/ai/` | Provider adapter dan fallback. |
| `applications/backend/src/telegram/` | Pairing pemilik, perintah, polling update, dan antrean pesan keluar. |
| `applications/backend/src/firebase/` | Adapter task store dan arsip laporan Firestore. |

## Endpoint lokal

- `GET /` menyajikan frontend hasil build.
- `GET /health` menampilkan kesiapan server dan provider.
- `GET /events` mengirim perubahan tugas melalui SSE.
- `GET /api/tasks` membaca tugas web.
- `POST /api/tasks` membuat tugas web.
- `POST /api/tasks/:id/read` dan `POST /api/tasks/:id/cancel` memperbarui tugas.
- `POST /tasks` menangani pekerjaan agen dan polling.
- `POST /telegram` mengatur integrasi Telegram.

## Konfigurasi port

Backend listen di `127.0.0.1:42817`. Vite dev server default di port `5005` dan mem-proxy rute backend. Port backend dapat berubah bila kode server mengubahnya.

## Catatan data flow

Web menggunakan backend sebagai pemilik siklus tugas saat mode live. localStorage masih mendukung demo/offline dan tanda baca Telegram tertentu. Firestore dijalankan hanya saat dikonfigurasi. Token bot tetap disimpan lokal dengan perlindungan DPAPI Windows.
