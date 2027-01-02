# Alur delegasi dan pengembalian hasil

```mermaid
flowchart TD
    A[Brief dari web atau Telegram] --> B[Pilih spesialis]
    B --> C[Agen mengerjakan brief]
    C --> D{Semua laporan berhasil?}
    D -->|Ada yang gagal| E[Tampilkan kegagalan]
    D -->|Ya| F{Perlu review Vincent?}
    F -->|Tugas tim web atau semua tugas Telegram| G[Vincent merangkum dan meninjau]
    F -->|Satu spesialis di web| H[Jawaban spesialis tersedia]
    G --> I[Hasil tersedia di detail tugas]
    H --> I
    I -->|Asal Telegram| J[Kirim review ke chat pemilik]
```

**Web.** Backend mengatur seluruh urutan delegasi, menjalankan agen secara paralel maupun berurutan, menyimpan progres ke Firestore, dan mengirim pembaruan langsung ke browser melalui SSE (`GET /events`, dengan fallback polling). Untuk satu spesialis di web, jawaban spesialis langsung selesai tanpa review Vincent; untuk tim 2–4 agen, Vincent meninjau semua laporan. Tugas web tetap berjalan di server meskipun tab browser ditutup.

**Telegram.** Backend menerima pesan, memilih spesialis dari nama atau kata kunci, menyimpan tugas, dan menjalankannya. Jika petunjuk spesialis tidak ditemukan, tugas diberikan kepada Jacky. Backend mengumpulkan laporan, meminta review Vincent, lalu mengantrekan balasan. Alur ini dapat berjalan saat tab ditutup selama server tetap aktif.

**Membaca denah.** Karakter yang bergerak saat santai tidak selalu sedang mengerjakan brief. Untuk mengetahui apakah tugas sudah selesai, lihat fase dan hasil pada detail tugas. Fase selesai menyatakan hasil sudah dibuat beserta informasi provider & model AI yang menjawab. Riwayat Telegram juga mencatat pengiriman balasan.

## Serah terima hasil antaragen

Dari hasil yang selesai, pilih **Delegasikan hasil**. Periksa penerima dan pilihan **Hasil yang diteruskan**. Tugas baru menyimpan salinan hasil lengkap beserta brief, nama penulis dan ID sumber. Pemilihan hasil tertentu berguna jika seorang agen sudah mengerjakan beberapa pekerjaan.

Untuk dua langkah dalam satu instruksi, gunakan pola urutan antar pasangan spesialis mana saja, misalnya “Marco buat fungsi total, lalu Leticia cek hasilnya” atau “Jacky riset kopi, lalu Clarisa buat konsep poster”. Agen pertama menyelesaikan bagian awal sebelum agen kedua menerima hasilnya. Jika langkah pertama gagal atau tugas dibatalkan, langkah berikutnya berhenti. Untuk dua instruksi terpisah, rujukan seperti “Leticia cek hasil Marco” atau “Clarisa kembangkan hasil Jacky” memakai hasil terakhir agen sumber yang sudah selesai.

Di Telegram, balas pesan tugas asal atau review yang dikirim Vincent untuk meneruskan hasilnya. Dalam alur Telegram, Vincent tetap memberikan review akhir. Leticia melakukan inspeksi kode secara statis.
