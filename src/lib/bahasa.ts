import { useSyncExternalStore } from 'react';
import { bacaPreferensi, simpanPreferensi, type SiteInfo, type TextSetting } from './settings';
import { BRAND } from './motion';

/**
 * Dua bahasa tampilan: Indonesia sebagai bawaan, Inggris sebagai pilihan.
 *
 * Tiga lapis penerjemahan, dari yang paling instan:
 *   1. Tulisan antarmuka bawaan dan teks bawaan situs → kamus di berkas ini,
 *      langsung berpindah begitu pengunjung menekan ID/EN.
 *   2. Teks yang ditulis admin → kolom `_en` di database (migrasi 0019); bila
 *      diisi, pengunjung Inggris membacanya; bila kosong, teks Indonesia tampil.
 *   3. Teks admin yang masih sama persis dengan bawaan Indonesia → otomatis
 *      memakai kamus, sehingga situs yang belum disunting tetap berpindah bahasa.
 *
 * Berkas ini tidak pernah diimpor oleh settings.ts: arahnya satu arah (settings →
 * bahasa), jadi tidak ada lingkaran impor. Hanya Gallery yang berlangganan; komponen
 * lain ikut ter-render ulang karena Gallery di atasnya merender ulang.
 */

export type Bahasa = 'id' | 'en';

let bahasa: Bahasa = bacaPreferensi().bahasa === 'en' ? 'en' : 'id';
const pelanggan = new Set<() => void>();

/** Bahasa yang sedang dipakai; aman dibaca dari kode di luar React (pwa, contoh). */
export function bahasaAktif(): Bahasa {
  return bahasa;
}

export function ubahBahasa(berikut: Bahasa) {
  if (berikut === bahasa) return;
  bahasa = berikut;
  simpanPreferensi({ bahasa: berikut });
  document.documentElement.lang = berikut === 'en' ? 'en' : 'id';
  for (const dengar of pelanggan) dengar();
}

function berlangganan(dengar: () => void) {
  pelanggan.add(dengar);
  return () => {
    pelanggan.delete(dengar);
  };
}

/** `[bahasa, ubah]` untuk komponen yang perlu ikut berpindah bahasa. */
export function pakaiBahasa(): [Bahasa, (b: Bahasa) => void] {
  return [useSyncExternalStore(berlangganan, () => bahasa), ubahBahasa];
}

/** Label bagian bahasa di panel samping dan kelompok tombol bilah atas. */
export const LABEL_BAHASA = 'Bahasa / Language';

/* Tulisan antarmuka: [Indonesia, Inggris]. Kuncinya dipakai lintas komponen. */
const KAMUS = {
  galatMuat: ['Galeri tidak dapat dimuat. Periksa koneksi Supabase Anda.', 'The gallery could not be loaded. Check your Supabase connection.'],
  belumKonfigurasi: [
    'Backend G-Perspective-Spin belum disambungkan. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di berkas .env, lalu jalankan ulang dev server.',
    'The G-Perspective-Spin backend is not connected yet. Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the .env file, then restart the dev server.',
  ],
  navMenu: ['Menu halaman', 'Page menu'],
  portfolio: ['Portofolio', 'Portfolio'],
  sceneLabel: ['Carousel gambar 3D', '3D image carousel'],
  lihat: ['Lihat', 'View'],
  gambar: ['gambar', 'images'],
  manageSite: ['Kelola situs', 'Manage site'],
  manageSiteTitle: ['Kelola situs di halaman terpisah', 'Manage the site on a separate page'],
  hidePanel: ['Sembunyikan panel kontrol', 'Hide the control panel'],
  showPanel: ['Tampilkan panel kontrol', 'Show the control panel'],
  controlLabel: ['Kontrol carousel', 'Carousel controls'],
  spinLeft: ['Putar ke kiri', 'Spin left'],
  spinRight: ['Putar ke kanan', 'Spin right'],
  spinSpeed: ['Kecepatan putaran', 'Spin speed'],
  pauseSpin: ['Jeda putaran', 'Pause the spin'],
  resumeSpin: ['Lanjutkan putaran', 'Resume the spin'],
  pause: ['Jeda', 'Pause'],
  resume: ['Lanjutkan', 'Resume'],
  siapkanTautan: ['Menyiapkan tautan…', 'Preparing the link…'],
  salinGagal: ['Menyalin gagal — ambil alamatnya dari bilah peramban.', 'Copy failed — take the address from the browser bar.'],
  tautanDibagikan: ['Tautan dibagikan.', 'The link has been shared.'],
  tautanTersalin: ['Tautan disalin, tempel di mana saja.', 'The link is copied; paste it anywhere.'],
  bagikan: ['Bagikan', 'Share'],
  salinTautanKartu: ['Salin tautan kartu ini', 'Copy this card’s link'],
  tutupGambar: ['Tutup gambar', 'Close image'],
  tutupEsc: ['Tutup (Esc)', 'Close (Esc)'],
  pilihGambar: ['Pilih gambar', 'Select an image'],
  gambarUtama: ['Gambar utama', 'Main image'],
  detail: ['Detail', 'Detail'],
  gambarSebelum: ['Gambar sebelumnya', 'Previous image'],
  gambarBerikut: ['Gambar berikutnya', 'Next image'],
  kembali: ['Kembali ke galeri', 'Back to the gallery'],
  halBelum: ['Halaman belum dibuat', 'Page not created yet'],
  halBelumIsi: [
    'Alamat ini belum punya baris di database. Buat lewat Konsol → Halaman, atau kembali ke galeri.',
    'This address has no row in the database yet. Create it via Console → Pages, or go back to the gallery.',
  ],
  halKosong: ['Halaman ini masih kosong.', 'This page is still empty.'],
  musik: ['Musik', 'Music'],
  memuat: ['Memuat...', 'Loading...'],
  bukaPemutar: ['Buka pemutar musik', 'Open the music player'],
  geserPosisi: ['Tahan dan geser untuk memindahkan posisi', 'Hold and drag to move it around'],
  laguSebelum: ['Lagu sebelumnya', 'Previous song'],
  jedaMusik: ['Jeda musik', 'Pause music'],
  putarMusik: ['Putar musik', 'Play music'],
  stopMusik: ['Stop musik', 'Stop music'],
  laguBerikut: ['Lagu berikutnya', 'Next song'],
  repeatNyala: ['Muter terus aktif (Repeat ON)', 'Loop enabled (Repeat ON)'],
  repeatMati: ['Muter terus nonaktif (Repeat OFF)', 'Loop disabled (Repeat OFF)'],
  unmute: ['Nyalakan suara (Unmute)', 'Unmute'],
  mute: ['Bisukan suara (Mute)', 'Mute'],
  volumeMusik: ['Volume musik', 'Music volume'],
  daftarLagu: ['Daftar lagu', 'Song list'],
  perkecil: ['Perkecil ke samping', 'Collapse to a pill'],
  tarikUrut: ['Tarik untuk mengurutkan', 'Drag to reorder'],
  pengaturan: ['Pengaturan', 'Settings'],
  tutupPengaturan: ['Tutup pengaturan', 'Close settings'],
  tampilan: ['Tampilan', 'Appearance'],
  terang: ['Terang', 'Light'],
  gelap: ['Gelap', 'Dark'],
  warnaTema: ['Warna tema', 'Theme colors'],
  terkunciTerang: ['Tidak terlihat pada tema terang', 'Not available in light mode'],
  aplikasi: ['Aplikasi', 'App'],
  terpasangApp: ['Terpasang sebagai aplikasi', 'Installed as an app'],
  instalApp: ['Instal sebagai aplikasi', 'Install as an app'],
  instalChrome: ['Instal sebagai aplikasi Chrome', 'Install as a Chrome app'],
  alamatTersalin: ['Alamat tersalin', 'Address copied'],
  salinAlamat: ['Salin alamat', 'Copy address'],
  alamatPasang: ['Alamat situs untuk dipasang', 'Site address to install'],
  gagalSalin: [
    'Peramban menolak menyalin otomatis. Klik kolom alamat di atas lalu salin sendiri (Ctrl+C).',
    'The browser refused automatic copying. Click the address field above and copy it yourself (Ctrl+C).',
  ],
  webviewHint: [
    'Situs ini sedang dibuka di dalam aplikasi, sehingga peramban tidak bisa menawarkan pemasangan. Salin alamatnya lalu buka lewat Chrome atau Safari.',
    'This site is open inside an app, so the browser cannot offer installation. Copy the address and open it in Chrome or Safari.',
  ],
  chromeHint: [
    'Chrome belum menawarkan tombol pasang di jendela ini — ikuti langkah di atas, atau pasang lewat HP dengan alamat yang sama.',
    'Chrome is not offering an install button in this window yet — follow the steps above, or install from your phone with the same address.',
  ],
  keluarPenuh: ['Keluar layar penuh', 'Exit fullscreen'],
  layarPenuh: ['Layar penuh', 'Fullscreen'],
  paletAktif: ['Palet aktif', 'Active palette'],
  portofolioKarya: ['Portofolio karya', 'Work portfolio'],
  bukaKonsol: ['Buka konsol kelola', 'Open the admin console'],
  gagalDimuat: ['G-Perspective-Spin gagal dimuat', 'G-Perspective-Spin failed to load'],
  muatUlangPesan: ['Muat ulang halaman untuk mencoba lagi.', 'Reload the page to try again.'],
  muatUlang: ['Muat ulang', 'Reload'],
} satisfies Record<string, [string, string]>;

export type KunciT = keyof typeof KAMUS;

/** Tulisan antarmuka pada bahasa aktif. */
export function t(kunci: KunciT): string {
  return bahasa === 'en' ? KAMUS[kunci][1] : KAMUS[kunci][0];
}

/** Terjemahan Inggris untuk setiap teks bawaan situs, urutannya sama dengan TextKey. */
const TEKS_EN: Record<string, string> = {
  brand: BRAND,
  photoLabel: 'Photos',
  introTitle: 'Family Gallery',
  introSubtitle: 'Family is the warmest place in your life.',
  directionLabel: 'Spin direction',
  speedLabel: 'Speed',
  statusRunning: 'Spinning',
  statusPaused: 'Paused',
  tileEmpty: 'No image yet',
  tileNoDesc: 'No description yet.',
  emptyGallery: 'The gallery has no images yet.',
  viewerEmpty: 'No image yet',
  playlistHeading: 'Playlist',
  meterPages: 'Pages',
  sceneHint: 'Hover a card to bring it closer',
  footerTag: 'Interactive perspective view',
};

/**
 * Teks satu baris site_texts pada bahasa Inggris: isian `en` dari admin lebih dulu,
 * lalu kamus bila teks tersimpan masih persis bawaan Indonesia, sisanya teks asli.
 */
export function terjemahTeks(key: string, tersimpan: string, bawaanId: string): string {
  if (bahasa !== 'en') return tersimpan;
  if (tersimpan && tersimpan !== bawaanId) return tersimpan;
  return TEKS_EN[key] ?? tersimpan;
}

/** Baris teks bebas (halaman buatan admin): versi Inggris bila diisi, selainnya asli. */
export function teksBebasTampil(setelan: TextSetting): string {
  return bahasa === 'en' ? setelan.en.trim() || setelan.text : setelan.text;
}

/** Metadata halaman pada bahasa Inggris; yang sudah diubah admin tetap dipakai apa adanya. */
export function terjemahInfo(info: SiteInfo, bawaan: SiteInfo): SiteInfo {
  if (bahasa !== 'en') return info;
  const judul = `${BRAND} — 3D Image Gallery`;
  const sama = (nilai: string, dasar: string) => (nilai === dasar ? judul : nilai);
  return {
    ...info,
    pageTitle: sama(info.pageTitle, bawaan.pageTitle),
    ogTitle: sama(info.ogTitle, bawaan.ogTitle),
    metaDescription:
      info.metaDescription === bawaan.metaDescription
        ? 'A 3D perspective image gallery with two-way rotation, adjustable speed, and a full image viewer.'
        : info.metaDescription,
    ogDescription:
      info.ogDescription === bawaan.ogDescription
        ? 'A collection of images in motion, seen from a new point of view.'
        : info.ogDescription,
    lang: 'en',
  };
}
