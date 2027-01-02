# Firestore and Security

## Perilaku saat ini

Firestore opsional, dikendalikan konfigurasi backend. Mode pengembangan emulator memakai project demo dan host lokal pada port 8187. Jika Firebase tidak diaktifkan, aplikasi berjalan memakai penyimpanan lokal tugas. Cloud Firestore memerlukan konfigurasi dan kredensial Admin SDK yang sesuai.

| Lokasi | Isi |
| --- | --- |
| `tasks/{taskId}` | Brief, fase, waktu, hasil review, metadata provider, dan status tugas. |
| `tasks/{taskId}/reports/{agentName}` | Status serta hasil setiap agen tim. |
| `agentReports/{reportId}` | Arsip laporan agen yang diselesaikan. |
| `applications/backend/.data/` | Fallback lokal, antrean sinkronisasi, pairing, dan data operasi bot. |

Struktur dokumen persis mengikuti objek task yang dibuat backend dan dapat berkembang bersama skema tugas.

## Batas keamanan

- Server hanya listen pada loopback untuk penggunaan lokal.
- Endpoint perubahan tugas memvalidasi origin, host, content type, dan payload.
- Token bot disimpan pada komputer lokal dengan Windows DPAPI.
- Jangan masukkan token, kredensial Firebase, atau isi file rahasia ke Git.
- Jangan mengarahkan konfigurasi cloud ke proyek bersama tanpa rules, identitas pemilik, dan hak akses yang dirancang khusus.
- Firestore rules dalam repository menutup akses klien langsung. Operasi server memakai Admin SDK.

## Emulator

Konfigurasi emulator disimpan dalam `applications/backend/firebase.json`. Peluncur `Buka Firestore Lokal.cmd` membuka emulator lokal pada port 8187. Data emulator berada di `.data/`, yang diabaikan Git.

Untuk mengaktifkan adapter Firestore lokal, gunakan nilai emulator dan project demo yang dijelaskan di `applications/backend/.env.example`, kemudian mulai ulang backend. Periksa `/health` untuk melihat status store.

## Cadangan dan migrasi

Cadangkan `applications/backend/.data/` ketika backend berhenti dan sebelum mengganti lokasi store. Web history pada mode demo dapat berada di localStorage browser. Sebelum migrasi cloud, tambahkan autentikasi pemilik, aturan akses per pengguna, kebijakan retensi, dan rencana pemulihan.
