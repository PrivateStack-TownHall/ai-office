# Dokumentasi AI Office

Dokumen dikelompokkan berdasarkan topik agar kebutuhan produk, workflow, teknis, dan operasi mudah ditemukan.

## Produk

- [Business Requirements Document](product/01-BRD.md) — tujuan bisnis dan batas cakupan.
- [Product Requirements Document](product/02-PRD.md) — kebutuhan fungsional dan kriteria penerimaan.
- [Use cases](product/03-Use-Cases.md) — skenario pengguna serta perilaku yang diharapkan.
- [Dialog karakter](../applications/frontend/src/office-engine/dialogue.js) — 150 kalimat berdasarkan karakter, peran, aktivitas, dan ekspresi sprite.

## Workflow

- [Alur delegasi dan review](workflow/04-Workflow.md) — dari brief masuk sampai Vincent mengirim hasil.

## Teknis

- [Arsitektur dan DFD](technical/05-Architecture-and-DFD.md) — komponen, endpoint, serta aliran data.
- [Firestore dan keamanan](technical/06-Firestore-Schema-and-Security.md) — penyimpanan, batas keamanan, dan emulator.

## Operasi

- [Deployment dan operasi](operations/07-Deployment-and-Operations.md) — setup, provider AI, Telegram, dan pemulihan.
- [Peluncur AI Office](operations/scripts/Buka%20AI%20Office.cmd) — implementasi utama skrip Windows.
- [Peluncur Firestore lokal](operations/scripts/Buka%20Firestore%20Lokal.cmd) — implementasi utama skrip emulator.

Pintasan Buka AI Office.cmd dan Buka Firestore Lokal.cmd tetap berada di root proyek. Keduanya meneruskan eksekusi ke skrip di operations/scripts/.
