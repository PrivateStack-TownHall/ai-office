export const LIVE_ORIGIN = 'http://127.0.0.1:42817'
export const IS_LIVE = location.origin === LIVE_ORIGIN || Boolean(import.meta.env.DEV)
export const IDLE_MESSAGE = 'Klik karakter untuk memberi tugas'
export const TASK_POLL_MS = 800
export const GROUP_POLL_MS = 900
export const TELEGRAM_POLL_MS = 1600
export const REQUEST_TIMEOUT_MS = 10000
export const TELEGRAM_TIMEOUT_MS = 42000

export const OFFLINE_EXAMPLES = [
  '',
  'Ke pasar pagi membeli pita,\nSinggah sebentar membeli jamu.\nJika ingin meraih cita-cita,\nRajinlah menuntut ilmu.',
  'Halaman utama toko\n\nBagian atas berisi logo, pencarian, dan keranjang. Tampilkan satu foto produk unggulan dengan tombol “Lihat produk”. Susun produk populer dalam dua kolom di ponsel dan empat kolom di desktop.',
  'function emailValid(email) {\n  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())\n}\n\nPemeriksaan ini hanya memeriksa bentuk dasar alamat.',
  '1. Buka keranjang di ponsel, pilih alamat dan bayar. Pastikan nomor pesanan muncul.\n2. Kosongkan alamat. Pastikan aplikasi meminta alamat sebelum pembayaran.\n3. Ketuk Bayar dua kali. Pastikan hanya satu pesanan tercatat.'
]
