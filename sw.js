// Task AI — service worker (PWA).
// CACHE_NAME dinaikkan setiap kali shell aplikasi berubah, supaya cache lama
// terhapus saat aktivasi dan pengunjung lama tidak terjebak di halaman lama.
// (Naik ke v2 pada 26 Nov 2026: perbaikan cache-first yang menyembunyikan
// tombol TTS + tampilan kredit setelah deploy baru. Naik ke v3 pada
// 27 Nov 2026: perbaikan konektor + jawaban AI + maskot + kredit 25/25.)
const CACHE_NAME = 'task-ai-v4';
const ASSETS = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // allSettled: kalau ikon belum ada di server, SW tetap terpasang
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // API selalu dari network — jangan cache /api/config supaya perubahan
  // env var (mis. SUPABASE_URL) langsung terbaca, bukan dari cache lama.
  if (new URL(event.request.url).pathname.startsWith('/api/')) return;
  // Navigasi / HTML: network-first — halaman selalu ambil versi terbaru
  // dari server; cache hanya cadangan kalau offline. Ini mencegah
  // pengunjung lama tetap mendapat halaman lama setelah deploy baru.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(event.request))
    );
    return;
  }
  // Aset lain (ikon, manifest, gambar maskot): cache-first seperti biasa.
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
