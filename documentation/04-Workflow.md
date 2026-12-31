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

**Web.** Browser mengatur urutan delegasi, mengirim permintaan ke backend, dan memeriksa status sampai hasil tersedia. Untuk tim, spesialis mengerjakan bagian masing-masing secara paralel. Browser mengajukan review setelah semua laporan diterima. Biarkan tab kantor terbuka agar alur web berjalan sampai selesai.

**Telegram.** Backend menerima pesan, memilih spesialis dari nama atau kata kunci, menyimpan tugas, dan menjalankannya. Jika petunjuk spesialis tidak ditemukan, tugas diberikan kepada Jacky. Backend mengumpulkan laporan, meminta review Vincent, lalu mengantrekan balasan. Alur ini dapat berjalan saat tab ditutup selama server tetap aktif.

**Membaca denah.** Karakter yang bergerak saat santai tidak selalu sedang mengerjakan brief. Untuk mengetahui apakah tugas sudah selesai, lihat fase dan hasil pada detail tugas. Fase selesai menyatakan hasil sudah dibuat. Riwayat Telegram juga mencatat pengiriman balasan.

## Serah terima hasil antaragen

Dari hasil yang selesai, pilih **Delegasikan hasil**. Periksa penerima dan pilihan **Hasil yang diteruskan**. Tugas baru menyimpan salinan hasil lengkap beserta brief, nama penulis dan ID sumber. Pemilihan hasil tertentu berguna jika Marco sudah mengerjakan beberapa pekerjaan.

Untuk dua langkah dalam satu instruksi, gunakan “Marco buat fungsi total, lalu Leticia cek hasilnya”. Marco menyelesaikan bagian pertama sebelum Leticia menerima kode. Jika Marco gagal atau tugas dibatalkan, review berhenti. Untuk dua instruksi terpisah, “Leticia cek hasil Marco” memakai hasil Marco terakhir yang sudah selesai pada riwayat kanal itu.

Di Telegram, balas pesan tugas asal atau review yang dikirim Vincent dengan “Leticia cek hasil Marco”. Dalam alur Telegram, Vincent tetap memberikan review akhir. Leticia melakukan inspeksi kode secara statis.
