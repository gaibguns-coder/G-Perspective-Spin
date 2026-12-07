#!/usr/bin/env node
/**
 * Bangkitkan public/sitemap.xml, public/peta-alamat.txt, dan public/robots.txt.
 *
 *   node tools/seo.cjs [https://host-tayang] [--tambah=/a,/b]
 *
 * Kenapa argumen dan bukan baca database: kunci Supabase hanya ada di berkas env dan
 * tidak boleh dibaca alat ini, sedangkan jalur baru justru diketahui orang yang sedang
 * menambahkannya. Sitemap yang lebih pendek lebih baik daripada sitemap yang berisi
 * alamat yang tidak menjawab 200.
 *
 * Kenapa kartu galeri TIDAK ikut didaftarkan: tautan kartu ditulis `/#/karya/3` dan
 * mesin pencari membuang bagian hash, jadi sepuluh entri yang berbeda hanya di hash
 * dianggap salinan halaman yang sama. Konsekuensinya alamat kartu dibuat untuk dibagikan
 * orang, bukan untuk diindeks; yang bisa diindeks hanyalah berkas yang benar-benar
 * menjawab 200 di server.
 *
 * Kenapa TANPA <changefreq> dan <priority>: Google menyatakan keduanya diabaikan, dan
 * <lastmod> hanya dipakai bila terbukti cocok dengan tanggal perubahan sebenarnya.
 * Tanggal diambil dari waktu ubah berkas hasil build, bukan dari jam saat skrip jalan —
 * tanggal yang lebih baru dari isi berkas justru membuat mesin pencari menghentikan
 * kepercayaan pada seluruh peta alamat.
 */
const { writeFileSync, mkdirSync, existsSync, statSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const AKAR = join(__dirname, '..');
const ASAL = 'https://g-perspective-spin-c6vh82w25x7.qoder.website';

function bacaArgumen() {
  const args = process.argv.slice(2);
  const nilai = (nama) => {
    const entri = args.find(a => a.startsWith(`--${nama}=`));
    return entri ? entri.slice(nama.length + 3) : '';
  };
  return {
    asal: (args.find(a => !a.startsWith('--')) || ASAL).replace(/\/+$/, ''),
    tambah: nilai('tambah')
      .split(',')
      .map(s => s.trim())
      .filter(s => s.startsWith('/')),
  };
}

const { asal, tambah } = bacaArgumen();

const EKSI = /\.(?:tsx?|css|html)$/;
/* Berkas halaman portofolio masuk ke chunk sendiri, jadi perubahannya tidak mengubah
   isi bundle galeri. Digabung sembarangan membuat <lastmod> "/" lebih baru dari
   isinya — kondisi yang justru membuat Google mengabaikan seluruh tanggal. */
const MILIK_PORTOFOLIO = /^portofolio\./;

/* Waktu ubah dibaca apa adanya: di mesin dengan jam daerah UTC+7, berkas yang diubah
   pukul 06:00 lokal masih tercatat 23:00 UTC hari sebelumnya. Dipakai sampai sini supaya
   tanggal yang dijanjikan tidak pernah mendahului isi halaman. */
const tanggalUTC = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Waktu ubah terbaru dari berkas/folder sumber, kosong bila tidak ada yang cocok. */
function terbaru(calon, buang = () => false) {
  let waktu = 0;
  const jalan = (p, saring) => {
    if (!existsSync(p)) return;
    const s = statSync(p);
    /* Candidate berupa berkas dihitung apa pun ekstensinya; hanya hasil jalan kaki
       folder yang disaring supaya berkas mati tidak ikut menaikkan tanggal. */
    if (!s.isDirectory()) {
      if (!saring || EKSI.test(p)) waktu = Math.max(waktu, s.mtimeMs);
      return;
    }
    for (const nama of readdirSync(p)) {
      const anak = join(p, nama);
      const s = statSync(anak);
      /* Folder uji dilewati: berkasnya tidak ikut dibangun ke halaman, jadi
         mengubahnya tidak boleh menaikkan tanggal yang dijanjikan ke mesin pencari. */
      if (s.isDirectory()) {
        if (nama !== 'test') jalan(anak, true);
        continue;
      }
      if (EKSI.test(anak) && !buang(nama)) waktu = Math.max(waktu, s.mtimeMs);
    }
  };
  for (const p of calon) jalan(p, false);
  return waktu ? tanggalUTC(waktu) : '';
}

const hanyaGaleri = (nama) => MILIK_PORTOFOLIO.test(nama);

/* Jalur dari --tambah hanya didaftarkan kalau berkasnya benar-benar ada di `public/`
   atau `dist/`. Alamat yang lolos tanpa sumber menjawab 404 di server, dan beberapa
   alamat mati membuat mesin pencari berhenti mempercayai seluruh peta alamat. */
const tambahan = tambah
  .map(lok => ({ lok: `${asal}${lok}`, sumber: [join('public', lok), join('dist', lok)] }))
  .filter(e => {
    const ada = e.sumber.some(s => existsSync(join(AKAR, s)));
    if (!ada) console.warn(`seo: ${e.lok} dibuang — ${e.sumber.join(' atau ')} tidak ada`);
    return ada;
  });

/** Hanya berkas dan jalur yang benar-benar ada di server. */
const entri = [
  { lok: `${asal}/`, sumber: ['index.html', 'vite.config.ts', 'src'], buang: hanyaGaleri },
  { lok: `${asal}/portofolio.html`, sumber: ['portofolio.html', 'src/portofolio.ts', 'src/portofolio.css'] },
  ...tambahan,
];

function baris(e) {
  const tanggal = terbaru(e.sumber.map(s => join(AKAR, s)), e.buang);
  /* Tanpa berkas sumber, lebih baik <lastmod> hilang daripada diisi tanggal hari ini. */
  return `  <url><loc>${e.lok}</loc>${tanggal ? `<lastmod>${tanggal}</lastmod>` : ''}</url>`;
}

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- Dibangkitkan oleh tools/seo.cjs. Jalankan ulang setelah menambah berkas. -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entri.map(baris),
  '</urlset>',
  '',
].join('\n');

/* Peta alamat teks (.txt) dipasang mendampingi yang XML karena inang Sites menyimpan
   berkas .xml tanpa pemetaan MIME, jadi jawabannya `application/octet-stream` dan konsol
   pencarian melaporkan "jenis tidak diketahui". Ekstensi .txt dipetakan ke text/plain,
   dan format teks (satu alamat per baris, tanpa komentar) sah menurut sitemaps.org. */
const petaTeks = [...entri.map(e => e.lok), ''].join('\n');

/* Konsol adalah satu-satunya jalur tulis situs ini: ia tidak menambah apa pun untuk
   mesin pencari dan menyeret sesi masuk ke hasil indeks bila dibiarkan terbuka.
   Tanpa garis miring pun ikut kena — Disallow mencocokkan awalan, dan peramban
   pencari tidak akan pernah menemukan /ceopusat (tanpa garis miring) karena ia 404. */
const robots = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /ceopusat',
  '',
  `Sitemap: ${asal}/sitemap.xml`,
  `Sitemap: ${asal}/peta-alamat.txt`,
  '',
].join('\n');

mkdirSync(join(AKAR, 'public'), { recursive: true });
writeFileSync(join(AKAR, 'public', 'sitemap.xml'), sitemap, 'utf8');
writeFileSync(join(AKAR, 'public', 'peta-alamat.txt'), petaTeks, 'utf8');
writeFileSync(join(AKAR, 'public', 'robots.txt'), robots, 'utf8');
console.log(`sitemap.xml + peta-alamat.txt ${entri.length} alamat → public/\nrobots.txt → public/  asal=${asal}`);
