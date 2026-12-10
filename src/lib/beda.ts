import type { SiteContent } from './settings';

/**
 * Perbedaan draf konsol terhadap isi database, dipakai dialog "Tinjau perubahan"
 * sebelum Simpan. Semua fungsi di berkas ini murni — tanpa DOM dan tanpa Supabase —
 * sehingga keputusannya bisa diuji seperti `posisiKarya()`.
 *
 * Yang dibandingkan nilai tiap kolom, BUKAN `JSON.stringify` seluruh draf: kunci
 * pada `menus` dan `blocks` juga membawa arti (tuas naik/turun mengubah urutan
 * tayang), jadi urutan diperiksa terpisah dari nilai.
 */

export type JenisBeda = 'ubah' | 'tambah' | 'hapus' | 'urutan';

export interface BedaBaris {
  /** Kunci baris pada draf, mis. `Judul utama · Isi` atau `hal:tips`. */
  kunci: string;
  /** Nama kolom yang dibaca manusia, bukan nama kolom database. */
  kolom: string;
  sebelum: string;
  sesudah: string;
  jenis: JenisBeda;
}

export interface BedaGrup {
  id: 'tampilan' | 'gerak' | 'teks' | 'menu' | 'letak' | 'metadata';
  label: string;
  baris: BedaBaris[];
}

const KOSONG = '—';

/** boolean, angka panjang, dan teks berparagraf disederhanakan jadi sebaris. */
export function tampilNilai(nilai: unknown): string {
  if (nilai === undefined || nilai === null || nilai === '') return KOSONG;
  if (typeof nilai === 'boolean') return nilai ? 'nyala' : 'mati';
  if (typeof nilai === 'number') return Number.isInteger(nilai) ? String(nilai) : String(Number(nilai.toFixed(3)));
  const teks = typeof nilai === 'string' ? nilai : JSON.stringify(nilai);
  const bersih = teks.replace(/\s+/g, ' ').trim();
  if (!bersih) return KOSONG;
  return bersih.length > 72 ? `${bersih.slice(0, 71)}…` : bersih;
}

const LABEL_TEKS: Record<string, string> = {
  label: 'Nama di konsol',
  text: 'Isi',
  en: 'Teks Inggris',
  color: 'Warna',
  font: 'Huruf',
  visible: 'Tampil',
};

const LABEL_MENU: Record<string, string> = {
  label: 'Tulisan menu',
  en: 'Tulisan menu Inggris',
  hint: 'Petunjuk',
  on: 'Nyala',
  link: 'Alamat',
  adminOnly: 'Khusus admin',
};

const LABEL_BLOK: Record<string, string> = {
  label: 'Nama di konsol',
  hint: 'Petunjuk',
  x: 'Geser mendatar',
  y: 'Geser menurun',
  scale: 'Skala',
  z: 'Tumpukan',
};

const LABEL_TAMPILAN: Record<string, string> = {
  theme: 'Tema',
  colorTheme: 'Palet warna',
};

const LABEL_INFO: Record<string, string> = {
  pageTitle: 'Judul tab',
  metaDescription: 'Deskripsi mesin pencari',
  ogTitle: 'Judul pratinjau tautan',
  ogDescription: 'Deskripsi pratinjau tautan',
  ogImage: 'Gambar pratinjau tautan',
  themeColor: 'Warna bilah peramban',
  lang: 'Bahasa',
  whatsapp: 'Nomor WhatsApp',
  email: 'Surel',
};

const LABEL_GERAK: Record<string, string> = {
  direction: 'Arah putaran',
  speed: 'Kecepatan',
  autoplay: 'Putar otomatis',
  pauseOnHover: 'Jeda saat disorot',
  viewAngle: 'Sudut lihat',
  slotCount: 'Jumlah slot',
  orientation: 'Sumbu putaran',
  perspective: 'Kedalaman',
  stagePct: 'Besar panggung',
  radiusPct: 'Radius kincin',
  hoverPct: 'Kecepatan saat sorot',
  hoverMs: 'Lama transisi sorot',
  easeRate: 'Pelambatan bertahap',
  fadePct: 'Gelap kartu belakang',
  degPerSec: 'Derajat per detik',
  corridorCorePct: 'Terang koridor',
  corridorFadePct: 'Awal pudar koridor',
  corridorEdgePct: 'Sisa terang tepi',
  detailAuto: 'Ganti gambar otomatis',
  detailSec: 'Jeda ganti gambar',
  headerDot: 'Titik status bilah atas',
  footerDot: 'Titik merek garis kaki',
  footerSep: 'Titik pemisah garis kaki',
};

type Baris = Record<string, unknown>;

const namaBaris = (baris: Baris | undefined, cadangan: string) => {
  const label = baris?.label;
  return typeof label === 'string' && label.trim() ? label.trim() : cadangan;
};

/** Ringkasan sebaris untuk baris baru/terhapus: kolom yang isinya berarti. */
function tampilIsi(baris: Baris): string {
  const isi = Object.entries(baris)
    .filter(([k, v]) => k !== 'hint' && v !== '' && v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${tampilNilai(v)}`)
    .join(', ');
  return tampilNilai(isi || 'baris kosong');
}

/** Selisih kolom satu baris datar; kolom yang nilainya sama persis dilewatkan. */
export function bedaBidang(
  sebelum: unknown,
  sesudah: unknown,
  labelMap: Record<string, string>,
  nama = '',
): BedaBaris[] {
  const a = (sebelum ?? {}) as Baris;
  const b = (sesudah ?? {}) as Baris;
  const hasil: BedaBaris[] = [];
  for (const kolom of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[kolom];
    const y = b[kolom];
    if (x === y) continue;
    const label = labelMap[kolom] ?? kolom;
    hasil.push({
      kunci: nama ? `${nama} · ${label}` : label,
      kolom: label,
      sebelum: tampilNilai(x),
      sesudah: tampilNilai(y),
      jenis: 'ubah',
    });
  }
  return hasil;
}

/**
 * Kumpulan baris berbasis kunci (`texts`, `menus`, `blocks`). Baris yang hanya ada
 * di satu sisi dilaporkan sekali, bukan sebaris per kolom: halaman baru punya lima
 * kolom sekaligus dan daftar sepanjang itu justru menyembunyikan suntingan yang
 * benar-benar perlu ditinjau.
 */
export function bedaKumpulan(
  sebelum: unknown,
  sesudah: unknown,
  labelMap: Record<string, string>,
): BedaBaris[] {
  const a = (sebelum ?? {}) as Record<string, Baris>;
  const b = (sesudah ?? {}) as Record<string, Baris>;
  const hasil: BedaBaris[] = [];
  for (const kunci of Object.keys(b)) {
    if (!a[kunci]) {
      hasil.push({
        kunci: namaBaris(b[kunci], kunci),
        kolom: 'Baris baru',
        sebelum: KOSONG,
        sesudah: tampilIsi(b[kunci]),
        jenis: 'tambah',
      });
      continue;
    }
    hasil.push(...bedaBidang(a[kunci], b[kunci], labelMap, namaBaris(b[kunci], kunci)));
  }
  for (const kunci of Object.keys(a)) {
    if (b[kunci]) continue;
    hasil.push({
      kunci: namaBaris(a[kunci], kunci),
      kolom: 'Dihapus',
      sebelum: tampilIsi(a[kunci]),
      sesudah: KOSONG,
      jenis: 'hapus',
    });
  }
  return hasil;
}

/**
 * Urutan kunci dilaporkan sebagai satu baris. `Object.keys` menjaga urutan sisipan
 * dan panel menu/bagian menulis ulang urutan itu saat tuas naik-turun ditekan, jadi
 * tanpa pemeriksaan ini perpindahan bisa tersimpan tanpa pernah terlihat.
 */
export function bedaUrutan(sebelum: string[], sesudah: string[], label = 'Urutan'): BedaBaris | null {
  if (sebelum.length !== sesudah.length) return null;
  if (sebelum.every((k, i) => k === sesudah[i])) return null;
  const ringkas = (kunci: string[]) => kunci.map(k => k.split(':').pop() || k).join(' › ');
  return {
    kunci: label,
    kolom: label,
    sebelum: tampilNilai(ringkas(sebelum)),
    sesudah: tampilNilai(ringkas(sesudah)),
    jenis: 'urutan',
  };
}

/** Grup perubahan sesuai urutan panel konsol; grup kosong disingkirkan. */
export function bedaKonten(sebelum: SiteContent, sesudah: SiteContent): BedaGrup[] {
  const a = (sebelum ?? {}) as Partial<SiteContent>;
  const b = (sesudah ?? {}) as Partial<SiteContent>;
  const satu = (baris: BedaBaris | null): BedaBaris[] => (baris ? [baris] : []);
  const grup: BedaGrup[] = [
    { id: 'tampilan', label: 'Tampilan', baris: bedaBidang(a.appearance, b.appearance, LABEL_TAMPILAN) },
    { id: 'gerak', label: 'Gerak kincin', baris: bedaBidang(a.motion, b.motion, LABEL_GERAK) },
    { id: 'teks', label: 'Teks', baris: bedaKumpulan(a.texts, b.texts, LABEL_TEKS) },
    {
      id: 'menu',
      label: 'Menu dan halaman',
      baris: [
        ...satu(bedaUrutan(Object.keys(a.menus ?? {}), Object.keys(b.menus ?? {}), 'Urutan menu')),
        ...bedaKumpulan(a.menus, b.menus, LABEL_MENU),
      ],
    },
    {
      id: 'letak',
      label: 'Letak bagian',
      baris: [
        ...satu(bedaUrutan(Object.keys(a.blocks ?? {}), Object.keys(b.blocks ?? {}), 'Urutan bagian')),
        ...bedaKumpulan(a.blocks, b.blocks, LABEL_BLOK),
      ],
    },
    { id: 'metadata', label: 'Metadata', baris: bedaBidang(a.info, b.info, LABEL_INFO) },
  ];
  return grup.filter(g => g.baris.length > 0);
}

export function jumlahBeda(grup: BedaGrup[]): number {
  return grup.reduce((n, g) => n + g.baris.length, 0);
}
