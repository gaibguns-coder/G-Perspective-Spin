import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { PORTO_GRUP, PORTO_KUNCI, portoBersih } from '@/lib/porto';
import { tautanAman } from '@/lib/tautan';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const BACA = (rel: string) => readFileSync(join(AKAR, rel), 'utf8');

const MIGRASI_PORTO = BACA('supabase/migrations/0023_portofolio_laman.sql');
const PORTO = BACA('src/lib/porto.ts');
const HALAMAN = BACA('src/portofolio.ts');
const ENTRI_HTML = BACA('portofolio.html');
const GALERI_TS = BACA('src/lib/gallery.ts');
const SETELAN = BACA('src/lib/settings.ts');
const TAMPIL = BACA('src/components/Gallery.tsx');
const GERAK = BACA('src/admin/panels/gerak.tsx');
const PANEL = BACA('src/admin/panels/portofolio.tsx');
const PANEL_CSS = BACA('src/admin/panels/portofolio.css');
const DAFTAR = BACA('src/admin/registry.tsx');
const BAHASA = BACA('src/lib/bahasa.ts');

/** Ambil potongan berkas dari satu penanda sampai penanda berikutnya. */
const potong = (src: string, dari: string, sampai: string) => {
  const a = src.indexOf(dari);
  const b = src.indexOf(sampai, a + dari.length);
  expect(a, `penanda tidak ditemukan: ${dari}`).toBeGreaterThanOrEqual(0);
  return b < 0 ? src.slice(a) : src.slice(a, b);
};

describe('titik kedip bilah dan kaki berada dalam satu grup', () => {
  it('satu grup "Titik kedip" memuat kedua tuas berdampingan', () => {
    const grup = potong(GERAK, 'judul="Titik kedip"', '<Grup');
    expect(grup).toMatch(/<Sakelar checked=\{m\.headerDot\} onChange=\{headerDot => gerakBaru\(\{ headerDot \}\)/);
    expect(grup).toMatch(/<Sakelar checked=\{m\.footerDot\} onChange=\{footerDot => gerakBaru\(\{ footerDot \}\)/);
    /* Urutan: bilah atas dulu, baru garis kaki — sama seperti letaknya di layar. */
    expect(grup.indexOf('m.headerDot')).toBeLessThan(grup.indexOf('m.footerDot'));
  });

  it('tidak ada lagi grup terpisah untuk garis kaki', () => {
    expect(GERAK).not.toMatch(/judul="Garis kaki"/);
    expect([...GERAK.matchAll(/judul="Titik kedip"/g)].length).toBe(1);
  });
});

describe('tombol portofolio di bilah atas punya tuas sendiri', () => {
  it('kunci menu baru terdaftar dan bawaannya menyala', () => {
    const union = potong(SETELAN, 'export type MenuKey =', 'export type BlockKey');
    expect(union).toMatch(/'portfolio'/);
    /* Bawaan menyala: tombol ini sudah ada sejak halaman dibuat, tuasnya hanya memberi pilihan. */
    expect(SETELAN).toMatch(/portfolio: menu\('Tombol portofolio', [^\n]+\)/);
  });

  it('tautan dirender hanya bila tuas menyala dan tulisannya tetap dari kamus teks', () => {
    /* Dua potongan, bukan satu pola panjang: badan onClick berisi "=>", jadi pengulangan
       yang menghindari ">" berhenti di tengah tag alih-alih di penutupnya. */
    expect(TAMPIL).toMatch(/\{tampil\('portfolio'\) && \(\s*<a className="header-portfolio" href="\/portofolio\.html" rel="noopener"/);
    expect(TAMPIL).toMatch(/className="header-portfolio"[\s\S]{0,140}>\s*\{t\('portfolio'\)\}\s*\n\s*<\/a>/);
    expect([...TAMPIL.matchAll(/className="header-portfolio"/g)].length).toBe(1);
    expect(BAHASA).toMatch(/portfolio: \['Portofolio', 'Portfolio'\]/);
  });
});

describe('isi halaman portofolio dapat disunting dari konsol', () => {
  it('migrasi 0023 membuat satu baris jsonb tanpa menghancurkan apa pun', () => {
    expect(MIGRASI_PORTO).toMatch(/create table if not exists public\.portofolio/);
    expect(MIGRASI_PORTO).toMatch(/data\s+jsonb not null default '\{\}'::jsonb/);
    expect(MIGRASI_PORTO).toMatch(/constraint portofolio_cuma_satu check \(id = 1\)/);
    expect(MIGRASI_PORTO).toMatch(/constraint portofolio_data_objek check \(jsonb_typeof\(data\) = 'object'\)/);
    expect(MIGRASI_PORTO).toMatch(/on conflict \(id\) do nothing/);
    /* Baris kosong = teks HTML dipakai, jadi halaman tidak pernah kehilangan isi. */
    expect(MIGRASI_PORTO).toMatch(/default '\{\}'::jsonb/);
  });

  it('barisnya terbaca publik dan hanya peran admin yang boleh menulis', () => {
    expect(MIGRASI_PORTO).toMatch(/enable row level security/);
    expect(MIGRASI_PORTO).toMatch(/create policy portofolio_read on public\.portofolio\s+for select to anon, authenticated using \(true\)/);
    expect(MIGRASI_PORTO).toMatch(/create policy portofolio_admin_write on public\.portofolio\s+for all to authenticated\s+using \(public\.has_role\(auth\.uid\(\), 'admin'\)\)/);
    expect(MIGRASI_PORTO).not.toMatch(/\btruncate\b|\bdelete from\b|drop table|drop column/i);
  });

  it('satu daftar medan dipakai konsol dan halaman, tidak ada daftar kedua', () => {
    expect(PORTO).toMatch(/export const PORTO_GRUP/);
    expect(PANEL).toMatch(/PORTO_GRUP/);
    expect(PANEL).not.toMatch(/MEDAN_PORTO|const GRUP =/);
    expect(HALAMAN).toMatch(/terapkanPorto\(document, data\)/);
    /* Sasaran CSS ditulis sekali saja, di porto.ts. */
    expect(BACA('src/admin/panels/portofolio.tsx')).not.toMatch(/sasaran:/);
  });

  it('medan unik dan setiap kunci mengikuti pola bagian.nama', () => {
    expect(PORTO_KUNCI.length).toBe(new Set(PORTO_KUNCI).size);
    expect(PORTO_KUNCI.every(k => /^[a-z0-9]+(\.[a-z0-9]+)?$/i.test(k))).toBe(true);
    expect(PORTO_GRUP.length).toBeGreaterThanOrEqual(6);
  });

  it('jumlah kartu karya tetap enam di daftar medan dan di HTML', () => {
    const judul = PORTO_KUNCI.filter(k => /^karya\d+\.judul$/.test(k));
    expect(judul.length).toBe(6);
    expect([...ENTRI_HTML.matchAll(/class="lp-item"/g)].length).toBe(6);
    /* Angka "enam" hidup di banyak tempat, jadi tidak ada medan yang menambah/menghapus kartu. */
    expect(PORTO).toMatch(/Kartu tidak bisa ditambah atau dihapus/);
  });

  it('portoBersih membuang kunci asing, memangkas panjang, dan menolak alamat berbahaya', () => {
    expect(portoBersih({ 'hero.judul': '  Judul baru  ', 'kunci.tidak-dikenal': 'buang' })).toEqual({ 'hero.judul': 'Judul baru' });
    expect(portoBersih(null)).toEqual({});
    expect(portoBersih([{ 'hero.judul': 'x' }])).toEqual({});
    expect(portoBersih({ 'hero.judul': 42 })).toEqual({});
    expect(portoBersih({ 'hero.judul': 'A'.repeat(400) })['hero.judul']).toHaveLength(160);
    expect(portoBersih({ 'karya1.href1': 'javascript:alert(1)' })).toEqual({});
    expect(portoBersih({ 'nav1.href': 'data:text/html,x' })).toEqual({});
    expect(portoBersih({ 'karya1.href1': 'https://contoh.id/toko' })['karya1.href1']).toBe('https://contoh.id/toko');
    /* Alamat akar adalah isi asli dua tombol halaman ini; bila ia gugur, kolomnya tampil kosong
       padahal tombolnya ada — persis keluhan "tidak ada datanya di admin". */
    expect(portoBersih({ 'cta.href': '/', 'karya1.href1': '/' })).toEqual({ 'cta.href': '/', 'karya1.href1': '/' });
    expect(portoBersih({ 'nav1.href': '/karya/' })['nav1.href']).toBe('/karya/');
  });

  it('garis kaki punya medan tautan tanpa menyentuh tahun yang ditulis skrip', () => {
    const grup = PORTO_GRUP.find(g => g.judul === 'Garis kaki');
    expect(grup?.medan.map(m => m.kunci)).toEqual(['kaki.tautan1', 'kaki.href1', 'kaki.tautan2', 'kaki.href2']);
    expect(grup?.medan.every(m => m.sasaran.startsWith('.lp-bawah a'))).toBe(true);
    /* <span id="tahun"> diisi src/portofolio.ts dengan tahun berjalan. Medan teks pada induknya
       akan menulis ulang span itu lewat textContent, jadi garis kaki sengaja hanya dua tautan. */
    const semua = PORTO_GRUP.flatMap(g => g.medan);
    expect(semua.every(m => !m.sasaran.includes('#tahun') && !m.sasaran.includes('.lp-bawah span'))).toBe(true);
    expect(ENTRI_HTML).toMatch(/<span id="tahun">/);
    expect(BACA('src/portofolio.ts')).toMatch(/getElementById\('tahun'\)/);
  });

  it('medan uraian memakai textarea dan alamat memakai input URL', () => {
    expect(PANEL).toMatch(/jenis=\{medan\.sifat === 'href' \? 'alamat' : medan\.uraian \? 'uraian' : 'teks'\}/);
    expect(PANEL).toMatch(/placeholder=\{awal\[medan\.kunci\] \|\| 'kosong = pakai teks HTML'\}/);
  });

  it('portoAwal membaca lewat daftar medan yang sama, jadi tidak ada kunci yang cuma bisa ditulis', () => {
    expect(PORTO).toMatch(/export function portoAwal\(doc: Document\): PortoData/);
    /* Satu aturan untuk membaca, satu untuk menulis: keduanya menyapu PORTO_GRUP dan sasaran yang sama. */
    expect([...PORTO.matchAll(/doc\.querySelector\(medan\.sasaran\)/g)].length).toBe(2);
    expect([...PORTO.matchAll(/for \(const grup of PORTO_GRUP\)/g)].length).toBeGreaterThanOrEqual(3);
    /* Sifat 'ekor' dan 'href' punya jalan baca sendiri, bukan sekadar textContent. */
    const baca = potong(PORTO, 'function bacaMedan(', 'const rapikan');
    expect(baca).toMatch(/el\.getAttribute\('href'\)/);
    /* Membaca pakai penyadapan yang sama dengan menulis: tidak bisa simpang. */
    expect(baca).toMatch(/simpulTeks\(el\)\.pop\(\)/);
    const sadap = potong(PORTO, 'function simpulTeks(', 'function tulisEkor(');
    expect(sadap).toMatch(/anak\.nodeType === 3 && \(anak\.textContent \?\? ''\)\.trim\(\)/);
  });

  it('kolom konsol terisi teks halaman, bukan kotak kosong', () => {
    expect(PANEL).toMatch(/value=\{isiMedan\}/);
    expect(PANEL).toMatch(/const isiMedan = isi\[medan\.kunci\] \?\? awal\[medan\.kunci\] \?\? ''/);
    /* Sumber teks bawaan adalah berkas halaman yang sama, bukan salinan yang ditulis di kode. */
    expect(PANEL).toMatch(/fetch\('\/portofolio\.html'\)/);
    expect(PANEL).toMatch(/portoAwal\(new DOMParser\(\)\.parseFromString\(teks, 'text\/html'\)\)/);
    expect(PANEL).toMatch(/setAwal\(portoAwal\(/);
    /* Teks halaman tidak boleh disalin ke panel: tidak ada satu pun kalimat halaman di berkas ini. */
    expect(PANEL).not.toMatch(/Website yang jalan|Kapas Lintang|Balekota/);
  });

  it('hanya selisih dari teks HTML yang masuk basis data', () => {
    expect(PANEL).toMatch(/if \(bersih && bersih !== \(awal\[kunci\] \?\? ''\)\) nanti\[kunci\] = bersih;/);
    expect(PANEL).toMatch(/else delete nanti\[kunci\];/);
    /* Penandanya terlihat: medan yang ditimpa dapat dikembalikan sekali klik. */
    expect(PANEL).toContain("className={`ad-porto-medan${ditimpa ? ' is-beda' : ''}`}");
    expect(PANEL).toContain(`onClick={() => setBuka(semuaBuka ? [] : SEMUA_GRUP)}`);
    expect(PANEL).toMatch(/className="ad-porto-silang" onClick=\{\(\) => ganti\(medan\.kunci, ''\)\}/);
    expect(PANEL_CSS).toMatch(/\.ad-porto-medan\.is-beda > \.ad-baris \{/);
    expect(PANEL_CSS).toMatch(/\.ad-porto-silang \{/);
    expect(PANEL_CSS).toMatch(/\.ad-porto-medan\.is-beda \.ad-label \{\s*padding-right: \d+px;/);
  });

  it('panel berdiri sendiri: menulis langsung, bukan ikut draf galeri', () => {
    const entri = potong(DAFTAR, "id: 'portofolio'", "id: 'tautan'");
    expect(entri).toMatch(/grup: 'Konten'/);
    expect(entri).toMatch(/jenis: 'langsung'/);
    expect(entri).toMatch(/render: \(\) => <PanelPortofolio \/>/);
    expect(PANEL).toMatch(/await simpanPortofolio\(bersih\)/);
    expect(PANEL).toMatch(/disabled=\{!kotor \|\| sedang === 'menulis'\}/);
  });
});

describe('pagar alamat hanya ada satu', () => {
  it('tautanAman tinggal di modul tanpa dependensi sehingga halaman karya ringan', () => {
    const MODUL = BACA('src/lib/tautan.ts');
    expect(MODUL).toMatch(/export function tautanAman\(nilai: unknown\): string/);
    /* Modul ini tidak boleh mengimpor apa pun: supabase-js ikut masuk ke chunk
       portofolio bila pagar alamat itu ditanya dari settings.ts. */
    expect(MODUL).not.toMatch(/^import /m);
    expect(SETELAN).toMatch(/import \{ tautanAman \} from '\.\/tautan'/);
    expect(SETELAN).not.toMatch(/export function tautanAman|function tautanAman\(/);
  });

  it('hanya ada satu definisi tautanAman di seluruh src', () => {
    const berkas = [
      'src/lib/tautan.ts',
      'src/lib/settings.ts',
      'src/lib/gallery.ts',
      'src/lib/porto.ts',
      'src/portofolio.ts',
      'src/admin/store.tsx',
      'src/admin/panels/tautan.tsx',
    ];
    const jumlah = berkas.filter(b => BACA(b).match(/function tautanAman\(/)).length;
    expect(jumlah).toBe(1);
  });

  it('aturan pagar tetap menolak skrip, protokol, dan alamat asing', () => {
    expect(tautanAman('javascript:alert(1)')).toBe('');
    expect(tautanAman('data:text/html,x')).toBe('');
    expect(tautanAman('http://contoh.id')).toBe('');
    expect(tautanAman('//contoh.id/x')).toBe('');
    expect(tautanAman('/toko saya')).toBe('');
    expect(tautanAman('<img onerror=1>')).toBe('');
    expect(tautanAman('A'.repeat(501))).toBe('');
    expect(tautanAman('/toko')).toBe('/toko');
    /* Akar berdiri sendiri: tombol "kembali ke galeri" memakai ini, jadi ia tidak boleh gugur. */
    expect(tautanAman('/')).toBe('/');
    expect(tautanAman('//')).toBe('');
    /* Ujung miring dipertahankan apa adanya: /ceopusat/ justru hanya hidup dengan slash itu. */
    expect(tautanAman('/ceopusat/')).toBe('/ceopusat/');
    expect(tautanAman('#karya')).toBe('#karya');
    expect(tautanAman('https://contoh.id/toko')).toBe('https://contoh.id/toko');
  });
});

describe('halaman portofolio tetap HTML statis dan tidak menarik supabase', () => {
  it('isi bawaan masih tertulis di berkas HTML, bukan hasil render skrip', () => {
    expect(ENTRI_HTML).toMatch(/<section id="karya" class="lp-karya">/);
    expect(ENTRI_HTML).toMatch(/<script type="application\/ld\+json">/);
    expect(ENTRI_HTML).not.toMatch(/<div id="root">/);
  });

  it('skrip halaman hanya menambah suntingan, itu pun setelah DOM terbaca', () => {
    expect(HALAMAN).toMatch(/import \{ terapkanPorto, type PortoData \} from '@\/lib\/porto'/);
    expect(HALAMAN).toMatch(/rest\/v1\/portofolio\?id=eq\.1&select=data/);
    /* Boleh mengimpor gallery secara dinamis (khusus pemilik), tidak pernah di puncak berkas. */
    expect(HALAMAN).not.toMatch(/^import .*'@\/lib\/gallery'/m);
    expect(potong(HALAMAN, 'rest/v1/portofolio', '}));')).toMatch(/jawab\.ok \? jawab\.json\(\) : null/);
  });

  it('baca dan tulis lewat satu baris, dan tabel yang belum ada bukan galat', () => {
    expect(GALERI_TS).toMatch(/from\('portofolio'\)\.select\('data'\)\.eq\('id', 1\)\.maybeSingle\(\)/);
    expect(GALERI_TS).toMatch(/if \(error \|\| !data\) return \{\}/);
    expect(GALERI_TS).toMatch(/\.upsert\(\{ id: 1, data: portoBersih\(data\), updated_at: new Date\(\)\.toISOString\(\) \}, \{ onConflict: 'id' \}\)/);
  });

  it('gaya panel ikut skala konsol dan tidak menyetel button secara umum', () => {
    expect(PANEL_CSS).toMatch(/\.ad-porto-klik \{/);
    expect(PANEL_CSS).toMatch(/\.ad-porto-kisi \{/);
    expect(PANEL_CSS).not.toMatch(/\.ad-porto[^\s{]* button/);
    expect(PANEL_CSS).toMatch(/var\(--border\)|var\(--primary\)/);
  });

  it('panel halaman menautkan kedua halaman bawaan ke panel masing-masing', () => {
    const HAL = BACA('src/admin/panels/konten.tsx');
    const grup = potong(HAL, 'judul="Dua halaman yang sudah ada"', '{!halaman.length');
    expect(grup).toMatch(/href="#\/teks"/);
    expect(grup).toMatch(/href="#\/portofolio"/);
    /* Tautan panel diarahkan lewat hash, dan App sudah menyimak hashchange. */
    expect(BACA('src/admin/App.tsx')).toMatch(/addEventListener\('hashchange', onHash\)/);
    expect(BACA('src/admin/panels/konten.css')).toMatch(/\.ad-hal-bawaan a \{/);
  });

  it('JSON-LD ditulis ulang dari kunci yang sama supaya data terstruktur tidak menyimpang', () => {
    expect(PORTO).toMatch(/objek\['@type'\] === 'FAQPage'/);
    expect(PORTO).toMatch(/objek\['@type'\] === 'ItemList'/);
    expect(PORTO).toMatch(/const t = data\[`tanya\$\{i \+ 1\}\.tanya`\]/);
    expect(PORTO).toMatch(/const judul = data\[`karya\$\{i \+ 1\}\.judul`\]/);
    expect(PORTO).toMatch(/if \(ubah\) blok\.textContent = JSON\.stringify\(objek\)/);
  });

  it('medan berikon hanya mengganti simpul teks terakhir', () => {
    expect(PORTO).toMatch(/'ekor'/);
    expect(PORTO).toMatch(/el\.appendChild\(el\.ownerDocument\.createTextNode\(/);
    /* Tidak boleh ada spasi yang ditambahkan di sekitar label: memasang teks bawaan kembali
       ke halaman tidak boleh mengubah satu bait pun HTML, termasuk tombol berikon. */
    expect(PORTO).not.toMatch(/` \$\{nilai\} `/);
    /* Tombol konsultasi memang berisi ikon, jadi sifat 'ekor' wajib dipakai di sana. */
    const medan = PORTO_GRUP.flatMap(g => g.medan).find(m => m.kunci === 'hero.wa');
    expect(medan?.sifat).toBe('ekor');
    expect(medan?.sasaran).toBe('.lp-hero .lp-aksi .lp-utama');
  });
});
