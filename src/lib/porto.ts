import { tautanAman } from './tautan';

/**
 * Peta suntingan halaman /portofolio.html.
 *
 * Halaman itu HTML statis dua-entri (lihat AGENTS.md): isinya harus tetap ada di berkas
 * supaya perayap tanpa skrip bisa membacanya. Modul ini tidak memindahkan isi itu ke
 * runtime — ia hanya menyusun **daftar medan yang boleh ditimpa** pengelola, lengkap
 * dengan alamat CSS-nya di dalam HTML. Berkas `portofolio.html` tetap satu-satunya
 * sumber bawaan: medan yang kosong di basis data berarti "pakai apa yang tertulis".
 *
 * Karena itu satu daftar dipakai dua arah: panel konsol membangun formulir dari
 * PORTO_GRUP, dan `src/portofolio.ts` memasang nilainya ke DOM dengan sasaran yang sama.
 * Menambah medan berarti menambah satu baris di sini — tidak ada tempat kedua.
 */

export type PortoSifat =
  /** Ganti seluruh isi teks elemen. */
  | 'teks'
  /** Ganti simpul teks terakhir saja: dipakai pada tombol yang ikonnya <svg> ikut anak. */
  | 'ekor'
  /** Tulis atribut href, disaring lewat tautanAman(). */
  | 'href';

export interface PortoMedan {
  /** Kunci di kolom jsonb, bentuknya `bagian[i].medan`. */
  kunci: string;
  label: string;
  /** Alamat CSS di dalam portofolio.html; harus benar-benar ada, diuji dengan peramban. */
  sasaran: string;
  sifat: PortoSifat;
  petunjuk?: string;
  /** true = textarea, bukan input satu baris. */
  uraian?: boolean;
  maks?: number;
}

export interface PortoGrup {
  judul: string;
  petunjuk: string;
  medan: PortoMedan[];
}

const MEDAN = (kunci: string, label: string, sasaran: string, sifat: PortoSifat, extra: Partial<PortoMedan> = {}): PortoMedan => ({
  kunci,
  label,
  sasaran,
  sifat,
  ...extra,
});

const KARTU = '#daftar-karya .lp-item';
const ARSIP = '.lp-arsip dl > div';
const KEMAMPUAN = '#kemampuan dl > div';

/** Enam kartu karya + dua proyek arsip: jumlah tetap, hanya teksnya yang bisa diubah. */
function medanKartu(i: number): PortoMedan[] {
  const dasar = `${KARTU}:nth-of-type(${i})`;
  const daftar = [
    MEDAN(`karya${i}.status`, `Status kartu ${i}`, `${dasar} .lp-badge`, 'teks', {
      petunjuk: 'Baris kecil berwarna di atas judul, misalnya "Aktif · publik".',
    }),
    MEDAN(`karya${i}.judul`, `Judul kartu ${i}`, `${dasar} h3`, 'teks', {
      petunjuk: 'Nama karya. Angka "enam" di judul bagian dan di data terstruktur ikut nilai ini.',
    }),
    MEDAN(`karya${i}.ringkas`, `Ringkasan kartu ${i}`, `${dasar} .lp-tag`, 'teks', {
      petunjuk: 'Satu baris di bawah judul: jenis layanan, bukan slogan.',
    }),
    MEDAN(`karya${i}.cerita`, `Cerita kartu ${i}`, `${dasar} .lp-item-isi > p:nth-of-type(3)`, 'teks', {
      uraian: true,
      maks: 900,
      petunjuk: 'Paragraf panjang di dalam kartu. Jangan mengarang angka, klien, atau rating.',
    }),
    MEDAN(`karya${i}.tautan1`, `Label tombol ${i}`, `${dasar} .lp-tautan a:nth-of-type(1)`, 'teks', {
      petunjuk: 'Tulis "Buka toko", "Coba reservasi" — kata kerja yang sesuai keadaan.',
    }),
    MEDAN(`karya${i}.href1`, `Alamat tombol ${i}`, `${dasar} .lp-tautan a:nth-of-type(1)`, 'href', {
      petunjuk: 'Hanya /relatif, #jangkar, atau https://penuh. Tautan yang belum terbukti menjawab 200 biarkan kosong.',
    }),
  ];
  if (i === 1) {
    /* Hanya kartu pertama yang punya tombol kedua (tautan repositori). */
    daftar.push(
      MEDAN('karya1.tautan2', 'Label tombol kedua kartu 1', `${dasar} .lp-tautan a:nth-of-type(2)`, 'teks'),
      MEDAN('karya1.href2', 'Alamat tombol kedua kartu 1', `${dasar} .lp-tautan a:nth-of-type(2)`, 'href', {
        petunjuk: 'Hanya /relatif, #jangkar, atau https://penuh.',
      }),
    );
  }
  return daftar;
}

function medanArsip(i: number): PortoMedan[] {
  const dasar = `${ARSIP}:nth-of-type(${i})`;
  return [
    MEDAN(`arsip${i}.judul`, `Judul proyek ${i}`, `${dasar} dt`, 'teks'),
    MEDAN(`arsip${i}.isi`, `Cerita proyek ${i}`, `${dasar} dd`, 'teks', { uraian: true, maks: 900 }),
  ];
}

function medanKemampuan(i: number): PortoMedan[] {
  const dasar = `${KEMAMPUAN}:nth-of-type(${i})`;
  return [
    MEDAN(`kem${i}.judul`, `Judul kemampuan ${i}`, `${dasar} dt`, 'teks'),
    MEDAN(`kem${i}.isi`, `Isi kemampuan ${i}`, `${dasar} dd`, 'teks', { uraian: true, maks: 900 }),
  ];
}

function medanLangkah(i: number): PortoMedan[] {
  const dasar = `#cara ol > li:nth-of-type(${i})`;
  return [
    MEDAN(`cara${i}.judul`, `Judul langkah ${i}`, `${dasar} h3`, 'teks'),
    MEDAN(`cara${i}.isi`, `Isi langkah ${i}`, `${dasar} p`, 'teks', { uraian: true, maks: 600 }),
  ];
}

function medanTanya(i: number): PortoMedan[] {
  const dasar = `#tanya details:nth-of-type(${i})`;
  return [
    MEDAN(`tanya${i}.tanya`, `Pertanyaan ${i}`, `${dasar} summary`, 'teks', {
      petunjuk: 'Pertanyaan yang muncul sebagai baris terbuka. Jawaban di bawahnya ikut masuk data terstruktur FAQPage.',
    }),
    MEDAN(`tanya${i}.jawab`, `Jawaban ${i}`, `${dasar} p`, 'teks', { uraian: true, maks: 1200 }),
  ];
}

function medanNav(i: number): PortoMedan[] {
  const dasar = `.lp-menu a:nth-of-type(${i})`;
  return [
    MEDAN(`nav${i}.teks`, `Menu ${i}`, `${dasar}`, 'teks'),
    MEDAN(`nav${i}.href`, `Alamat menu ${i}`, `${dasar}`, 'href', {
      petunjuk: 'Biasanya jangkar bagian, misalnya #karya. Hanya /relatif, #jangkar, atau https://penuh.',
    }),
  ];
}

export const PORTO_GRUP: PortoGrup[] = [
  {
    judul: 'Menu atas',
    petunjuk: 'Baris navigasi kecil di kepala halaman karya dan tombol di ujung kanannya.',
    medan: [...[1, 2, 3, 4].flatMap(medanNav),
      MEDAN('cta.teks', 'Label tombol kanan atas', '.lp-topi .lp-kecil', 'teks'),
      MEDAN('cta.href', 'Alamat tombol kanan atas', '.lp-topi .lp-kecil', 'href', {
        petunjuk: 'Isi "/" untuk kembali ke kincin galeri.',
      }),
    ],
  },
  {
    judul: 'Bagian pembuka',
    petunjuk: 'Judul besar halaman, sub judul, dua tombol, dan empat butir di bawahnya.',
    medan: [
      MEDAN('hero.eyebrow', 'Baris kecil di atas judul', '.lp-hero .lp-eyebrow', 'teks', {
        petunjuk: 'Biasanya "Portofolio · 2026". Tahun di sini tidak mengubah tahun di garis kaki.',
      }),
      MEDAN('hero.judul', 'Judul besar', '.lp-hero h1', 'teks', { maks: 160 }),
      MEDAN('hero.sub', 'Sub judul', '.lp-hero .lp-sub', 'teks', { uraian: true, maks: 900 }),
      MEDAN('hero.wa', 'Label tombol konsultasi', '.lp-hero .lp-aksi .lp-utama', 'ekor', {
        petunjuk: 'Ikon WhatsApp di dalam tombol tetap utuh; hanya tulisannya yang berganti.',
      }),
      MEDAN('hero.karya', 'Label tombol karya', '.lp-hero .lp-aksi .lp-garis', 'teks', {
        petunjuk: 'Bila menyebut jumlah, pastikan angkanya sama dengan kartu yang ada — enam.',
      }),
      ...[1, 2, 3, 4].map(i =>
        MEDAN(`key${i}`, `Butir ${i}`, `.lp-key li:nth-of-type(${i})`, 'teks', {
          petunjuk: 'Butir 2 dan 3 hanya terlihat oleh Anda yang login sebagai pemilik.',
        }),
      ),
    ],
  },
  {
    judul: 'Karya',
    petunjuk: 'Judul bagian dan enam kartu karya. Kartu tidak bisa ditambah atau dihapus dari sini.',
    medan: [
      MEDAN('karya.eyebrow', 'Baris kecil judul bagian', '#karya .lp-karya-kepala .lp-eyebrow', 'teks'),
      MEDAN('karya.judul', 'Judul bagian', '#karya .lp-karya-kepala h2', 'teks', {
        petunjuk: 'Bila menyebut angka, ia harus sama dengan jumlah kartu dan dengan numberOfItems di data terstruktur.',
      }),
      MEDAN('karya.catat', 'Catatan di atas kartu', '#karya .lp-karya-catat', 'teks', { uraian: true, maks: 900 }),
      ...[1, 2, 3, 4, 5, 6].flatMap(medanKartu),
    ],
  },
  {
    judul: 'Proyek belum tayang',
    petunjuk: 'Blok arsip di bawah daftar kartu: dua proyek yang belum punya alamat publik.',
    medan: [
      MEDAN('arsip.judul', 'Judul blok', '.lp-arsip h3', 'teks'),
      ...[1, 2].flatMap(medanArsip),
    ],
  },
  {
    judul: 'Kemampuan',
    petunjuk: 'Daftar "apa yang dikerjakan" — tujuh butir judul dan isi.',
    medan: [
      MEDAN('kem.eyebrow', 'Baris kecil judul bagian', '#kemampuan .lp-eyebrow', 'teks'),
      MEDAN('kem.judul', 'Judul bagian', '#kemampuan h2', 'teks'),
      ...[1, 2, 3, 4, 5, 6, 7].flatMap(medanKemampuan),
    ],
  },
  {
    judul: 'Cara kerja',
    petunjuk: 'Tiga langkah bernomor dari percakapan sampai tayang.',
    medan: [
      MEDAN('cara.eyebrow', 'Baris kecil judul bagian', '#cara .lp-eyebrow', 'teks'),
      MEDAN('cara.judul', 'Judul bagian', '#cara h2', 'teks', {
        petunjuk: 'Bila menyebut "tiga langkah", tetap tiga: butirnya tidak bisa ditambah dari sini.',
      }),
      ...[1, 2, 3].flatMap(medanLangkah),
    ],
  },
  {
    judul: 'Pertanyaan',
    petunjuk: 'Empat butir tanya-jawab. Isinya ikut masuk data terstruktur FAQPage, jadi keduanya selalu sama.',
    medan: [
      MEDAN('tanya.eyebrow', 'Baris kecil judul bagian', '#tanya .lp-eyebrow', 'teks'),
      MEDAN('tanya.judul', 'Judul bagian', '#tanya h2', 'teks'),
      ...[1, 2, 3, 4].flatMap(medanTanya),
    ],
  },
  {
    judul: 'Penutup dan kontak',
    petunjuk: 'Bagian terakhir: ajakan, dua paragraf, dan tiga tombol. Nomor WhatsApp serta email disunting dari Metadata → Kontak portofolio.',
    medan: [
      MEDAN('kontak.eyebrow', 'Baris kecil judul bagian', '#kontak .lp-eyebrow', 'teks'),
      MEDAN('kontak.judul', 'Judul bagian', '#kontak h2', 'teks', { maks: 160 }),
      MEDAN('kontak.isi1', 'Paragraf pertama', '#kontak p:nth-of-type(2)', 'teks', { uraian: true, maks: 900 }),
      MEDAN('kontak.isi2', 'Paragraf kedua', '#kontak p:nth-of-type(3)', 'teks', { uraian: true, maks: 900 }),
      MEDAN('kontak.wa', 'Label tombol WhatsApp', '#kontak .lp-aksi a:nth-of-type(1)', 'teks'),
      MEDAN('kontak.email', 'Label tombol email', '#kontak .lp-aksi a:nth-of-type(2)', 'teks'),
      MEDAN('kontak.galeri', 'Label tombol galeri', '#kontak .lp-aksi a:nth-of-type(3)', 'teks'),
    ],
  },
  {
    judul: 'Garis kaki',
    petunjuk:
      'Baris paling bawah. Tanda © beserta tahunnya ditulis skrip ke <span id="tahun"> dan nama "G-Perspective" harus sama ' +
      'dengan nama situs di konsol galeri, jadi keduanya sengaja tidak diberi kolom — yang bisa disunting hanya dua tautannya.',
    medan: [
      MEDAN('kaki.tautan1', 'Label tautan kiri', '.lp-bawah a:nth-of-type(1)', 'teks', {
        petunjuk: 'Biasanya "Galeri 3D": jalan pulang ke kincin.',
      }),
      MEDAN('kaki.href1', 'Alamat tautan kiri', '.lp-bawah a:nth-of-type(1)', 'href', {
        petunjuk: 'Isi "/" untuk kembali ke galeri. Hanya /relatif, #jangkar, atau https://penuh.',
      }),
      MEDAN('kaki.tautan2', 'Label tautan kanan', '.lp-bawah a:nth-of-type(2)', 'teks', {
        petunjuk: 'Biasanya "GitHub" atau "Repositori".',
      }),
      MEDAN('kaki.href2', 'Alamat tautan kanan', '.lp-bawah a:nth-of-type(2)', 'href', {
        petunjuk: 'Alamat repositori. Biarkan kosong bila tautannya belum terbukti membuka halaman yang benar.',
      }),
    ],
  },
];

/** Semua kunci yang boleh disimpan, urutan sama dengan daftar di atas. */
export const PORTO_KUNCI: string[] = PORTO_GRUP.flatMap(g => g.medan.map(m => m.kunci));

/** Peta kunci → teks bersih; kunci yang tidak dikenal dibuang supaya baris jsonb tetap ramping. */
export type PortoData = Record<string, string>;

const PANJANG_UREIAN = 900;

/** Bersihkan apa pun yang datang dari basis data atau formulir menjadi peta kunci → teks. */
export function portoBersih(data: unknown): PortoData {
  const asal = data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  const hasil: PortoData = {};
  for (const grup of PORTO_GRUP) {
    for (const medan of grup.medan) {
      const mentah = asal[medan.kunci];
      if (typeof mentah !== 'string') continue;
      const batas = medan.maks ?? (medan.uraian ? PANJANG_UREIAN : 240);
      const nilai = medan.sifat === 'href' ? tautanAman(mentah) : mentah.trim().slice(0, batas);
      if (nilai) hasil[medan.kunci] = nilai;
    }
  }
  return hasil;
}

/**
 * Kumpulkan simpul teks non-kosong sebuah elemen; `pop()` mengambil yang paling kanan.
 * Dipakai dua arah: `tulisEkor` menulis ulang simpul terakhir itu, `bacaMedan` mengambilnya
 * sebagai nilai bawaan. Karena keduanya menyadap dengan aturan yang sama, tidak ada tombol
 * yang terbaca tapi tidak bisa ditulis — atau sebaliknya.
 */
function simpulTeks(el: Element): Node[] {
  const luar: Node[] = [];
  for (const anak of Array.from(el.childNodes)) {
    if (anak.nodeType === 3 && (anak.textContent ?? '').trim()) luar.push(anak);
  }
  return luar;
}

/**
 * Tulis label tombol tanpa merapikan whitespace induk. Yang diubah hanya simpul teks paling
 * kanan; spasi dan lompatan baris di sekeliling ikon <svg> dibiarkan apa adanya supaya
 * memasang teks bawaan kembali ke halaman tidak mengubah satu bait pun sumber.
 */
function tulisEkor(el: Element, nilai: string): void {
  const akhir = simpulTeks(el).pop();
  if (akhir) akhir.textContent = nilai;
  else el.appendChild(el.ownerDocument.createTextNode(nilai));
}

/**
 * Pasang suntingan ke dokumen halaman. Dimuat dari `src/portofolio.ts` lewat REST biasa.
 * Nilai yang kosong, kunci yang tidak ada, dan alamat yang gugur di `tautanAman()` tidak
 * pernah menulis apa pun — teks HTML bawaan tetap berdiri.
 */
export function terapkanPorto(doc: Document, data: PortoData): number {
  const bersih = portoBersih(data);
  let kena = 0;
  for (const grup of PORTO_GRUP) {
    for (const medan of grup.medan) {
      const nilai = bersih[medan.kunci];
      if (!nilai) continue;
      const el = doc.querySelector(medan.sasaran);
      if (!el) continue;
      if (medan.sifat === 'href') {
        el.setAttribute('href', nilai);
        kena += 1;
        continue;
      }
      if (medan.sifat === 'ekor') tulisEkor(el, nilai);
      else el.textContent = nilai;
      kena += 1;
    }
  }
  selaraskanJsonLd(doc, bersih);
  return kena;
}

/**
 * Baca teks yang terazan di halaman saat ini — kebalikan dari `terapkanPorto()` dan
 * memakai daftar medan yang sama, jadi tidak mungkin ada medan yang bisa ditulis tapi
 * tidak bisa dibaca. Panel konsol membutuhkannya: tanpa ini formulirnya hanya kolom
 * kosong, dan pengelola tidak melihat apa yang sebenarnya tertulis di halaman.
 */
function bacaMedan(el: Element, sifat: PortoSifat): string {
  if (sifat === 'href') return (el.getAttribute('href') ?? '').trim();
  /* 'ekor' memakai penyadapan yang sama dengan tulisEkor: tombol berisi ikon lalu teks. */
  if (sifat === 'ekor') return (simpulTeks(el).pop()?.textContent ?? '').trim();
  return el.textContent ?? '';
}

/** Lompatan baris dan spasi ganda di HTML bukan bagian dari tulisannya, jadi diruntuhkan. */
const rapikan = (nilai: string, sifat: PortoSifat) => (sifat === 'href' ? nilai : nilai.replace(/\s+/g, ' ').trim());

/** Nilai bawaan tiap medan, dibaca dari dokumen halaman. Kunci yang sasarannya tidak ada tidak ikut. */
export function portoAwal(doc: Document): PortoData {
  const hasil: PortoData = {};
  for (const grup of PORTO_GRUP) {
    for (const medan of grup.medan) {
      const el = doc.querySelector(medan.sasaran);
      if (!el) continue;
      const batas = medan.maks ?? (medan.uraian ? PANJANG_UREIAN : 240);
      const nilai = rapikan(bacaMedan(el, medan.sifat), medan.sifat).slice(0, batas);
      if (nilai) hasil[medan.kunci] = nilai;
    }
  }
  return hasil;
}

/**
 * Data terstruktur di <head> wajib sama dengan yang terlihat: FAQPage dilarang
 * menyimpan jawaban yang tidak ada di halaman, dan ItemList dilarang menyebut karya
 * yang judulnya sudah diganti. Suntingan di atas hanya mengubah DOM, jadi blok JSON-LD
 * ditulis ulang dari kunci yang sama.
 */
function selaraskanJsonLd(doc: Document, data: PortoData): void {
  doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]').forEach(blok => {
    let objek: Record<string, unknown>;
    try {
      objek = JSON.parse(blok.textContent ?? '') as Record<string, unknown>;
    } catch {
      return;
    }
    let ubah = false;
    if (objek['@type'] === 'FAQPage' && Array.isArray(objek.mainEntity)) {
      objek.mainEntity.forEach((butir, i) => {
        const t = data[`tanya${i + 1}.tanya`];
        const j = data[`tanya${i + 1}.jawab`];
        const b = (butir ?? {}) as Record<string, unknown>;
        if (t) {
          b.name = t;
          ubah = true;
        }
        const jawaban = (b.acceptedAnswer ?? {}) as Record<string, unknown>;
        if (j) {
          jawaban.text = j;
          b.acceptedAnswer = jawaban;
          ubah = true;
        }
      });
    }
    if (objek['@type'] === 'ItemList' && Array.isArray(objek.itemListElement)) {
      objek.itemListElement.forEach((butir, i) => {
        const judul = data[`karya${i + 1}.judul`];
        const item = ((butir ?? {}) as Record<string, unknown>).item;
        if (judul && item && typeof item === 'object') {
          (item as Record<string, unknown>).name = judul;
          ubah = true;
        }
      });
    }
    if (ubah) blok.textContent = JSON.stringify(objek);
  });
}
