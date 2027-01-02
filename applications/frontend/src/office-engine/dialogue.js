// Short, state-specific lines keep the office readable while sprites animate.
// The five agents have ten expressions/activities with two lines each (100).
// Zukky and Tommy each have five conversation states with five lines (50).
export const CHARACTER_DIALOGUE = Object.freeze({
  Vincent: {
    idle: ['Aku cek antrean tugas sebentar.', 'Semua laporan punya tempat di mejaku.'],
    walking: ['Aku menuju papan delegasi.', 'Sebentar, brief ini kuantar ke tim.'],
    thinking: ['Kita pecah tugas ini menjadi langkah kecil.', 'Aku cocokkan tujuan dengan keahlian tim.'],
    talking: ['Bagian mana yang ingin kamu mulai lebih dulu?', 'Apa yang perlu kita bereskan bersama?'],
    working: ['Aku menyatukan jawaban tim sekarang.', 'Biar kuperiksa lagi setiap detail laporan.'],
    phone: ['Telegram masuk, aku baca brief-nya.', 'Aku teruskan permintaan ini ke tim.'],
    success: ['Bagus, laporannya sudah terkumpul!', 'Review selesai, hasilnya siap kubagikan.'],
    error: ['Ada laporan yang belum berhasil kuterima.', 'Kita cek koneksi sebelum mengirim ulang.'],
    resting: ['Kopi hitam dulu, lalu kulanjutkan review.', 'Sip, nanti kita lanjutkan bersama.'],
    surprised: ['Oh, ada tugas baru masuk!', 'Wah, brief-nya ternyata menarik!']
  },
  Jacky: {
    idle: ['Aku simpan catatan riset ini dulu.', 'Rak referensi kita makin penuh.'],
    walking: ['Aku bawa pertanyaan ini ke meja riset.', 'Ada petunjuk baru di ruang sebelah.'],
    thinking: ['Aku bandingkan sumbernya satu per satu.', 'Kata kuncinya mungkin ada di detail kecil.'],
    talking: ['Aku menemukan sumber yang mungkin membantu.', 'Mau lihat ringkasan temuanku?'],
    working: ['Aku sedang merangkum temuan penting.', 'Sumber kedua mendukung kesimpulan ini.'],
    phone: ['Aku cari catatan lama di ponsel.', 'Pesan masuk, mungkin ada referensi tambahan.'],
    success: ['Temuannya sudah kurangkum dengan rapi.', 'Sumber utama berhasil kutemukan!'],
    error: ['Tautan sumbernya belum bisa kubuka.', 'Hasil pencarian ini perlu diverifikasi lagi.'],
    resting: ['Satu kopi hitam, tolong.', 'Oke, aku bantu cek detailnya.'],
    surprised: ['Oh, topik riset baru!', 'Wah, pertanyaannya punya banyak sudut menarik!']
  },
  Clara: {
    idle: ['Aku sedang mengamati palet warna kantor.', 'Sketsa kecil sering memunculkan ide besar.'],
    walking: ['Aku bawa sketsa ini ke studio.', 'Sebentar, aku cari sudut pandang yang pas.'],
    thinking: ['Ruang kosong ini bisa dibuat lebih lega.', 'Aku sedang mencari bentuk yang terasa ramah.'],
    talking: ['Aku punya dua ide visual untuk dicoba.', 'Mau lihat sketsa yang baru kubuat?'],
    working: ['Aku rapikan komposisi dan jaraknya.', 'Kontras tombolnya kubuat lebih jelas.'],
    phone: ['Aku cek foto referensi yang dikirim.', 'Pesan desainnya sudah masuk ke ponselku.'],
    success: ['Rancangan akhirnya terasa seimbang!', 'Konsep visualnya siap untuk ditinjau.'],
    error: ['Ukuran elemen ini belum konsisten.', 'Warna teksnya kurang kontras; aku perbaiki.'],
    resting: ['Boleh buatkan latte hangat?', 'Sip, nanti kubantu rapikan.'],
    surprised: ['Oh, brief desain yang baru!', 'Wah, ada ruang untuk ide yang lebih segar!']
  },
  Marco: {
    idle: ['Aku simpan perubahan sebelum lanjut.', 'PC kanan siap kalau meja ini penuh.'],
    walking: ['Aku pindah sebentar ke PC sebelah.', 'Ada bagian kode yang ingin kucek dekat server.'],
    thinking: ['Aku telusuri alurnya dari input ke hasil.', 'Sepertinya ada edge case yang terlewat.'],
    talking: ['Aku sudah merapikan alur dasarnya.', 'Mau lihat perubahan kode yang kubuat?'],
    working: ['Aku susun fungsi kecil yang bisa dipakai ulang.', 'Validasi inputnya sedang kutambahkan.'],
    phone: ['Aku cek laporan bug yang masuk.', 'Detail error-nya sudah kubaca dari Telegram.'],
    success: ['Perubahannya sudah jalan sesuai alur.', 'Kode selesai, sekarang siap direview.'],
    error: ['Build-nya gagal pada satu modul.', 'Aku menemukan error dan sedang melacak sumbernya.'],
    resting: ['Kopi hitam satu, tanpa gula.', 'Oke, nanti kucek alurnya.'],
    surprised: ['Oh, ada permintaan coding baru!', 'Wah, kasus ini perlu kupetakan dulu!']
  },
  Nancy: {
    idle: ['Aku rapikan daftar cek pengujian.', 'Catatan bug terakhir sudah kusimpan.'],
    walking: ['Aku bawa skenario uji ke meja QA.', 'Sebentar, aku menuju ruang pemeriksaan.'],
    thinking: ['Aku cari jalur yang belum diuji.', 'Bagaimana kalau pengguna mengirim data kosong?'],
    talking: ['Aku menemukan satu skenario penting untuk diuji.', 'Mau lihat catatan QA-ku?'],
    working: ['Aku periksa hasilnya di beberapa skenario.', 'Setiap temuan kutulis supaya mudah diulang.'],
    phone: ['Aku buka laporan bug dari ponsel.', 'Pesan pengujian masuk, aku catat dulu.'],
    success: ['Skenario utama lolos pemeriksaan!', 'Catatan QA sudah siap untuk Vincent.'],
    error: ['Hasilnya belum bisa diverifikasi.', 'Langkah ini masih gagal pada kasus tepi.'],
    resting: ['Teh hangat satu, tolong.', 'Baik, aku catat dan verifikasi lagi.'],
    surprised: ['Oh, ada fitur baru untuk diuji!', 'Wah, skenario ini belum pernah kita coba!']
  },
  Zukky: {
    idle: ['Aku cek jadwal ruang rapat dulu.', 'Surat masuk sudah kususun berdasarkan prioritas.', 'Papan agenda hari ini masih terbuka.', 'Aku rapikan berkas sebelum tamu datang.', 'Kalender tim sudah kuperbarui pagi ini.'],
    greeting: ['Halo, selamat datang di meja admin!', 'Hai, perlu kubantu mencarikan ruang?', 'Selamat datang, silakan sampaikan keperluannya.', 'Halo! Vincent sedang ada di papan delegasi.', 'Hai, aku siap membantu sebentar.'],
    schedule: ['Ruang riset kosong setelah sesi ini.', 'Jadwal review tim tersedia siang nanti.', 'Aku catat kabarnya dan teruskan ke Vincent.', 'Ruang rapat bisa dipakai setelah briefing.', 'Agendanya sudah kuperbarui untuk tim.'],
    response: ['Baik, informasinya sudah kusampaikan.', 'Sudah beres, aku catat di agenda.', 'Sip, nanti kuingatkan sebelum waktunya.', 'Terima kasih, berkasnya sudah kuterima.', 'Siap, aku bantu teruskan pesannya.'],
    surprised: ['Oh, ada permintaan mendadak!', 'Wah, tamunya datang lebih cepat!', 'Eh, jadwalnya berubah hari ini?', 'Oh, ada catatan baru untuk agenda!', 'Wah, banyak pesan masuk sekaligus!']
  },
  Tommy: {
    idle: ['Mesin kopi siap untuk pesanan berikutnya.', 'Aroma kopi bikin pantry terasa hangat.', 'Aku cek stok biji kopi sebentar.', 'Cangkir bersih sudah kusiapkan.', 'Airnya sedang kupanaskan lagi.'],
    greeting: ['Halo! Mau pesan minuman apa?', 'Selamat datang di pantry, silakan pilih.', 'Hai, kopinya mau dibuat seperti biasa?', 'Halo, aku baru menyiapkan seduhan segar.', 'Hai! Mau yang hangat atau dingin?'],
    order: ['Baik, langsung kubuatkan.', 'Siap, pesananmu sedang kusiapkan.', 'Permintaanmu sudah kucatat.', 'Minuman hangatnya sebentar lagi siap.', 'Nanti kutaruh di sisi meja ini.'],
    response: ['Silakan dinikmati selagi hangat.', 'Sudah siap, hati-hati cangkirnya panas.', 'Sama-sama, semoga harimu lancar.', 'Kalau mau tambah air, bilang saja.', 'Pesanan berikutnya boleh antre di sini.'],
    celebration: ['Latte art-nya pas sekali hari ini!', 'Pesanan tim selesai tepat waktu!', 'Asyik, mesin kopinya bekerja mulus!', 'Semua cangkir sudah kembali bersih.', 'Wah, pantry ramai dan suasananya seru!']
  }
})

export const DIALOGUE_LINE_COUNT = Object.values(CHARACTER_DIALOGUE)
  .flatMap(states => Object.values(states))
  .reduce((total, lines) => total + lines.length, 0)

const activityAliases = {
  talk: 'talking',
  speak: 'talking',
  review: 'working',
  reviewing: 'working',
  work: 'working',
  done: 'success',
  completed: 'success',
  rest: 'resting',
  walk: 'walking',
  research: 'working',
  design: 'working'
}

const lastSelection = new Map()
const nextVariant = new Map()

export function dialogueFor(name, activity = 'idle', cycle = undefined) {
  const person = Object.keys(CHARACTER_DIALOGUE).find(key => key.toLowerCase() === String(name).toLowerCase()) || 'Vincent'
  const stateName = String(activity || 'idle').toLowerCase()
  const state = activityAliases[stateName] || stateName
  const lines = CHARACTER_DIALOGUE[person][state] || CHARACTER_DIALOGUE[person].idle
  let index

  if (Number.isFinite(cycle)) {
    index = Math.abs(Math.trunc(cycle)) % lines.length
  } else {
    const previous = lastSelection.get(person)
    if (previous?.state === state) return lines[previous.index] || lines[0]
    const key = person + ':' + state
    index = nextVariant.get(key) || 0
    nextVariant.set(key, (index + 1) % lines.length)
  }

  lastSelection.set(person, {state, index})
  return lines[index] || lines[0]
}

export function workPoseFor(name) {
  const poses = {Jacky: 'research', Clara: 'design', Marco: 'work', Nancy: 'review'}
  return poses[name] || 'work'
}
