#!/usr/bin/env node
/**
 * Bangkitkan public/sitemap.xml dan public/robots.txt.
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
 */
const { writeFileSync, mkdirSync } = require('node:fs');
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
const hari = new Date().toISOString().slice(0, 10);

/** Hanya berkas dan jalur yang benar-benar ada di server. */
const entri = [
  { lok: `${asal}/`, freq: 'weekly', prio: '1.0' },
  { lok: `${asal}/portofolio.html`, freq: 'monthly', prio: '0.9' },
  ...tambah.map(lok => ({ lok: `${asal}${lok}`, freq: 'monthly', prio: '0.7' })),
];

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- Dibangkitkan oleh tools/seo.cjs. Jalankan ulang setelah menambah berkas. -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entri.map(
    e => `  <url><loc>${e.lok}</loc><lastmod>${hari}</lastmod><changefreq>${e.freq}</changefreq><priority>${e.prio}</priority></url>`,
  ),
  '</urlset>',
  '',
].join('\n');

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
  '',
].join('\n');

mkdirSync(join(AKAR, 'public'), { recursive: true });
writeFileSync(join(AKAR, 'public', 'sitemap.xml'), sitemap, 'utf8');
writeFileSync(join(AKAR, 'public', 'robots.txt'), robots, 'utf8');
console.log(`sitemap.xml ${entri.length} alamat → public/  (tambahan=${tambah.length})\nrobots.txt → public/  asal=${asal}`);
