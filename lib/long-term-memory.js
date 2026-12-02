// Task AI — Memori Jangka Panjang (v1, 29 Nov 2026).
//
// Catatan yang ditulis PENGGUNA SENDIRI di Pengaturan → Memori:
// siapa pengguna, gaya jawaban yang disukai, yang lagi dipelajari /
// dikerjakan, keputusan yang dibuat, fakta yang diminta diingat, dan
// hal yang jangan dilakukan. TIDAK masuk: seluruh isi chat, kata
// sandi, kunci, atau data sensitif.
//
// Penyimpanan: HANYA di perangkat pengguna (localStorage
// taskai_memory_v1). v1 TIDAK pakai Supabase, TIDAK pakai identitas /
// login. Server tidak menyimpan apa pun — teks memori dikirim tiap
// request chat dan ditempel ke system prompt supaya model mengingatnya.
// Memori kosong = tidak ada perubahan perilaku.
//
// Aturan "Selalu tanyakan" FAJAR: model TIDAK BOLEH menulis memori
// sendiri tanpa persetujuan pengguna — v1 hanya tulis/edit manual
// oleh pengguna lewat panel Pengaturan. Tidak ada penulisan otomatis.

export const MEMORY_KEY = 'taskai_memory_v1';

// Batas panjang: 2000 karakter (~500 token) — teks raksasa tidak
// boleh menelan kuota token tiap request.
export const MEMORY_MAX_CHARS = 2000;

/**
 * Bersihkan + batasi teks memori. Bukan string / kosong -> ''.
 * Dipakai server (sebelum masuk system prompt) dan client.
 */
export function sanitizeMemory(text) {
  if (typeof text !== 'string') return '';
  return text.trim().slice(0, MEMORY_MAX_CHARS);
}

/**
 * Blok system prompt untuk memori. Kosong -> '' (tanpa perubahan
 * perilaku — system prompt sama persis seperti tanpa memori).
 */
export function memorySystemText(memory) {
  const clean = sanitizeMemory(memory);
  if (!clean) return '';
  return (
    'MEMORI JANGKA PANJANG — catatan yang ditulis pengguna sendiri di Pengaturan → Memori ' +
    '(tersimpan di perangkatnya, bukan ingatanmu dari chat ini):\n' +
    clean +
    '\nPakai catatan ini sebagai konteks tentang pengguna — siapa dia, gaya jawaban yang dia suka, ' +
    'yang sedang dia pelajari/kerjakan, keputusan yang dia buat, dan hal yang jangan dilakukan. ' +
    'Jangan pernah mengarang isi memori di luar catatan ini, dan jangan menulis atau mengubah memori ini sendiri.'
  );
}
