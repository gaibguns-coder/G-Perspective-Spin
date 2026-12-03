/**
 * Tangga kualitas render untuk perangkat kelas bawah.
 *
 * `prefers-reduced-motion` sudah menangani pengunjung yang tidak menginginkan gerakan,
 * tetapi tidak ada media query untuk "HP empat tahun dengan 2 GB RAM": perambannya tetap
 * meminta animasi kilau tak berujung, blur latar, dan loop rAF koridor. Kelas ini menutup
 * celah itu lewat satu atribut di <html>, dibaca sekali saat boot, tanpa state React.
 *
 * Sengaja memakai sinyal pasif (`deviceMemory`, `hardwareConcurrency`, `effectiveType`):
 * semuanya tersedia tanpa izin dan tidak pernah memuat daya baterai atau mengirim
 * apa pun ke server. Tidak ada berkas env yang dibaca di sini.
 */
export type TingkatFx = 'penuh' | 'hemat' | 'minimal';

/** Sinyal mentah yang boleh kosong; tiap pemeriksaan berdiri sendiri supaya peramban
 *  tanpa salah satunya (Safari: `deviceMemory` tidak ada) tetap mendapat nilai masuk akal. */
export interface SinyalPerangkat {
  /** GB RAM yang dilaporkan `navigator.deviceMemory`, sudah dibulatkan ke bawah oleh peramban. */
  memori?: number;
  /** `navigator.hardwareConcurrency`; 0 berarti tidak dilaporkan. */
  inti?: number;
  /** `navigator.connection.effectiveType`: 'slow-2g' | '2g' | '3g' | '4g'. */
  jaringan?: string;
  /** Hasil `(prefers-reduced-motion: reduce)`. */
  gerakDiredam?: boolean;
}

/** Ambang bawah yang membuat sapuan lebar dan blur lebih mahal daripada hasilnya.
 *
 *  RAM dipakai sebagai sinyal utama karena `deviceMemory` dipotong ke 8 oleh
 *  spesifikasi: 4 GB ke bawah hampir selalu ponsel kelas bawah, sementara
 *  `hardwareConcurrency` 4 di laptop modern masih sanggup semua sapuan ini. Inti
 *  hanya menjatuhkan tangga bila benar-benar dua — itu penanda mesin tertua yang
 *  masih beredar, bukan hasil sampling biasa. */
const RAM_HEMAT = 4;
const RAM_MINIMAL = 2;
const INTI_MINIMAL = 2;
const JARINGAN_LAMBAT = ['slow-2g', '2g'];
const JARINGAN_TERBATAS = ['3g'];

function angka(nilai: number | undefined): number {
  return typeof nilai === 'number' && Number.isFinite(nilai) && nilai > 0 ? nilai : Number.POSITIVE_INFINITY;
}

/**
 * Murni dan berurutan dari yang paling lemah: satu sinyal buruk sudah cukup menjatuhkan
 * tangga, karena kelemahan perangkat tidak saling meniadakan. Tidak ada sinyal sama
 * sekali (peramban yang menutupinya) berarti 'penuh' — menebak lemah akan merampas
 * tampilan dari mesin yang sebenarnya mampu.
 */
export function tingkatFx(sinyal: SinyalPerangkat = {}): TingkatFx {
  const memori = angka(sinyal.memori);
  const inti = angka(sinyal.inti);
  const jaringan = (sinyal.jaringan ?? '').toLowerCase();

  if (memori <= RAM_MINIMAL || inti <= INTI_MINIMAL || JARINGAN_LAMBAT.includes(jaringan)) return 'minimal';
  if (memori <= RAM_HEMAT || JARINGAN_TERBATAS.includes(jaringan) || sinyal.gerakDiredam) return 'hemat';
  return 'penuh';
}

/** Baca sinyal dari peramban saat ini; aman dipanggil di luar peramban (tes, SSR). */
export function bacaPerangkat(): SinyalPerangkat {
  if (typeof navigator === 'undefined') return {};
  const peranti = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  };
  return {
    memori: peranti.deviceMemory,
    inti: navigator.hardwareConcurrency,
    jaringan: peranti.connection?.effectiveType,
    gerakDiredam:
      typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

/**
 * Pasang `data-fx` di <html> dan kembalikan tingkatan yang dipakai. CSS yang memilih
 * atribut inilah yang sebenarnya mematikan beban; fungsi ini hanya menuliskannya sekali
 * sebelum React sempat men-render frame pertama.
 */
export function pasangFx(): TingkatFx {
  const tingkat = tingkatFx(bacaPerangkat());
  if (typeof document !== 'undefined') document.documentElement.dataset.fx = tingkat;
  return tingkat;
}

/**
 * Tangga yang sedang berlaku. Komponen membaca ini dari atribut, bukan menghitung ulang
 * sinyalnya, supaya `pasangFx()` tetap satu-satunya tempat keputusan itu diambil —
 * dua pembaca yang berbeda bisa saling bertentangan saat Safari menutupi `deviceMemory`.
 */
export function bacaFx(): TingkatFx {
  if (typeof document === 'undefined') return 'penuh';
  const nilai = document.documentElement.dataset.fx;
  return nilai === 'hemat' || nilai === 'minimal' ? nilai : 'penuh';
}
