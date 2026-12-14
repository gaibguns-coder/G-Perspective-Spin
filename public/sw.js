/* Service worker G-Perspective-Spin — diperlukan supaya peramban menawarkan
   pemasangan aplikasi (ikon sendiri di HP/desktop) dan situs tetap terbuka tanpa jaringan.
   Hanya berkas dari alamat situs ini yang disimpan; gambar dan musik dari Supabase
   selalu diambil segar agar suntingan admin langsung terlihat. */
/* v24: cangkang galeri, portofolio, dan konsol berganti hash aset (penangkap kunjungan
   + panel Pengunjung) — tanpa kenaikan nama, pengunjung lama tetap disajikan berkas lama. */
const NAMA_CACHE = 'gspin-v24';
const INTI = [
  '/',
  '/index.html',
  '/portofolio.html',
  '/ceopusat',
  '/ceopusat/',
  '/manifest.webmanifest',
  '/logo.png',
  /* Gambar pratinjau tautan (`og-galeri.png`, `og-portofolio.png`) sengaja TIDAK di-
     precache: keduanya hanya disebut di `<meta>`, jadi yang mengambilnya perayap — dan
     perayap tidak pernah memasang service worker. Memasukkan 509 kB yang tak pernah
     diminta pengunjung hanya memperlambat pemasangan aplikasi. */
  '/favicon.png',
  /* Kartu galeri disimpan dalam WebP, bukan PNG: `<picture>` memang meminta WebP
     lebih dulu, jadi itulah yang harus ada di luring. 2,6 MB PNG jadi 310 KB WebP.
     PNG-nya tetap dilayan dari jaringan untuk peramban yang tak mengenal WebP.
     Ganti isi salah satu berkas di bawah = naikkan NAMA_CACHE, kalau tidak
     pengunjung lama terus melihat gambar lama yang sudah dibuang. */
  '/karya/galeri-3d.webp',
  '/karya/deconstruction-store.webp',
  '/karya/harvest-days.webp',
  '/karya/nexora-business-os.webp',
  '/karya/arunika-reservasi.webp',
  '/karya/pamong-administrasi.webp',
  '/karya/saung-profil-perusahaan.webp',
  '/karya/sasareng.webp',
  '/karya/kapas-lintang.webp',
  '/karya/paguron.webp',
  '/karya/balekota-properti.webp',
  /* Hanya gambar utama kartu yang diunduh di muka. Gambar detail yang diisi
     migrasi 0016 diminta saat layar penuh dibuka, lalu diambil alih oleh
     cache runtime pada fetch handler di bawah. */
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(NAMA_CACHE)
      .then(cache => cache.addAll(INTI))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(nama => Promise.all(nama.filter(n => n !== NAMA_CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const permintaan = event.request;
  if (permintaan.method !== 'GET') return;

  const url = new URL(permintaan.url);
  if (url.origin !== self.location.origin) return;

  if (permintaan.mode === 'navigate') {
    // Halaman galeri dan halaman portofolio disimpan terpisah, supaya luring membuka
    // halaman yang terakhir dilihat, bukan selalu index.
    const kunci = url.pathname;
    event.respondWith(
      fetch(permintaan)
        .then(async jawaban => {
          if (!jawaban.ok && kunci !== '/index.html') {
            // Host hanya mem-fallback alamat berakhiran garis miring, jadi /ceopusat
            // dibalas 404. Dokumen root memutuskan sendiri apakah ia menampilkan
            // galeri atau konsol, jadi 404 itu ditukar dengan index tanpa 404 di layar.
            const cadangan = (await caches.match('/index.html')) || (await fetch('/index.html').catch(() => null));
            if (cadangan && cadangan.ok) return cadangan;
          }
          const salinan = jawaban.clone();
          void caches.open(NAMA_CACHE).then(cache => cache.put(kunci, salinan));
          return jawaban;
        })
        .catch(async () => (await caches.match(kunci)) || (await caches.match('/index.html'))),
    );
    return;
  }

  if (permintaan.destination === 'document') return;

  event.respondWith(
    caches.match(permintaan).then(simpanan => {
      if (simpanan) return simpanan;
      return fetch(permintaan).then(jawaban => {
        if (jawaban.ok) {
          const salinan = jawaban.clone();
          void caches.open(NAMA_CACHE).then(cache => cache.put(permintaan, salinan));
        }
        return jawaban;
      });
    }),
  );
});
