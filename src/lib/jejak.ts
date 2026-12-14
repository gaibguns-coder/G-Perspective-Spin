/**
 * Pengumpul kunjungan halaman publik (galeri dan portofolio).
 *
 * Aturan main yang membuat modul ini boleh ikut dimuat di halaman portofolio yang kurus:
 *
 *  - TANPA impor apa pun. Berkas ini daun: tidak menyentuh supabase-js, React, atau modul
 *    lain, sehingga chunk portofolio tidak bertambah besar dan tetap tidak menarik
 *    vendor-supabase (invarian itu diuji di src/test/portofolio.test.ts).
 *  - Tidak ada alamat IP yang diminta atau dikirim. "Dari mana" hanya berasal dari
 *    document.referrer dan utuh tanpa kueri — angka, token, dan alamat surel orang lain
 *    sering lewat di query string rujukan.
 *  - Perangkat direpresentasikan sebagai SHA-256 dari sifat peramban, bukan uuid acak,
 *    supaya kunjungan ulang dari ponsel yang sama tetap satu "orang" walaupun penyimpanan
 *    situsnya dibersihkan. Bila crypto.subtle tidak ada (halaman non-HTTPS), nilainya
 *    null dan tidak ada satu bait pun yang dikirim.
 *  - Semuanya api-boleh-gagal: setiap jaringan dibungkus dan hasilnya dibuang. Penangkap
 *    yang mati tidak boleh membuat galeri berhenti berputar.
 *
 * Bentuk panggilan (satu baris per sesi, digabung di server) dijelaskan di migrasi
 * `supabase/migrations/0025_jejak_pengunjung.sql`.
 */

/** Kunci penyimpanan: sesi hidup selama tab, penghitung bertahan selama penyimpanan sesi. */
const KUNCI_SESI = 'gspin-sesi';
const KUNCI_LACAK = 'gspin-lacak';

/** Detak jantung: cukup rapat untuk mengukur lama baca, cukup jarang untuk bukan beban. */
const JARAK_DETAK = 60_000;
/** Tab yang ditinggalkan sehari penuh tidak boleh menyumbang 86.400 detik pada rata-rata. */
const PLAFON_DETIK = 6 * 3600;
const MAKS_JALUR = 12;
const MAKS_AKSI = 24;

/** Nama hitungan yang boleh muncul di panel. Menambah aksi = menambah satu string di sini. */
export const JEJAK_AKSI = [
  'buka_karya',
  'tutup_karya',
  'putar_musik',
  'jeda_musik',
  'bisu_musik',
  'kontak',
  'bagikan',
  'salin',
  'pasang',
  'tema',
  'palet',
  'arah',
  'kecepatan',
  'bahasa',
  'layar_penuh',
  'buka_portofolio',
] as const;

export type JejakAksi = (typeof JEJAK_AKSI)[number];

export interface JejakSetelan {
  /** Basis Supabase tanpa garis miring penutup. */
  url: string;
  /** Kunci anonim; penulis menolak apa pun selain alamat situs ini di header Origin. */
  kunci: string;
  situs: 'galeri' | 'karya';
}

interface Lacak {
  views: number;
  detik: number;
  mulai: number;
  jalur: string[];
  aksi: Record<string, number>;
}

const kosong = (): Lacak => ({ views: 0, detik: 0, mulai: Date.now(), jalur: [], aksi: {} });

function ambil(): Lacak {
  try {
    const mentah = JSON.parse(sessionStorage.getItem(KUNCI_LACAK) || 'null') as Partial<Lacak> | null;
    if (!mentah || typeof mentah !== 'object') return kosong();
    return {
      views: Math.max(0, Math.min(5000, Number(mentah.views) || 0)),
      detik: Math.max(0, Math.min(PLAFON_DETIK, Number(mentah.detik) || 0)),
      mulai: Number(mentah.mulai) || Date.now(),
      jalur: Array.isArray(mentah.jalur) ? mentah.jalur.slice(0, MAKS_JALUR).filter(s => typeof s === 'string') : [],
      aksi: mentah.aksi && typeof mentah.aksi === 'object' ? (mentah.aksi as Record<string, number>) : {},
    };
  } catch {
    return kosong();
  }
}

function simpan(l: Lacak): void {
  try {
    sessionStorage.setItem(KUNCI_LACAK, JSON.stringify(l));
  } catch {
    /* penyimpanan sesi penuh atau diblokir: pengukuran berhenti, halaman tetap jalan */
  }
}

/** Jalur yang dicatat: path + hash, tanpa kueri dan tanpa domain. */
export function jalurHalaman(): string {
  try {
    return (location.pathname + (location.hash || '')).slice(0, 180);
  } catch {
    return '/';
  }
}

/**
 * Nomor sesi: 12 karakter acak yang hidup selama tab. Bukan identitas lintas sesi —
 * perangkat dikenali dari `sidikPeranti()`, bukan dari nomor ini.
 */
export function idSesi(): string {
  try {
    const ada = sessionStorage.getItem(KUNCI_SESI);
    if (ada && /^[A-Za-z0-9_-]{8,40}$/.test(ada)) return ada;
    const boks = new Uint8Array(9);
    crypto.getRandomValues(boks);
    const baru = Array.from(boks, b => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
    sessionStorage.setItem(KUNCI_SESI, baru);
    return baru;
  } catch {
    return '';
  }
}

/**
 * Uraian user-agent. Urutan pemeriksaan adalah bagiannya yang penting: Edge dan Opera
 * di Android menyamar sebagai Chrome, dan Chrome di iOS memakai "Version/".
 */
export function uraiUA(ua: string): {
  peramban: string;
  peramban_ver: string;
  os: string;
  os_ver: string;
  merek: string;
  model: string;
} {
  const hasil = { peramban: '', peramban_ver: '', os: '', os_ver: '', merek: '', model: '' };
  const teks = String(ua || '');
  const ambil = (re: RegExp) => {
    const m = re.exec(teks);
    return m ? (m[1] || '').trim() : '';
  };

  const android = /Android\s+([\d.]+)/.exec(teks);
  if (android) {
    hasil.os = 'Android';
    hasil.os_ver = android[1];
  } else if (/(iPhone|iPad|iPod)/.test(teks)) {
    hasil.os = 'iOS';
    hasil.os_ver = ambil(/OS\s+([\d_.]+)/) || '';
  } else if (/Mac OS X/.test(teks)) {
    hasil.os = 'macOS';
    hasil.os_ver = ambil(/Mac OS X\s+([\d_.]+)/);
  } else if (/Windows NT\s+([\d.]+)/.test(teks)) {
    hasil.os = 'Windows';
    const nt = ambil(/Windows NT\s+([\d.]+)/);
    hasil.os_ver = ({ '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7' })[nt] || nt;
  } else if (/Linux|X11/.test(teks)) {
    hasil.os = 'Linux';
  }

  const berurut: [string, RegExp][] = [
    ['Edge', /EdgA?\/([\d.]+)/],
    ['Opera', /OPR\/([\d.]+)/],
    ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome', /(?:CriOS|Chrome|Chromium)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
  ];
  for (const [nama, re] of berurut) {
    const m = re.exec(teks);
    if (m) {
      hasil.peramban = nama;
      hasil.peramban_ver = m[1];
      break;
    }
  }

  /* Perangkat Android menulis merek dan model pada bagian terakhir dalam kurung pertama. */
  const buka = teks.indexOf('(');
  const tutup = teks.indexOf(')', buka + 1);
  if (android && buka >= 0 && tutup > buka) {
    const bagian = teks
      .slice(buka + 1, tutup)
      .split(';')
      .map(s => s.trim())
      .filter(Boolean);
    const nama = (bagian[bagian.length - 1] || '').replace(/\s+build\/.*$/i, '');
    const pecah = nama.indexOf(' ');
    if (pecah > 0) {
      hasil.merek = nama.slice(0, pecah);
      hasil.model = nama.slice(pecah + 1);
    } else if (nama) {
      hasil.model = nama;
    }
  }
  if (/iPhone/.test(teks)) hasil.merek = 'Apple';
  if (/iPad/.test(teks)) {
    hasil.merek = 'Apple';
    hasil.model = 'iPad';
  }
  return hasil;
}

/**
 * Rujukan → (jalan masuk, asal, kanal). Query dibuang, hanya host + path yang tersisa.
 * Rujukan dari situs ini sendiri bukan "asal": itu navigation internal.
 */
export function rujukanDari(ref: string): { jalan: string; asal: string; kanal: string } {
  const out = { jalan: '', asal: '', kanal: '' };
  let u: URL;
  try {
    if (!ref) return out;
    u = new URL(ref);
  } catch {
    return out;
  }
  if (!/^https?:$/.test(u.protocol)) return out;
  try {
    if (u.hostname === location.hostname) return out;
  } catch {
    /* tanpa location (uji murni): rujukan tetap dihitung */
  }
  out.asal = (u.host + u.pathname).replace(/\/+$/, '').slice(0, 180) || u.host;
  const mesin: Record<string, string> = {
    'google.com': 'Google',
    'www.google.com': 'Google',
    'bing.com': 'Bing',
    'duckduckgo.com': 'DuckDuckGo',
    'search.yahoo.com': 'Yahoo',
    'yandex.com': 'Yandex',
  };
  out.jalan = mesin[u.hostname.toLowerCase()] || (out.asal.split('/')[0] === 't.co' ? 'X / Twitter' : '');
  const utm = u.searchParams.get('utm_source') || u.searchParams.get('source') || '';
  const iklan = u.searchParams.get('gclid') || u.searchParams.get('fbclid') ? 'iklan berbayar' : '';
  out.kanal = [utm.slice(0, 60), iklan].filter(Boolean).join(' · ').slice(0, 120);
  if (!out.jalan && !out.kanal && !out.asal) out.jalan = 'tanpa keterangan';
  return out;
}

/** Sifat peramban yang cukup stabil untuk menjadi identitas, cukup umum untuk bukan pelacak. */
function bahanSidik(): string {
  try {
    const n = navigator as Navigator & { deviceMemory?: number };
    return [
      screen.width,
      screen.height,
      screen.colorDepth,
      devicePixelRatio,
      n.hardwareConcurrency,
      n.deviceMemory,
      n.maxTouchPoints,
      n.language,
      n.platform,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ].join('~');
  } catch {
    return '';
  }
}

export async function sidikPeranti(): Promise<string> {
  const bahan = bahanSidik();
  if (!bahan || typeof crypto === 'undefined' || !crypto.subtle) return '';
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bahan));
    const boks = new Uint8Array(buf);
    let keluar = '';
    for (const b of boks.subarray(0, 24)) keluar += b.toString(36).padStart(2, '0');
    return keluar.slice(0, 64);
  } catch {
    return '';
  }
}

/** Sisi perangkat: UA-CH memberi merek/model/asli pada Android, selain itu user-agent. */
async function sifatPerangkat(): Promise<Record<string, string | number>> {
  const ua = navigator.userAgent || '';
  const dasar = uraiUA(ua);
  const out: Record<string, string | number> = {
    ...dasar,
    platform: (/Android/.test(ua) ? 'android' : /iPhone|iPad|iPod/.test(ua) ? 'ios' : 'web'),
    /* Layar 0x0 nyata terjadi pada peramban tanpa permukaan yang terlihat; menyimpannya
       hanya menambah ember "0x0" yang tidak bisa dibaca siapa pun. */
    layar: screen.width && screen.height ? `${screen.width}x${screen.height}` : '',
    viewport: `${Math.min(innerWidth, screen.width)}x${Math.min(innerHeight, screen.height)}`,
    dpr: Math.round((devicePixelRatio || 1) * 100) / 100,
    inti: navigator.hardwareConcurrency || '',
    memori: (navigator as Navigator & { deviceMemory?: number }).deviceMemory || '',
    bahasa: navigator.language || '',
    zona: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    off: -new Date().getTimezoneOffset(),
    sentuh: navigator.maxTouchPoints > 0 ? 1 : 0,
    gelap: matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0,
  };
  const uaData = (navigator as Navigator & {
    userAgentData?: {
      platform?: string;
      model?: string;
      architecture?: string;
      getHighEntropyValues?: (h: string[]) => Promise<Record<string, unknown>>;
    };
  }).userAgentData;
  if (uaData?.getHighEntropyValues) {
    try {
      const kaya = await uaData.getHighEntropyValues(['platformVersion', 'model', 'architecture', 'fullVersionList']);
      if (kaya && typeof kaya === 'object') {
        if (kaya.model) out.model = String(kaya.model).slice(0, 60);
        if (kaya.architecture) out.arsitektur = String(kaya.architecture).slice(0, 24);
        /* Windows sudah dipetakan ke nama dagang dari user-agent ("10/11"); platformVersion
           UA-CH menulis "10.0.0" yang justru lebih kabur, jadi tidak menimpanya. */
        if (kaya.platformVersion && dasar.os !== 'Windows') out.os_ver = String(kaya.platformVersion).slice(0, 24);
        if (out.model && !out.merek) out.merek = String(uaData.platform || '').slice(0, 40);
      }
    } catch {
      /* UA-CH boleh ditolak; bawaan user-agent sudah cukup */
    }
  }
  const conn = (navigator as Navigator & { connection?: { effectiveType?: string; rtt?: number; downlink?: number } }).connection;
  if (conn) {
    out.jaringan = String(conn.effectiveType || '').slice(0, 12);
    if (typeof conn.rtt === 'number') out.rtt = conn.rtt;
    if (typeof conn.downlink === 'number') out.downlink = conn.downlink;
  }
  return out;
}

/** Ada sesi tersimpan di penyimpanan lokal → pengunjung ini pengelola yang sedang masuk. */
function pegangSesi(): 0 | 1 {
  try {
    return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token')) ? 1 : 0;
  } catch {
    return 0;
  }
}

/** Catat satu tindakan. Tidak ada jaringan di sini: angkanya ikut pada detak berikutnya. */
export function jejakAksi(kunci: string): void {
  try {
    const l = ambil();
    const nama = String(kunci || '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 28);
    if (!nama) return;
    if (Object.keys(l.aksi).length >= MAKS_AKSI && l.aksi[nama] === undefined) return;
    l.aksi[nama] = Math.min(100000, (l.aksi[nama] || 0) + 1);
    simpan(l);
  } catch {
    /* pengukuran tidak boleh melempar ke pemanggilnya */
  }
}

let berjalan = false;
let terlihat = Date.now();

function kirim(cfg: JejakSetelan, sidik: string, perangkat: Record<string, string | number>) {
  const l = ambil();
  if (!l.jalur.length) {
    l.jalur = [jalurHalaman()];
    l.views = 1;
  }
  const body = {
    _sesi: idSesi(),
    _sidik: sidik,
    _situs: cfg.situs,
    _jejal: l.jalur,
    _views: l.views,
    _detik: Math.round(l.detik),
    _mulai: new Date(l.mulai).toISOString(),
    _perangkat: { ...perangkat, gulir: gulirTertinggi(), akun: pegangSesi() },
    _asal: rujukanDari(typeof document === 'undefined' ? '' : document.referrer),
    _aksi: l.aksi,
  };
  /* keepalive: detak terakhir sebelum tab ditutup masih sempat berangkat tanpa antrean. */
  void fetch(`${cfg.url}/rest/v1/rpc/catat_kunjung`, {
    method: 'POST',
    keepalive: true,
    headers: {
      'content-type': 'application/json',
      apikey: cfg.kunci,
      authorization: `Bearer ${cfg.kunci}`,
      prefer: 'return=minimal',
    },
    body: JSON.stringify(body),
  }).catch(() => undefined);
}

function gulirTertinggi(): number {
  try {
    const tinggi = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    return Math.round(Math.min(100, Math.max(0, (scrollY / tinggi) * 100)));
  } catch {
    return 0;
  }
}

/** Hitung detik hanya saat tab terlihat; `visibilitychange` menutup dan membuka jendela. */
function tutupJendela(l: Lacak): Lacak {
  if (terlihat) {
    l.detik = Math.min(PLAFON_DETIK, l.detik + (Date.now() - terlihat) / 1000);
  }
  terlihat = 0;
  return l;
}

/**
 * Pasang penangkap untuk satu halaman. Dipanggil dari galeri setelah konten termuat
 * (tuas `site_info.jejak` sudah diketahui) dan dari portofolio lewat berkasnya sendiri.
 * Penyadap peristiwa hanya dipasang sekali per muatan dokumen, jadi StrictMode atau pemanggilan
 * ulang tidak menggandakan detak.
 */
export function mulaiJejak(cfg: JejakSetelan): void {
  if (berjalan || !cfg.url || !cfg.kunci) return;
  if (typeof document === 'undefined' || typeof location === 'undefined') return;
  berjalan = true;

  void (async () => {
    const sidik = await sidikPeranti();
    /* Tanpa sidik tidak ada baris yang sah: lebih baik tidak mengukur daripada menebak. */
    if (!sidik) return;
    const perangkat = await sifatPerangkat();

    const l = ambil();
    const halaman = jalurHalaman();
    if (!l.jalur.includes(halaman)) {
      l.jalur = [...l.jalur, halaman].slice(0, MAKS_JALUR);
      l.views += 1;
    }
    if (!l.views) l.views = 1;
    simpan(l);

    const detak = () => {
      const kini = ambil();
      if (terlihat) kini.detik = Math.min(PLAFON_DETIK, kini.detik + (Date.now() - terlihat) / 1000);
      terlihat = Date.now();
      simpan(kini);
      kirim(cfg, sidik, perangkat);
    };

    detak();
    window.setInterval(() => {
      if (document.visibilityState === 'visible') detak();
    }, JARAK_DETAK);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') terlihat = Date.now();
      else {
        /* Tab yang disembunyikan bisa tidak pernah kembali — ponsel membunuh tab latar
           tanpa memberi `pagehide`, dan detak per menit tidak berjalan di sana. Kirim
           sekarang supaya detik dan klik terakhir tidak ikut hilang bersama tab-nya. */
        simpan(tutupJendela(ambil()));
        kirim(cfg, sidik, perangkat);
      }
    });

    /* Detak berjalan per menit, jadi tab yang ditutup lebih awal kehilangan seluruh
       detik dan klik sejak detak terakhir — justru pada kunjungan singkat yang paling
       ingin diketahui. `keepalive` pada pengiriman dibuat untuk saat seperti ini.
       Pembaruan di sisi server menyatukan barisnya lewat sesi yang sama, bukan menambah. */
    window.addEventListener('pagehide', () => {
      simpan(tutupJendela(ambil()));
      kirim(cfg, sidik, perangkat);
    });

    /* Galeri dan halaman karya berpindah bagian lewat hash; jalur ikut bertambah. */
    window.addEventListener('hashchange', () => {
      const baru = ambil();
      const halaman = jalurHalaman();
      if (!baru.jalur.includes(halaman)) {
        baru.jalur = [...baru.jalur, halaman].slice(0, MAKS_JALUR);
        baru.views += 1;
      }
      simpan(baru);
    });
  })().catch(() => undefined);
}
