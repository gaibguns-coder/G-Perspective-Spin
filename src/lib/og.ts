/*
 * Pratinjau tautan (Open Graph) untuk galeri.
 *
 * Alamat satu kartu ditulis sebagai rute hash — `/#/karya/3` — dan bagian di belakang
 * `#` tidak pernah dikirim ke server, jadi perayap yang tidak menjalankan skrip
 * (Google, Twitterbot) hanya bisa melihat nilai statis di `index.html`. Itulah sebabnya
 * berkas itu wajib punya `og:image` sendiri, bukan menyerahkannya ke skrip.
 *
 * Perayap yang menjalankan skrip (Facebook, LinkedIn, Slack) membaca dokumen setelah
 * React selesai, jadi di sinilah judul, cerita, dan gambar tiap kartu ikut dipasang.
 * Fungsi pemurninya sengaja tanpa DOM supaya bisa diuji di Node.
 */

export type PetaOg = Record<string, string>;

/** Nilai `og:` milik halaman yang sedang dipakai pengunjung. */
export interface BawaanOg {
  judul: string;
  deskripsi: string;
  gambar: string;
  /**
   * Keterangan gambar halaman, dibaca dari tag statis sebelum kartu apa pun ditulis.
   * Tanpa ini, `og:image:alt` milik kartu terakhir tetap menempel di alamat akar dan
   * menerangkan gambar yang tidak lagi terpasang.
   */
  alt?: string;
}

/** Bagian `og:` yang boleh ditulis untuk satu baris galeri. */
export interface KaryaOg {
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
}

const MEREK = 'G-Perspective-Spin';

/** Mesin pratinjau memotong cerita panjang; 200 karakter masih tampil penuh di kartu. */
export const OG_PANJANG_MAKS = 200;

/**
 * Karakter yang gugur di `tautanAman()` juga gugur di sini: nilainya masuk ke atribut
 * `content`, jadi tanda kutip, spasi, dan `<` tidak boleh ikut tersalin.
 */
const HARAM = /["'<>\\\s]/;

/**
 * Alamat absolut untuk `og:image` dan `og:url`.
 *
 * Hanya `https://…` dan `/…` yang diterima. `http://` ditolak karena situs ini tayang
 * di https dan perayap modern membuang campuran protokol; `//host/…` ditolak karena
 * protokolnya tidak bisa dipastikan; data-URI ditolak karena bingkai contoh memang
 * tidak punya berkas yang bisa dibagikan.
 */
export function ogAlamat(nilai: string | null | undefined, asal: string): string {
  const s = String(nilai ?? '').trim();
  if (!s || HARAM.test(s)) return '';
  if (/^https:\/\/\S+$/i.test(s)) return s;
  if (/^\/[^/]/.test(s)) return asal.replace(/\/+$/, '') + s;
  return '';
}

/** Memotong ke batas karakter tanpa memotong di tengah kata. */
export function pangkasOg(teks: string): string {
  const rapi = teks.trim().replace(/\s+/g, ' ');
  if (rapi.length <= OG_PANJANG_MAKS) return rapi;
  const batas = rapi.slice(0, OG_PANJANG_MAKS);
  const spasi = batas.lastIndexOf(' ');
  const utuh = spasi > 60 ? batas.slice(0, spasi) : batas;
  return `${utuh.replace(/[,.;:]\s*$/, '')} …`;
}

/** Nilai saat tidak ada kartu yang terbuka: alamat akar, gambar milik `site_info`. */
export function ogSitus(bawaan: BawaanOg, asal: string): PetaOg {
  const peta: PetaOg = {
    'og:title': bawaan.judul,
    'og:description': bawaan.deskripsi,
    'og:url': `${asal.replace(/\/+$/, '')}/`,
  };
  const gambar = ogAlamat(bawaan.gambar, asal);
  if (gambar) {
    peta['og:image'] = gambar;
    peta['twitter:image'] = gambar;
    if (bawaan.alt) peta['og:image:alt'] = bawaan.alt;
  }
  return peta;
}

/**
 * Nilai ketika kartu ke-`posisi` dibuka. Gambar hanya ditulis bila barisnya punya
 * berkas sungguhan, dan `og:image:alt` ikut diganti supaya tidak tinggal keterangan
 * gambar lama yang menunjuk ke karya lain.
 */
export function ogKarya(item: KaryaOg, posisi: number, bawaan: BawaanOg, asal: string): PetaOg {
  const judul = String(item.title ?? '').trim();
  const cerita = String(item.description ?? '').trim();
  const peta: PetaOg = {
    'og:title': judul ? `${judul} — ${MEREK}` : bawaan.judul,
    'og:description': cerita ? pangkasOg(cerita) : bawaan.deskripsi,
    'og:url': `${asal.replace(/\/+$/, '')}/#/karya/${posisi}`,
  };
  const gambar = ogAlamat(item.image_url, asal);
  if (gambar) {
    peta['og:image'] = gambar;
    peta['twitter:image'] = gambar;
    peta['og:image:alt'] = judul || MEREK;
  }
  return peta;
}

/** Menulis peta ke `<head>`: memakai tag yang sudah ada, menambah yang belum ada. */
export function terapkanOg(peta: PetaOg): void {
  if (typeof document === 'undefined') return;
  for (const [kunci, nilai] of Object.entries(peta)) {
    const milikProperty = kunci.startsWith('og:');
    const selektor = milikProperty ? `meta[property="${kunci}"]` : `meta[name="${kunci}"]`;
    let el = document.head.querySelector<HTMLMetaElement>(selektor);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(milikProperty ? 'property' : 'name', kunci);
      document.head.append(el);
    }
    el.content = nilai;
  }
}
