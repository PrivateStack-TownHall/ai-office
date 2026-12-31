# AI Office

Kantor virtual untuk memberi tugas kepada tim AI, mengikuti delegasi di denah, dan membuka hasil kerja dari meja Vincent.

**Mulai di Windows.** Klik dua kali `Buka AI Office.cmd`, lalu buka [kantor lokal](http://127.0.0.1:42817/). Mode AI memakai Node.js dan sesi Codex CLI milik pengguna Windows yang menjalankan server. Untuk mencoba, klik Jacky dan kirim “Buat satu pantun ABAB tentang kopi pagi”.

Skrip dari folder utama: `npm start` (jalankan server), `npm run build` (bangun ulang `AI-Office.html`), dan `npm test` (jalankan pengujian backend & shared).

| Folder | Isi |
| --- | --- |
| `applications/shared/` | Definisi agen, aturan pemilihan tim (`agents.js`), dan serah terima hasil (`handoff.js`) untuk frontend dan backend. |
| `applications/frontend/` | Sumber antarmuka modular (`src/scripts/{icons,sprites,scene,group,app,panel,telegram}.js`), skrip build, `package.json`, dan output mandiri di `public/AI-Office.html`. |
| `applications/backend/` | Server Node.js (`src/config.cjs`, `src/codex-runner.cjs`, `src/office-server.cjs`), arsip Firestore (`src/report-archive.cjs`), integrasi Telegram (`src/telegram/telegram.cjs`), aturan Firestore, dan pengujian (`tests/`). |
| `designs/` | Denah aktif di `floor-plans/`, sprite aktif di `character-sprites/`, file referensi/cadangan di `reference/`, dan tempat konsep antarmuka di `ui-concepts/`. |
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
