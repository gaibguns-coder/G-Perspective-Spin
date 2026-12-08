import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
  DEFAULT_MOTION,
  kontenBawaan,
  posisiKarya,
  ruteKarya,
  tautanKarya,
  type SiteContent,
} from '@/lib/settings';
import { pilihMetode } from '@/lib/bagi';
import { jebakTab } from '@/lib/fokus';
import {
  bedaBidang,
  bedaKonten,
  bedaKumpulan,
  bedaUrutan,
  jumlahBeda,
  tampilNilai,
} from '@/lib/beda';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const baca = (jalur: string) => readFileSync(join(AKAR, jalur), 'utf8');

describe('alamat kartu galeri', () => {
  it('membaca posisi dari hash', () => {
    expect(posisiKarya('#/karya/3')).toBe(3);
    expect(posisiKarya('#/karya/1')).toBe(1);
    expect(posisiKarya('#/karya/007')).toBe(7);
  });

  it('menganggap segala yang bukan kartu sebagai bukan tautan kartu', () => {
    expect(posisiKarya('')).toBe(0);
    expect(posisiKarya('#/')).toBe(0);
    expect(posisiKarya('#/karya/0')).toBe(0);
    expect(posisiKarya('#/karya/-2')).toBe(0);
    expect(posisiKarya('#/karya/12abc')).toBe(0);
    expect(posisiKarya('#/karya/1234')).toBe(0);
    expect(posisiKarya('#/hal/tips')).toBe(0);
  });

  it('menulis alamat yang sama dengan yang dibacanya', () => {
    expect(ruteKarya(4)).toBe('#/karya/4');
    expect(posisiKarya(ruteKarya(4))).toBe(4);
    /* Dari dokumen lain (surel, pesan) path harus ditulis lebih dulu, hash menyusul. */
    expect(tautanKarya(4)).toBe('/#/karya/4');
    expect(posisiKarya(tautanKarya(4).slice(tautanKarya(4).indexOf('#')))).toBe(4);
  });
});

describe('metode berbagi', () => {
  it('menawarkan Web Share bila ada, tidak peduli konteksnya aman atau tidak', () => {
    expect(pilihMetode({ punyaShare: true, punyaClipboard: true, aman: true })).toBe('share');
    expect(pilihMetode({ punyaShare: true, punyaClipboard: false, aman: false })).toBe('share');
  });

  it('tanpa share: papan klip di konteks aman, textarea di konteks biasa', () => {
    expect(pilihMetode({ punyaShare: false, punyaClipboard: true, aman: true })).toBe('klip');
    expect(pilihMetode({ punyaShare: false, punyaClipboard: false, aman: true })).toBe('undak');
  });

  it('konteks tak aman tanpa share memang tidak bisa menyalin', () => {
    /* navigator.clipboard tidak ada di http, dan execCommand pun diblokir di sana,
       jadi satu-satunya jawaban jujur adalah "ambil alamatnya dari bilah peramban". */
    expect(pilihMetode({ punyaShare: false, punyaClipboard: true, aman: false })).toBe('tak-ada');
    expect(pilihMetode({ punyaShare: false, punyaClipboard: false, aman: false })).toBe('tak-ada');
  });
});

describe('penjepit tab', () => {
  /** Elemen tiruan: hanya bagian yang dipakai `jebakTab` yang dibuat. */
  function tiruan(nama: string) {
    return {
      nama,
      difokus: 0,
      getClientRects: () => [{}],
      focus() {
        this.difokus += 1;
        (globalThis as any).document.activeElement = this;
      },
    };
  }

  function wadah(daftar: ReturnType<typeof tiruan>[]) {
    return {
      querySelectorAll: () => daftar,
      contains: (el: unknown) => daftar.includes(el as ReturnType<typeof tiruan>),
    };
  }

  function tab(shift = false) {
    let dicegah = false;
    return { e: { key: 'Tab', shiftKey: shift, preventDefault: () => (dicegah = true) }, dicegah: () => dicegah };
  }

  /* `jebakTab` membaca dokumen, dan lingkungan tes ini tidak punya: document tiruan
     dipasang per tes supaya fokus yang bergerak bisa dilihat, lalu dibuang lagi. */
  beforeEach(() => {
    (globalThis as any).document = { activeElement: null };
  });
  afterAll(() => {
    delete (globalThis as any).document;
  });

  it('Tab pada elemen terakhir melompat ke elemen pertama', () => {
    const a = tiruan('a');
    const b = tiruan('b');
    const c = tiruan('c');
    (globalThis as any).document.activeElement = c;
    const { e, dicegah } = tab();
    jebakTab(e as unknown as KeyboardEvent, wadah([a, b, c]) as unknown as HTMLElement);
    expect((globalThis as any).document.activeElement).toBe(a);
    expect(dicegah()).toBe(true);
  });

  it('Shift+Tab pada elemen pertama melompat ke elemen terakhir', () => {
    const a = tiruan('a');
    const b = tiruan('b');
    const c = tiruan('c');
    (globalThis as any).document.activeElement = a;
    const { e, dicegah } = tab(true);
    jebakTab(e as unknown as KeyboardEvent, wadah([a, b, c]) as unknown as HTMLElement);
    expect((globalThis as any).document.activeElement).toBe(c);
    expect(dicegah()).toBe(true);
  });

  it('di tengah daftar peramban dibiarkan bergerak sendiri', () => {
    const a = tiruan('a');
    const b = tiruan('b');
    const c = tiruan('c');
    (globalThis as any).document.activeElement = b;
    const { e, dicegah } = tab();
    jebakTab(e as unknown as KeyboardEvent, wadah([a, b, c]) as unknown as HTMLElement);
    expect(dicegah()).toBe(false);
    expect(b.difokus).toBe(0);
  });

  it('fokus yang lolos ke luar wadah ditarik kembali ke elemen pertama', () => {
    const a = tiruan('a');
    const b = tiruan('b');
    (globalThis as any).document.activeElement = tiruan('luar');
    const { e, dicegah } = tab();
    jebakTab(e as unknown as KeyboardEvent, wadah([a, b]) as unknown as HTMLElement);
    expect((globalThis as any).document.activeElement).toBe(a);
    expect(dicegah()).toBe(true);
  });

  it('wadah kosong menahan Tab supaya tidak berlari ke bilah alamat', () => {
    const { e, dicegah } = tab();
    jebakTab(e as unknown as KeyboardEvent, wadah([]) as unknown as HTMLElement);
    expect(dicegah()).toBe(true);
  });

  it('tombol nonaktif dan elemen tersembunyi tidak ikut dihitung', () => {
    const teks = baca('src/lib/fokus.ts');
    expect(teks).toContain('button:not([disabled])');
    /* `offsetParent` tidak dipakai: elemen dialog ber-`position: fixed` selalu
       ber-`offsetParent` null, sehingga semua isinya akan dibuang. */
    expect(teks).toContain('getClientRects()');
    expect(teks).not.toContain('offsetParent !== null');
    /* Pendengaran pada document (fase penangkapan), bukan pada wadah. */
    expect(teks).toContain("document.addEventListener('keydown', turun, true)");
  });
});

describe('nilai untuk manusia', () => {
  it('tuas dan angka tidak ditampilkan mentah', () => {
    expect(tampilNilai(true)).toBe('nyala');
    expect(tampilNilai(false)).toBe('mati');
    expect(tampilNilai(12)).toBe('12');
    expect(tampilNilai(2.5)).toBe('2.5');
    expect(tampilNilai(0.12349)).toBe('0.123');
  });

  it('kosong selalu tampak sama', () => {
    for (const v of [undefined, null, '', '   ']) expect(tampilNilai(v)).toBe('—');
  });

  it('paragraf dipadatkan dan dipotong dengan tanda elipsis', () => {
    expect(tampilNilai('baris satu\n   baris dua\t')).toBe('baris satu baris dua');
    const panjang = 'x'.repeat(200);
    const hasil = tampilNilai(panjang);
    expect(hasil.length).toBe(72);
    expect(hasil.endsWith('…')).toBe(true);
  });
});

describe('mesin perbedaan draf', () => {
  it('kolom yang sama nilainya tidak dilaporkan', () => {
    const sama = { label: 'A', text: 'B', visible: true };
    expect(bedaBidang(sama, { ...sama }, { label: 'Nama', text: 'Isi' })).toEqual([]);
  });

  it('memakai nama kolom yang manusiawi dan nama baris sebagai awalan', () => {
    const baris = bedaBidang({ speed: 1 }, { speed: 2 }, { speed: 'Kecepatan' }, 'Gerak');
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ kunci: 'Gerak · Kecepatan', kolom: 'Kecepatan', sebelum: '1', sesudah: '2', jenis: 'ubah' });
  });

  it('baris baru dan baris hilang dilaporkan sekali, bukan sebaris per kolom', () => {
    const sebelum = { 'hal:satu': { label: 'Satu', text: 'isi', visible: true } };
    const sesudah = { 'hal:satu': { label: 'Satu', text: 'isi', visible: false }, 'hal:dua': { label: 'Dua', text: 'baru', visible: true } };
    const peta = { label: 'Nama di konsol', text: 'Isi', visible: 'Tampil' };
    const baris = bedaKumpulan(sebelum, sesudah, peta);
    const tambah = baris.find(b => b.jenis === 'tambah');
    const ubah = baris.find(b => b.jenis === 'ubah');
    expect(baris).toHaveLength(2);
    expect(tambah?.kunci).toBe('Dua');
    expect(tambah?.sebelum).toBe('—');
    expect(tambah?.sesudah).toContain('baru');
    expect(ubah?.kolom).toBe('Tampil');
    expect(ubah?.sesudah).toBe('mati');
  });

  it('baris yang dihapus memakai namanya sendiri, bukan kunci kosong', () => {
    const baris = bedaKumpulan({ 'hal:lama': { label: 'Halaman lama', text: 'x' } }, {}, { text: 'Isi' });
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ kunci: 'Halaman lama', kolom: 'Dihapus', jenis: 'hapus', sesudah: '—' });
  });

  it('urutan yang bertukar terlihat meski isinya identik', () => {
    expect(bedaUrutan(['a:1', 'a:2'], ['a:1', 'a:2'])).toBeNull();
    expect(bedaUrutan(['a:1', 'a:2'], ['a:1', 'a:2', 'a:3'])).toBeNull();
    const beda = bedaUrutan(['hal:satu', 'hal:dua'], ['hal:dua', 'hal:satu'], 'Urutan menu');
    expect(beda?.jenis).toBe('urutan');
    expect(beda?.sebelum).toBe('satu › dua');
    expect(beda?.sesudah).toBe('dua › satu');
  });

  it('draf yang sama persis tidak menghasilkan grup apa pun', () => {
    const awal = kontenBawaan();
    expect(bedaKonten(awal, JSON.parse(JSON.stringify(awal)))).toEqual([]);
    expect(jumlahBeda([])).toBe(0);
  });

  it('setiap tuas gerak punya label Indonesia, bukan nama kolom database', () => {
    const awal = kontenBawaan();
    for (const [kunci, nilai] of Object.entries(DEFAULT_MOTION)) {
      const ubah =
        typeof nilai === 'boolean' ? !nilai : typeof nilai === 'number' ? nilai + 1 : `${String(nilai)}x`;
      const draf = { ...awal, motion: { ...awal.motion, [kunci]: ubah } } as unknown as SiteContent;
      const grup = bedaKonten(awal, draf);
      const baris = grup.find(g => g.id === 'gerak')?.baris.find(b => !b.kunci.includes('·'));
      expect(baris, `kolom ${kunci} tidak dilaporkan`).toBeTruthy();
      expect(baris!.kolom).not.toBe(kunci);
      expect(baris!.jenis).toBe('ubah');
    }
  });

  it('mengelompokkan suntingan menurut panel konsol', () => {
    const awal = kontenBawaan();
    const draf = JSON.parse(JSON.stringify(awal)) as SiteContent;
    draf.motion.speed = draf.motion.speed + 1;
    draf.texts[Object.keys(draf.texts)[0]].text = 'judul baru';
    draf.menus[Object.keys(draf.menus)[0]].label = 'bilah diganti';
    const kunciMenu = Object.keys(draf.menus);
    draf.menus = Object.fromEntries(
      [kunciMenu[1], kunciMenu[0], ...kunciMenu.slice(2)].map(k => [k, draf.menus[k]]),
    );
    draf.info.pageTitle = 'Judul tab baru';
    const grup = bedaKonten(awal, draf);
    expect(grup.map(g => g.id)).toEqual(['gerak', 'teks', 'menu', 'metadata']);
    expect(grup[0].label).toBe('Gerak kincin');
    expect(jumlahBeda(grup)).toBeGreaterThanOrEqual(4);
    /* Baris urutan menyusul di grup menu, bukan menghilang karena isinya sama. */
    expect(grup[2].baris.some(b => b.jenis === 'urutan')).toBe(true);
  });

  it('grup yang tidak berubah disingkirkan supaya tinjauan tetap pendek', () => {
    const awal = kontenBawaan();
    const draf = JSON.parse(JSON.stringify(awal)) as SiteContent;
    draf.blocks[Object.keys(draf.blocks)[0] as keyof SiteContent['blocks']].scale += 0.1;
    const grup = bedaKonten(awal, draf);
    expect(grup.map(g => g.id)).toEqual(['letak']);
    expect(grup[0].baris[0].kolom).toBe('Skala');
  });
});

describe('perangkat dipasang pada layar yang benar', () => {
  const galeri = baca('src/components/Gallery.tsx');
  const panel = baca('src/components/SidePanel.tsx');
  const tinjau = baca('src/admin/tinjau.tsx');
  const konsol = baca('src/admin/App.tsx');
  const toko = baca('src/admin/store.tsx');

  it('layar penuh dan panel samping menjebak fokus dan mengembalikannya', () => {
    expect(galeri).toContain('pakaiJebakanFokus(selected !== null, layar)');
    expect(panel).toContain('pakaiJebakanFokus(open, rel)');
    expect(tinjau).toContain('pakaiJebakanFokus(true, wadah)');
    /* Fokus awal lewat atribut, bukan `autoFocus` React: yang kedua tidak mengembalikan
       fokus ke pemicunya ketika dialog ditutup. */
    expect(galeri).toContain('data-fokus-awal');
    expect(galeri).not.toContain('autoFocus');
    expect(tinjau).toContain('data-fokus-awal');
  });

  it('dialog memberi tahu peramban bahwa layar di belakangnya tidak interaktif', () => {
    expect(galeri).toMatch(/role="dialog"/);
    expect(panel).toContain('aria-modal="true"');
    expect(tinjau).toContain('role="alertdialog"');
    expect(tinjau).toContain('aria-modal="true"');
    expect(tinjau).toContain('aria-labelledby="ad-tinjau-judul"');
  });

  it('status berbagi dan status simpan diumumkan ke pembaca layar', () => {
    expect(galeri).toContain('<span className="viewer-sirat" role="status">{statusBagi}</span>');
    expect(konsol).toContain('className="ad-simpan-suara" role="status" aria-live="polite"');
    expect(galeri).toContain('<p className="notice" role="alert">');
  });

  it('tombol Simpan membuka tinjauan lebih dulu, bukan langsung menulis', () => {
    expect(konsol).toContain('onClick={() => setTinjau(true)}');
    expect(konsol).toContain('<TinjauSimpan');
    expect(konsol).toContain('awalan={awalan}');
    expect(toko).toContain('awalan');
    /* Esc menutup tinjauan sebelum panel lain kebagian, dan efeknya harus dipasang
       sebelum gerbang masuk agar urutan kait tidak berubah. */
    expect(konsol.indexOf("if (e.key === 'Escape') setTinjau(false)")).toBeLessThan(
      konsol.indexOf("if (gerbang !== 'siap') return <Pintu />"),
    );
  });

  it('tinjauan mematikan tombol Simpan bila tidak ada yang berubah', () => {
    expect(tinjau).toContain('disabled={sedang || !total}');
    expect(tinjau).toContain('Tidak ada yang berubah');
  });

  it('perpindahan panel konsol lewat View Transition', () => {
    expect(konsol).toContain('lembut(() => {');
    const transisi = baca('src/lib/transisi.ts');
    expect(transisi).toContain('startViewTransition');
    expect(transisi).toContain('prefers-reduced-motion: reduce');
    const kulit = baca('src/admin/shell.css');
    expect(kulit).toContain('@supports (view-transition-name: none)');
    expect(kulit).toContain('view-transition-name: ad-utama');
  });
});

describe('gambar membawa ukuran aslinya', () => {
  it('konstanta ukuran sesuai berkas yang benar-benar ada di public/karya', () => {
    const folder = join(AKAR, 'public', 'karya');
    const png = readdirSync(folder).filter(n => n.toLowerCase().endsWith('.png'));
    expect(png.length).toBeGreaterThan(0);
    for (const nama of png) {
      const kepala = readFileSync(join(folder, nama)).subarray(16, 24);
      /* IHDR PNG: lebar lalu tinggi, keduanya bilangan utuh big-endian. */
      expect(`${kepala.readUInt32BE(0)}x${kepala.readUInt32BE(4)}`, nama).toBe('800x500');
    }
  });

  it('setiap gambar kartu ditulis dengan lebar, tinggi, dan decoding', () => {
    const galeri = baca('src/components/Gallery.tsx');
    /* `\s` sesudah `img` bukan hiasan: komentar di atas komponen Karya menyebut `<img>`
       apa adanya, dan tag sungguhan selalu membawa atribut. */
    const img = galeri.match(/<img\s[^>]*>/g) ?? [];
    expect(img.length).toBeGreaterThan(0);
    for (const tag of img) {
      expect(tag, tag).toContain('width={');
      expect(tag, tag).toContain('height={');
      expect(tag, tag).toContain('decoding="async"');
    }
    /* Gambar kartu tidak lagi ditulis sebagai <img> polos, melainkan lewat Karya(). */
    expect((galeri.match(/<Karya\b/g) ?? []).length).toBe(3);
    expect(galeri).toContain('type="image/webp"');
    expect(galeri).toContain("loading={buram ? 'lazy' : undefined}");
    expect(baca('portofolio.html')).toContain('decoding="async"');
  });
});

describe('muat huruf dan hemat render', () => {
  const html = baca('index.html');
  const portofolio = baca('src/portofolio.css');

  it('huruf bawaan memblokir, huruf pilihan tidak menahan gambar pertama', () => {
    /* Diambil per tag: `[^>]*` tidak bisa melompati `>`, jadi satu tangkasan = satu
       <link>. Kembaran <noscript> dibuang karena ia justru sengaja memblokir — tanpa
       JavaScript tidak ada `onload` yang memindahkan medianya. */
    /* Dicari pada awal baris: kata `<noscript>` juga muncul di dalam komentar
       penjelasan di atasnya, dan komentar itu datang lebih dulu. */
    const awalNos = html.search(/^[ \t]*<noscript>/m);
    const taut = [...html.matchAll(/<link\b[^>]*css2[^>]*>/g)].map(m => ({ teks: m[0], indeks: m.index }));
    expect(taut).toHaveLength(3);
    const hidup = taut.filter(t => t.indeks < awalNos).map(t => t.teks);
    const blokir = hidup.filter(t => !t.includes('media="print"'));
    const async = hidup.filter(t => t.includes('media="print"'));
    expect(blokir).toHaveLength(1);
    expect(blokir[0]).toContain('Manrope');
    expect(blokir[0]).not.toContain('Orbitron');
    expect(async).toHaveLength(1);
    expect(async[0]).toContain("onload=\"this.media='all'\"");
    expect(async[0]).toContain('Orbitron');
    /* Tanpa JavaScript daftar keduanya tetap terpasang. */
    expect(html).toMatch(/<noscript>[\s\S]*fonts\.googleapis\.com[\s\S]*<\/noscript>/);
  });

  it('blok yang belum terlihat tidak dilayout, dan #karya tidak ikut dipangkas', () => {
    const aturan = portofolio.match(/[^{}]+\{[^}]*content-visibility:\s*auto[^}]*\}/g) ?? [];
    expect(aturan.length).toBeGreaterThan(0);
    /* `content-visibility` membawa `contain`; dipasang pada leluhur sticky akan
       mengubah ruang jalan pita judul yang baru dikunci di bawah bilah. */
    for (const blok of aturan) {
      expect(blok.slice(0, blok.indexOf('{'))).not.toContain('#karya');
    }
    expect(portofolio).toContain('contain-intrinsic-size: auto 360px');
  });

  it('kemunculan saat digulir hanya ada bila peramban mendukungnya dan gerakan diperbolehkan', () => {
    expect(portofolio).toContain('@supports (animation-timeline: view())');
    expect(portofolio).toContain('@media (prefers-reduced-motion: no-preference)');
    /* `backwards`, bukan `both`: sesudah kartu melewati rentangnya gaya biasa berlaku
       lagi, sehingga `.lp-item:hover { transform: translateY(-3px) }` tidak dimatikan. */
    expect(portofolio).toMatch(/animation:\s*lp-terbit\s+linear\s+backwards/);
    expect(portofolio).not.toMatch(/animation:\s*lp-terbit[^;]*both/);
  });
});

describe('berkas untuk mesin pencari', () => {
  const sitemap = baca('public/sitemap.xml');
  const robots = baca('public/robots.txt');

  it('hanya alamat yang benar-benar menjawab 200 yang didaftarkan', () => {
    const lok = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    expect(lok.length).toBeGreaterThan(0);
    /* Hash dibuang mesin pencari: mendaftarkannya hanya memunculkan peringatan
       "halaman ganda" di konsol pencarian. */
    for (const alamat of lok) {
      expect(alamat).not.toContain('#');
      expect(alamat.startsWith('https://')).toBe(true);
    }
    expect(lok.some(a => a.endsWith('/'))).toBe(true);
    expect(lok.some(a => a.endsWith('/portofolio.html'))).toBe(true);
  });

  it('konsol ditutup dari indeks dan peta alamatnya ditunjuk', () => {
    expect(robots).toContain('Disallow: /ceopusat');
    expect(robots).toContain('Allow: /');
    /* Kedua baris Sitemap wajib ada dan berurutan: `.xml` utama, `.txt` cadangan.
       Menguji satu baris pertama saja membuat yang kedua boleh hilang tanpa ketahuan. */
    const ditunjuk = [...robots.matchAll(/^Sitemap: (\S+)$/gm)].map(m => m[1]);
    expect(ditunjuk).toEqual([
      'https://g-perspective-spin-c6vh82w25x7.qoder.website/sitemap.xml',
      'https://g-perspective-spin-c6vh82w25x7.qoder.website/peta-alamat.txt',
    ]);
  });

  it('tanggal perubahan berasal dari berkas, bukan dari jam saat skrip jalan', () => {
    const skrip = baca('tools/seo.cjs');
    /* `new Date()` tanpa berkas sumber menghasilkan tanggal yang lebih baru dari isi
       halaman; Google membaca itu sebagai kebohongan dan berhenti memakai <lastmod>. */
    expect(skrip).not.toMatch(/const hari = new Date\(\)/);
    expect(skrip).toContain('statSync');
    /* <changefreq> dan <priority> diabaikan Google dan hanya memenuhi berkas. */
    expect(sitemap).not.toContain('<changefreq>');
    expect(sitemap).not.toContain('<priority>');
    for (const [, tanggal] of sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
      expect(tanggal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      /* Boleh hari ini, tidak boleh besok: tanggal di masa depan membuat seluruh
         peta alamat dianggap tidak jujur dan diabaikan. */
      expect(tanggal <= new Date().toISOString().slice(0, 10), tanggal).toBe(true);
    }
  });

  it('peta alamat teks ikut ditunjuk supaya jenis berkas dikenali konsol', () => {
    const teks = baca('public/peta-alamat.txt');
    /* Inang Sites menyimpan .xml sebagai application/octet-stream; .txt dipetakan ke
       text/plain sehingga satu berkas cadangan selalu bisa dibaca mesin pencari. */
    expect(robots).toContain('Sitemap: https://g-perspective-spin-c6vh82w25x7.qoder.website/peta-alamat.txt');
    const lok = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    const baris = teks.split(String.fromCharCode(10)).filter(Boolean);
    expect(baris).toEqual(lok);
    for (const alamat of baris) expect(alamat.startsWith('https://')).toBe(true);
  });

  it('jalur tambahan tanpa berkas sumber dibuang, bukan dikirim sebagai 404', () => {
    /* Dijalankan pada salinan di folder sementara: tools/seo.cjs menulis relatif
       terhadap foldernya sendiri, jadi uji ini tidak bisa merusak public/ yang asli. */
    const sementara = mkdtempSync(join(tmpdir(), 'seo-uji-'));
    try {
      mkdirSync(join(sementara, 'tools'), { recursive: true });
      mkdirSync(join(sementara, 'public'), { recursive: true });
      copyFileSync(join(AKAR, 'tools', 'seo.cjs'), join(sementara, 'tools', 'seo.cjs'));
      writeFileSync(join(sementara, 'public', 'ada.html'), '<!doctype html>', 'utf8');
      const jalan = spawnSync(process.execPath, [
        join(sementara, 'tools', 'seo.cjs'),
        'https://contoh.test',
        '--tambah=/ada.html,/typo.html',
      ], { encoding: 'utf8' });
      expect(jalan.status, jalan.stderr).toBe(0);
      const peta = readFileSync(join(sementara, 'public', 'sitemap.xml'), 'utf8');
      expect(peta).toContain('<loc>https://contoh.test/ada.html</loc>');
      expect(peta).not.toContain('typo.html');
      /* Dibuang diam-diam sama buruknya dengan dikirim: penerbit tidak tahu jalur
         yang baru saja ia tulis tidak masuk peta alamat. */
      expect(jalan.stderr).toContain('typo.html');
      const baris = readFileSync(join(sementara, 'public', 'peta-alamat.txt'), 'utf8')
        .split(String.fromCharCode(10)).filter(Boolean);
      expect(baris).toEqual([...peta.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
    } finally {
      rmSync(sementara, { recursive: true, force: true });
    }
  });

  it('tanpa alamat kanonis halaman dianggap duplikat oleh mesin pencari', () => {
    for (const halaman of ['index.html', 'portofolio.html']) {
      const isi = baca(halaman);
      const href = isi.match(/<link rel="canonical" href="([^"]+)" \/>/)?.[1];
      expect(href, halaman).toBe(
        halaman === 'index.html'
          ? 'https://g-perspective-spin-c6vh82w25x7.qoder.website/'
          : 'https://g-perspective-spin-c6vh82w25x7.qoder.website/portofolio.html',
      );
    }
  });

  it('skrip pemuat dinaikkan versinya supaya pengunjung lama mengambil berkas baru', () => {
    const sw = baca('public/sw.js');
    expect(sw).toContain("const NAMA_CACHE = 'gspin-v23'");
    /* Daftar yang diunduh di muka harus benar-benar ada: satu path salah membuat
       `cache.addAll` gagal dan pemasangan luring tidak menyimpan apa-apa. */
    const daftar = [...sw.matchAll(/'(\/(?:karya|icons)\/[^']+|\/[a-z0-9.-]+\.(?:png|html|webmanifest))'/g)].map(m => m[1]);
    expect(daftar.length).toBeGreaterThan(18);
    for (const alamat of daftar) {
      /* `index.html` dan `portofolio.html` ikut bundel karena dibangun dari akar proyek,
         bukan dari `public/`; sisanya memang berkas statis yang tersimpan di sana. */
      expect(existsSync(join(AKAR, 'public', alamat)) || existsSync(join(AKAR, alamat)), alamat).toBe(true);
    }
    /* WebP, bukan PNG: `<picture>` meminta WebP lebih dulu, jadi itulah yang harus luring. */
    expect(sw).toContain("'/karya/galeri-3d.webp'");
    expect(sw).not.toContain("'/karya/galeri-3d.png'");
  });
});
