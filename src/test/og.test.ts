import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { OG_PANJANG_MAKS, ogAlamat, ogKarya, ogSitus, pangkasOg, type BawaanOg } from '@/lib/og';
import { kontenBawaan } from '@/lib/settings';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const baca = (relatif: string) => readFileSync(join(AKAR, relatif), 'utf8');
const ASAL = 'https://g-perspective-spin-c6vh82w25x7.qoder.website';
const BAWAAN: BawaanOg = {
  judul: 'G-Perspective-Spin — Galeri Gambar 3D',
  deskripsi: 'Koleksi gambar dalam gerak, dilihat dari sudut pandang baru.',
  gambar: '/og-galeri.png',
};

describe('alamat untuk mesin pratinjau', () => {
  it('menyerap alamat relatif ke alamat situs', () => {
    expect(ogAlamat('/karya/galeri-3d.png', ASAL)).toBe(`${ASAL}/karya/galeri-3d.png`);
    expect(ogAlamat('/og-galeri.png', `${ASAL}/`)).toBe(`${ASAL}/og-galeri.png`);
  });

  it('membiarkan https apa adanya dan menolak sisanya', () => {
    expect(ogAlamat('https://luar/contoh.png', ASAL)).toBe('https://luar/contoh.png');
    /* http gugur karena situs ini tayang di https; //host gugur karena protokolnya
       tidak bisa dipastikan; data-URI gugur karena tidak ada berkas yang bisa diambil. */
    expect(ogAlamat('http://luar/contoh.png', ASAL)).toBe('');
    expect(ogAlamat('//cdn.example.com/contoh.png', ASAL)).toBe('');
    expect(ogAlamat('data:image/svg+xml,%3Csvg%3E', ASAL)).toBe('');
    expect(ogAlamat('javascript:alert(1)', ASAL)).toBe('');
    expect(ogAlamat('', ASAL)).toBe('');
    expect(ogAlamat(null, ASAL)).toBe('');
  });

  it('menolak karakter yang bisa menutup atribut content', () => {
    expect(ogAlamat('/a b.png', ASAL)).toBe('');
    expect(ogAlamat('/a"b.png', ASAL)).toBe('');
    expect(ogAlamat('/a<b.png', ASAL)).toBe('');
  });
});

describe('pemotongan cerita', () => {
  it('membiarkan teks yang memang pendek', () => {
    expect(pangkasOg('  Toko   streetwear  ')).toBe('Toko streetwear');
  });

  it('memotong di batas kata, bukan di tengah kata', () => {
    const panjang = 'kata '.repeat(100).trim();
    const hasil = pangkasOg(panjang);
    expect(hasil.length).toBeLessThanOrEqual(OG_PANJANG_MAKS + 2);
    expect(hasil.endsWith('kata …')).toBe(true);
  });

  it('membuang tanda baca gantung sebelum tanda potong', () => {
    const kalimat = `${'x'.repeat(198)}, lalu lanjut`;
    expect(pangkasOg(kalimat)).toBe(`${'x'.repeat(198)} …`);
  });
});

describe('nilai pratinjau saat tidak ada kartu yang terbuka', () => {
  it('menunjuk akar situs dengan gambar absolut', () => {
    expect(ogSitus(BAWAAN, ASAL)).toEqual({
      'og:title': BAWAAN.judul,
      'og:description': BAWAAN.deskripsi,
      'og:url': `${ASAL}/`,
      'og:image': `${ASAL}/og-galeri.png`,
      'twitter:image': `${ASAL}/og-galeri.png`,
    });
  });

  it('tidak menulis gambar bila nilai admin bukan berkas yang bisa diambil', () => {
    const tanpa = ogSitus({ ...BAWAAN, gambar: 'logo.png' }, ASAL);
    expect('og:image' in tanpa).toBe(false);
    expect('twitter:image' in tanpa).toBe(false);
  });
});

describe('nilai pratinjau satu kartu', () => {
  const kartu = {
    title: 'Website Booking dan Reservasi — Arunika',
    description: 'Sistem reservasi dengan jadwal, stok kamar, dan persetujuan admin.',
    image_url: '/karya/arunika-reservasi.png',
  };

  it('memakai judul kartu, merek, dan alamat hash posisinya', () => {
    const peta = ogKarya(kartu, 5, BAWAAN, ASAL);
    expect(peta['og:title']).toBe(`${kartu.title} — G-Perspective-Spin`);
    expect(peta['og:url']).toBe(`${ASAL}/#/karya/5`);
    expect(peta['og:image']).toBe(`${ASAL}/karya/arunika-reservasi.png`);
    expect(peta['og:image:alt']).toBe(kartu.title);
  });

  it('mewarisi judul dan cerita halaman bila barisnya kosong', () => {
    const peta = ogKarya({ title: '  ', description: '', image_url: '/karya/x.png' }, 2, BAWAAN, ASAL);
    expect(peta['og:title']).toBe(BAWAAN.judul);
    expect(peta['og:description']).toBe(BAWAAN.deskripsi);
    expect(peta['og:image:alt']).toBe('G-Perspective-Spin');
  });

  it('bingkai contoh tidak pernah memasang data-URI sebagai gambar', () => {
    const contoh = { title: 'Bingkai Contoh', description: 'contoh teks, ganti lewat halaman admin', image_url: null };
    const peta = ogKarya(contoh, 12, BAWAAN, ASAL);
    expect(peta['og:image']).toBeUndefined();
    expect(peta['og:url']).toBe(`${ASAL}/#/karya/12`);
  });

  it('memotong cerita kartu yang terlalu panjang untuk kartu pratinjau', () => {
    const peta = ogKarya({ ...kartu, description: 'kata '.repeat(120).trim() }, 1, BAWAAN, ASAL);
    expect(peta['og:description'].length).toBeLessThanOrEqual(OG_PANJANG_MAKS + 2);
  });
});

describe('berkas dan tag yang dibaca perayap tanpa skrip', () => {
  const indeks = baca('index.html');

  it('indeks membawa og:image absolut sendiri, bukan menunggu skrip', () => {
    expect(indeks).toContain(`<meta property="og:url" content="${ASAL}/" />`);
    expect(indeks).toContain(`<meta property="og:image" content="${ASAL}/og-galeri.png" />`);
    expect(indeks).toContain(`<meta name="twitter:image" content="${ASAL}/og-galeri.png" />`);
    expect(indeks).toContain('property="og:image:alt"');
  });

  it('gambar galeri sungguh ada dan berukuran 1200×630', () => {
    const berkas = join(AKAR, 'public', 'og-galeri.png');
    expect(existsSync(berkas)).toBe(true);
    const isi = readFileSync(berkas);
    expect(isi.readUInt32BE(16)).toBe(1200);
    expect(isi.readUInt32BE(20)).toBe(630);
  });

  it('bawaan situs dan tag statis menunjuk berkas yang sama', () => {
    /* Bila kolom `og_image` di `site_info` masih berisi '/logo.png' (bawaan migrasi
       0003), perayap berskrip mendapat kotak 512 px sementara mesin cari mendapat
       bidikan 1200×630. Bawaan kode harus sejalan dengan tag statis. */
    expect(kontenBawaan().info.ogImage).toBe('/og-galeri.png');
    expect(ogSitus(BAWAAN, ASAL)['og:image']).toBe(`${ASAL}/og-galeri.png`);
  });

  it('keterangan gambar halaman ikut dipulihkan, bukan ditinggalkan kartu terakhir', () => {
    const alt = 'Kincin berisi sepuluh kartu karya nyata di dalam koridor perspektif.';
    expect(ogSitus({ ...BAWAAN, alt }, ASAL)['og:image:alt']).toBe(alt);
    /* Tanpa `alt`, tidak ada `og:image:alt` baru yang ditulis — nilai lama dibiarkan,
       dan pemanggil yang serius memulihkan halaman selalu mengirim alt-nya sendiri. */
    expect('og:image:alt' in ogSitus(BAWAAN, ASAL)).toBe(false);
  });

  it('migrasi 0017 hanya memulihkan bawaan, tidak menimpa suntingan pengelola', () => {
    const sql = baca('supabase/migrations/0017_gambar_pratinjau_tautan.sql');
    expect(sql).toMatch(/where og_image = '\/logo\.png'/i);
    expect(sql).toContain("alter column og_image set default '/og-galeri.png'");
    expect(kontenBawaan().info.ogImage).toBe('/og-galeri.png');
  });

  it('gambar pratinjau tidak ikut diunduh saat pemasangan aplikasi', () => {
    /* Perayap tidak memasang service worker, jadi precache hanya memperlambat
       pengunjung yang tidak pernah meminta berkas ini. */
    const sw = baca('public/sw.js');
    expect(sw).not.toContain('/og-galeri.png');
    expect(sw).not.toContain('/og-portofolio.png');
  });

  it('seluruh isi INTI masih masuk akal untuk jaringan ponsel', () => {
    const sw = baca('public/sw.js');
    const daftar = [...sw.matchAll(/'(\/(?:karya|icons)\/[^']+|\/[a-z0-9.-]+\.(?:png|html|webmanifest))'/g)].map(m => m[1]);
    let bobot = 0;
    for (const alamat of daftar) {
      const berkas = existsSync(join(AKAR, 'public', alamat)) ? join(AKAR, 'public', alamat) : join(AKAR, alamat);
      expect(existsSync(berkas), alamat).toBe(true);
      bobot += statSync(berkas).size;
    }
    expect(bobot).toBeLessThan(1200 * 1024);
  });
});

describe('penulisan nilai ke dokumen', () => {
  it('peta ditulis lewat satu jalan, tidak ada <img> yang ikut berubah', () => {
    const galeri = baca('src/components/Gallery.tsx');
    expect(galeri).toContain("import { ogKarya, ogSitus, terapkanOg } from '@/lib/og';");
    /* Satu-satunya penulis `og:` di halaman galeri adalah modul ini; `terapkanMeta()`
       tetap memegang judul/cerita/gambar milik admin, efek kartu menulis setelahnya. */
    expect(galeri.match(/terapkanOg\(/g)!.length).toBe(1);
    expect(galeri).toContain('const posisi = selected ? posisiKarya(window.location.hash) : null;');
  });

  it('modul og tidak menyentuh jaringan, env, maupun basis data', () => {
    const modul = baca('src/lib/og.ts');
    expect(modul).not.toMatch(/fetch\(|supabase|import\.meta\.env|localStorage/);
    expect(modul).toContain('typeof document ===');
  });
});
