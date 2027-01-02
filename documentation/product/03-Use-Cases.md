# Use Cases

## UC-01: Meminta Vincent menjawab sendiri

**Aktor:** Pemilik.

1. Buka Tugas baru dan kosongkan pilihan agen.
2. Ajukan pertanyaan umum seperti “Karakter ada siapa saja?”
3. Vincent menyusun jawaban langsung.
4. Pemilik membuka detail hasil di panel.

## UC-02: Delegasi ke satu spesialis

**Aktor:** Pemilik dan satu spesialis.

1. Pilih Jacky, isi brief, lalu kirim.
2. Jacky menerima pekerjaan dan membuat laporan.
3. Pemilik membuka hasil dari panel, amplop, atau riwayat aktivitas.

## UC-03: Delegasi paralel

**Aktor:** Pemilik, Vincent, dan dua sampai empat spesialis.

1. Pilih beberapa agen di Tugas baru.
2. Vincent mengumpulkan tim di papan briefing.
3. Setiap spesialis mengirimkan laporannya.
4. Vincent meninjau laporan dan menyediakan hasil gabungan.

## UC-04: Serah terima hasil

1. Buka hasil tugas yang sudah selesai.
2. Pilih Delegasikan hasil.
3. Pilih agen penerima dan lampiran hasil sumber.
4. Buka detail tugas baru untuk melihat hasil lanjutan.

## UC-05: Mengobrol dengan NPC

1. Klik Zukky di meja admin atau Tommy di pantry.
2. Jika tidak ada pekerjaan aktif, satu agen senggang berjalan menuju NPC.
3. NPC menghadap pengunjung dan menampilkan percakapan singkat.
4. Agen kembali ke tempatnya setelah dialog.

## UC-06: Mengirim lewat Telegram

1. Buka panel Telegram, simpan token BotFather, lalu pasangkan chat pribadi pemilik.
2. Kirim perintah `/tugas <brief>` atau brief biasa.
3. Periksa fase melalui web atau `/status`.
4. Vincent mengirim hasil review ke chat asal.

## Kriteria penerimaan

- Tugas kosong ditolak validasi.
- Pilihan agen dan penulis laporan cocok.
- Tugas tim tidak dianggap selesai sebelum laporan dan review tersedia.
- Kegagalan provider tercatat pada detail tugas.
- Bot hanya melayani chat pemilik yang telah dipasangkan.
