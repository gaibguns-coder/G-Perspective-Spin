import { supabase } from './supabase';

/**
 * Jalur baca panel Pengunjung (konsol → /ceopusat/#/pengunjung).
 *
 * Semua angka dihitung di Postgres oleh `public.laporan_pengunjung()` (migrasi 0025) dan
 * datang dalam satu panggilan: konsol tidak pernah mengunduh tabel kunjungan. Fungsi itu
 * menolak sendiri bila pemanggilnya bukan admin, jadi jenis di bawah ini tetap perlu
 * `ok: false` — bentuk jawaban penolakan adalah bagian dari kontrak, bukan keadaan darurat.
 *
 * Berkas ini hanya boleh diimpor dari chunk admin. Penangkap di halaman publik memakai
 * `src/lib/jejak.ts` yang tidak mengimpor apa pun; kalau kedua jalur ini tertukar,
 * pengunjung ikut menanggung supabase-js.
 */

export type JejakMode = 'jam' | 'hari' | 'minggu' | 'bulan';

export interface JejakSeri {
  label: string;
  /** Dinding WIB periode, dipakai panel untuk memberi label yang seragam. */
  awal: string;
  sesi: number;
  orang: number;
  views: number;
  detik: number;
}

export interface JejakJam {
  jam: number;
  sesi: number;
}

export interface JejakDimensi {
  kunci: string;
  /** Kunjungan (baris) yang memuat nilai ini. */
  sesi: number;
  /** Perangkat berbeda: pembulat bawah untuk "orang". */
  orang: number;
  views: number;
  /** Bobot; hanya kolom 'aksi' yang menyimpannya lebih dari jumlah kunjungan. */
  jumlah: number;
  /** Persentase dari seluruh baris dimensi ini SEBELUM dipotong. */
  bagian: number;
}

export interface JejakKartu {
  sesi: string;
  sidik: string;
  /** Urungan kunjungan perangkat ini sepanjang masa; 1 = yang pertama. */
  ke: number;
  perdana: boolean;
  mulai: string;
  akhir: string;
  situs: string;
  views: number;
  detik: number;
  gulir: number;
  halaman: string[];
  aksi: Record<string, number>;
  jalan: string;
  asal: string;
  kanal: string;
  negara: string;
  zona: string;
  off: number | null;
  bahasa: string;
  platform: string;
  os: string;
  peramban: string;
  merek: string;
  model: string;
  arsitektur: string;
  layar: string;
  viewport: string;
  dpr: number | null;
  inti: number | null;
  memori: number | null;
  jaringan: string;
  rtt: number | null;
  downlink: number | null;
  sentuh: number | null;
  gelap: number | null;
  akun: number;
}

export interface JejakRingkas {
  pengunjung: number;
  kunjungan: number;
  views: number;
  detik: number;
  akun: number;
  hariAktif: number;
  periode: number;
}

export interface JejakMutu {
  seluruh: number;
  os: number;
  peramban: number;
  zona: number;
  bahasa: number;
  layar: number;
  jaringan: number;
  rujukan: number;
  aksi: number;
  banyakHalaman: number;
}

export interface JejakLaporan {
  ok: boolean;
  /** 'peran' = pemanggil bukan admin. */
  alasan?: string;
  penanda?: string;
  mode?: JejakMode;
  periode?: number;
  zona?: string;
  awal?: string;
  akhir?: string;
  /** true = perekaman dimatikan dari konsol; tabel berhenti menerima baris. */
  mati?: boolean;
  simpan?: number;
  seri?: JejakSeri[];
  jam?: JejakJam[];
  dimensi?: Record<string, JejakDimensi[]>;
  kunjungan?: JejakKartu[];
  ringkas?: JejakRingkas;
  mutu?: JejakMutu;
  puncakJam?: string | null;
  baris?: number;
  sidik?: number;
  perangkatBaru?: number;
  detak?: string | null;
}

/**
 * Enam belas tabel dimensi dalam empat kelompok — persis kunci yang dikeluarkan `dimensi`
 * dari laporan_pengunjung(). `ket` ditulis apa adanya supaya pengelola tahu nilai mana yang
 * ditebak peramban dan mana yang benar-benar dilaporkan; urutan grup mengikuti alur baca.
 */
export const JEJAK_GRUP: { judul: string; catatan: string; isi: { kunci: string; judul: string; ket: string }[] }[] = [
  {
    judul: 'Dari mana asalnya',
    catatan: 'Negara dugaan dibaca dari zona waktu peramban, bukan dari alamat internet — alamat itu tidak pernah disimpan.',
    isi: [
      { kunci: 'jalan', judul: 'Mesin pencari', ket: 'google / bing / duckduckgo, kosong berarti bukan mesin pencari' },
      { kunci: 'asal', judul: 'Situs rujukan', ket: 'host + path yang merujuk, query dibuang' },
      { kunci: 'kanal', judul: 'Kampanye (utm)', ket: 'utm_source dan penanda iklan berbayar' },
      { kunci: 'masuk', judul: 'Halaman pertama', ket: 'alamat pertama yang dibuka pada sesi itu' },
      { kunci: 'negara', judul: 'Negara dugaan', ket: 'ditebak dari zona waktu, bukan GPS' },
    ],
  },
  {
    judul: 'Memakai apa',
    catatan: 'Semua kolom perangkat datang dari peramban itu sendiri lewat user-agent dan UA-CH, jadi yang lama bisa bolong.',
    isi: [
      { kunci: 'platform', judul: 'Platform', ket: 'android / ios / web' },
      { kunci: 'os', judul: 'Sistem operasi', ket: 'nama + versi mayor' },
      { kunci: 'peramban', judul: 'Peramban', ket: 'nama + versi' },
      { kunci: 'perangkat', judul: 'Merek & model', ket: 'UA-CH hanya memberi ini pada Android' },
      { kunci: 'layar', judul: 'Layar', ket: 'lebar×tinggi piksel perangkat' },
      { kunci: 'jaringan', judul: 'Jaringan', ket: 'effectiveType Connection API, absen di Safari' },
      { kunci: 'bahasa', judul: 'Bahasa', ket: 'navigator.language' },
      { kunci: 'zona', judul: 'Zona waktu', ket: 'zona yang dilaporkan peramban' },
    ],
  },
  {
    judul: 'Halaman yang dibuka',
    catatan: 'Satu baris per tab, bukan per halaman: "situs" ditulis pada detak pertama dan tidak pernah ditimpa, sedangkan seluruh jalur yang dilewati menumpuk di kolom alamat.',
    isi: [
      { kunci: 'situs', judul: 'Tempat sesi bermula', ket: 'nilai tersimpan galeri / karya, dari detak pertama' },
      { kunci: 'halaman', judul: 'Alamat yang disentuh', ket: 'path + hash, maksimal 12 per sesi' },
    ],
  },
  {
    judul: 'Melakukan apa',
    catatan: 'Bobot pada kolom ini adalah jumlah kejadian, bukan jumlah kunjungan: satu orang bisa menekan tombol yang sama berulang kali.',
    isi: [{ kunci: 'aksi', judul: 'Tindakan', ket: 'hitungan dari src/lib/jejak.ts' }],
  },
];

/** Rentang yang ditawarkan tiap mode; nilai di luar ini dipotong oleh fungsi SQL-nya. */
export const JEJAK_RENTANG: Record<JejakMode, { label: string; opsi: number[]; bawaan: number }> = {
  jam: { label: 'Jam · 24 jam terakhir', opsi: [12, 24, 48, 72], bawaan: 24 },
  hari: { label: 'Harian', opsi: [7, 14, 30, 60], bawaan: 14 },
  minggu: { label: 'Mingguan', opsi: [4, 13, 26, 52], bawaan: 13 },
  bulan: { label: 'Bulanan', opsi: [3, 6, 12, 24], bawaan: 12 },
};

export async function laporanPengunjung(mode: JejakMode, rentang: number, baris: number): Promise<JejakLaporan> {
  const { data, error } = await supabase.rpc('laporan_pengunjung', {
    _mode: mode,
    _rentang: rentang,
    _baris: baris,
  });
  if (error) return { ok: false, alasan: error.message };
  return (data ?? { ok: false, alasan: 'kosong' }) as JejakLaporan;
}

/** Hapus seluruh baris satu perangkat — jalan keluar untuk permintaan melupakan. */
export async function buangPengunjung(sidik: string): Promise<{ ok: boolean; hapus?: number; alasan?: string }> {
  const { data, error } = await supabase.rpc('buang_pengunjung', { _sidik: sidik });
  if (error) return { ok: false, alasan: error.message };
  return (data ?? { ok: false, alasan: 'kosong' }) as { ok: boolean; hapus?: number; alasan?: string };
}

/**
 * Tulis tuas perekaman dan masa simpan. Dua kolom ini sengaja TIDAK ikut `saveContent()`:
 * panel lain menyimpan draf gabungan yang bisa lebih tua dari keputusan di sini, dan
 * menimpa `jejak` dari draf basi berarti mengembalikan pengukur yang baru dimatikan.
 */
export async function setelanJejak(nyala: boolean, hari: number): Promise<string | null> {
  const batas = Math.min(730, Math.max(7, Math.round(Number(hari) || 180)));
  const { error } = await supabase.from('site_info').update({ jejak: nyala, jejak_hari: batas }).eq('id', 1);
  return error ? error.message : null;
}

/** Durasi baca yang enak dibaca: "42 d", "4 mnt", "3 j 12 m". */
export function umur(detik: number): string {
  const n = Math.max(0, Math.round(Number(detik) || 0));
  if (n < 60) return `${n} d`;
  if (n < 3600) return `${Math.floor(n / 60)} mnt ${String(n % 60).padStart(2, '0')} d`;
  return `${Math.floor(n / 3600)} j ${String(Math.floor((n % 3600) / 60)).padStart(2, '0')} m`;
}

/** Bobot batang: nol tetap nol, bukan garis tipis yang seolah-olah ada isinya. */
export function bobot(nilai: number, terbesar: number): number {
  if (!terbesar || terbesar <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((nilai / terbesar) * 100)));
}
