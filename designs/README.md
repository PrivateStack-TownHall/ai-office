# Desain AI Office

Folder ini menyimpan banner, sumber visual aplikasi, dan bahan referensi desain.

## Banner

ai-office-banner.png adalah banner pixel art untuk README utama. Aset ini hanya dipakai sebagai dokumentasi dan tidak mengubah tampilan runtime.

## Aset aplikasi

| Sumber desain | Penggunaan |
| --- | --- |
| floor-plans/briefing-wide.png | Denah 16:9 versi lama untuk referensi. |
| floor-plans/briefing-sydney.png | Denah aktif dengan Harbour Bridge di kiri, Opera House di kanan, dua sofa tiga dudukan sejajar, dan lukisan di dinding kanan pantry. |
| character-sprites/* sprites.png | Sprite sheet Vincent, Jacky, Clara, Marco, dan Nancy. Frontend mengambil frame langsung dari sheet. |
| character-sprites/zukky.png | Sumber sprite Zukky. Runtime memakai atlas terpotong 384×512. |
| character-sprites/tommy.png | Sumber sprite Tommy. Runtime memakai atlas terpotong 384×512. |

Denah dan sprite agen saat ini identik dengan aset runtime. Sumber NPC Zukky dan Tommy berukuran lebih besar; runtime menormalisasi grid 4×4 menjadi frame 96×128. Jika sumber NPC berubah, hasil runtime perlu dibuat ulang dengan ukuran dan susunan tersebut.

Setelah memperbarui sumber desain, perbarui aset runtime yang sesuai lalu jalankan npm run build.

## Bahan referensi

Folder reference/ menyimpan konsep serta denah lama yang tidak dimuat aplikasi.

## Aturan penataan

Simpan sumber final di folder temanya. Simpan konsep dan versi lama yang masih berguna di reference/, terpisah dari aset aktif.
