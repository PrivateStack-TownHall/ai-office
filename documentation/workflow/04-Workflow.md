# Workflow

## Delegasi web

```mermaid
flowchart TD
  A[Brief web] --> B{Rute}
  B -->|Pertanyaan umum| C[Vincent menjawab]
  B -->|Satu spesialis| D[Agen mengerjakan]
  B -->|Tim 2 sampai 4 agen| E[Agen bekerja paralel]
  E --> F[Laporan tiap agen]
  F --> G[Vincent meninjau]
  C --> H[Hasil tersedia]
  D --> H
  G --> H
```

Frontend mengirim brief ke backend. Orkestrator memilih direct answer, spesialis tunggal, tim paralel, atau urutan handoff. Untuk satu spesialis di web, jawabannya langsung menjadi hasil. Tugas tim menunggu seluruh laporan sebelum review Vincent. Progres dikirim ke browser melalui SSE dan polling cadangan.

## Delegasi Telegram

Bridge Telegram membaca pesan dari chat yang dipasangkan. Brief, laporan agen, review, dan antrean balasan dicatat di penyimpanan yang dikonfigurasi. Untuk tugas tim maupun tugas Telegram, Vincent mengirim review akhir ke chat pemilik. Proses berjalan selama backend aktif.

## Handoff berurutan

Pola “Marco membuat kode, lalu Nancy memeriksa hasilnya” menjalankan tahap kedua hanya setelah hasil tahap pertama tersedia. Handoff juga dapat dibuat dari detail hasil melalui pilihan lampiran, sehingga pengguna memilih laporan sumber dengan jelas.

## Animasi dan status

NPC bukan agen AI dan tidak masuk antrean tugas. Klik NPC meminta satu karakter senggang berkunjung. Posisi agen santai tidak menunjukkan progres pekerjaan. Fase dan hasil pada detail tugas menentukan status sebenarnya.
