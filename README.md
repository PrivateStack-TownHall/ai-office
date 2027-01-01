# AI Office

Kantor virtual untuk memberi tugas kepada tim AI, mengikuti delegasi di denah, dan membuka hasil kerja dari meja Vincent.

**Mulai di Windows.** Klik dua kali `Buka AI Office.cmd`, lalu buka [kantor lokal](http://127.0.0.1:42817/). Mode AI memakai Node.js dan sesi Codex CLI milik pengguna Windows yang menjalankan server. Untuk mencoba, klik Jacky dan kirim “Buat satu pantun ABAB tentang kopi pagi”.

Skrip dari folder utama: `npm run dev` (dev server Vite dengan HMR di port 5173), `npm start` (jalankan server lokal di port 42817), `npm run build` (bangun React frontend ke `dist/`), dan `npm test` (jalankan pengujian backend & shared).

| Folder | Isi |
| --- | --- |
| `applications/shared/` | Definisi agen, aturan pemilihan tim (`agents.js`), dan serah terima hasil (`handoff.js`) untuk frontend dan backend. |
| `applications/frontend/` | Frontend **React + Vite (JavaScript)** dengan struktur `public/assets/`, `src/{styles,constants,utils,services,context,hooks,components,layouts,features,office-engine}/`, dan output build di `dist/`. |
| `applications/backend/` | Server Node.js (`src/config.cjs`, `src/codex-runner.cjs`, `src/office-server.cjs`), arsip Firestore (`src/firebase/report-archive.cjs`), integrasi Telegram (`src/telegram/telegram.cjs`), konfigurasi Firebase (`firebase.json`, `firestore.rules`), dan pengujian (`tests/`). |
| `designs/` | Denah aktif di `floor-plans/`, sprite aktif di `character-sprites/`, dan file referensi/cadangan di `reference/`. |
| `documentation/` | Tujuh dokumen produk, alur kerja, arsitektur, data, dan operasi. |
| `archive/` | Prototipe awal untuk referensi. |

## Panduan

1. [Tujuan bisnis dan ruang lingkup](documentation/01-BRD.md)
2. [Kebutuhan produk dan kriteria penerimaan](documentation/02-PRD.md)
3. [Skenario penggunaan](documentation/03-Use-Cases.md)
4. [Alur delegasi dan review](documentation/04-Workflow.md)
5. [Arsitektur dan aliran data](documentation/05-Architecture-and-DFD.md)
6. [Penyimpanan, keamanan, dan rencana Firestore](documentation/06-Firestore-Schema-and-Security.md)
7. [Menjalankan dan merawat aplikasi](documentation/07-Deployment-and-Operations.md)
