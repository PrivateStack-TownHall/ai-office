# Product Requirements Document

## Produk

Aplikasi web kantor virtual 16-bit yang membantu pemilik mendelegasikan tugas ke agen AI melalui denah atau panel kerja. Bot Telegram menyediakan kanal input dan output tambahan untuk pemilik yang memasangkannya.

## Peran

| Nama | Peran | Kapabilitas |
| --- | --- | --- |
| Vincent | Manajer | Menjawab pertanyaan langsung, mengatur delegasi, dan meninjau kerja tim. |
| Jacky | Researcher | Riset dan penulisan. |
| Clara | Designer | Konsep visual dan desain antarmuka. |
| Marco | Developer | Kode dan pekerjaan pengembangan. |
| Nancy | QA & QC | Review kualitas dan skenario pengujian. |
| Zukky | Admin NPC | Menjaga meja administrasi dan mengobrol dengan agen senggang. |
| Tommy | Barista NPC | Berjaga di pantry dan mengobrol dengan agen senggang. |

NPC tidak menerima tugas AI. Klik NPC meminta agen senggang datang berinteraksi.

## Kebutuhan fungsional

1. Papan kerja menampilkan denah rasio 16:9 dan animasi karakter.
2. Pengguna bisa memilih satu sampai empat spesialis untuk brief. Pertanyaan umum bisa dijawab Vincent.
3. Laporan tim ditampilkan per agen. Vincent membuat review setelah laporan agen tersedia.
4. Hasil dapat dibuka dari panel, notifikasi/amplop, dan aktivitas.
5. Telegram dipasangkan lewat token bot dan chat pribadi pemilik.
6. Backend menyediakan provider Codex, Gemini OAuth/API, dan endpoint OpenAI-compatible sesuai konfigurasi.
7. NPC tetap di lokasi dan dapat menampilkan dialog saat agen berkunjung.

## Kualitas

- Antarmuka mengikuti ukuran layar tanpa memotong denah.
- Keyboard dapat menutup modal dan fokus kembali dengan baik.
- API memvalidasi brief, agen, origin, dan format payload.
- Rahasia disimpan di backend lokal, bukan dikirim ke frontend.

## Kriteria penerimaan

- Tugas satu agen menghasilkan jawaban dan dapat dibuka kembali.
- Tugas empat agen memperlihatkan delegasi, laporan tim, dan review.
- Handoff meneruskan hasil sumber sesuai pemilihan pengguna.
- Klik Zukky atau Tommy meminta kunjungan agen senggang.
- Perintah pengembangan default membuka Vite pada port 5005.
