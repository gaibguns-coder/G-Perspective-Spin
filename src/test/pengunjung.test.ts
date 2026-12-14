import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { rujukanDari, uraiUA, JEJAK_AKSI } from '@/lib/jejak';
import { JEJAK_GRUP, JEJAK_RENTANG, umur } from '@/lib/pengunjung';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const BACA = (rel: string) => readFileSync(join(AKAR, rel), 'utf8');

const MIGRASI = BACA('supabase/migrations/0025_jejak_pengunjung.sql');
const PENANGKAP = BACA('src/lib/jejak.ts');
const BACA_PANEL = BACA('src/lib/pengunjung.ts');
const PANEL = BACA('src/admin/panels/pengunjung.tsx');
const PANEL_CSS = BACA('src/admin/panels/pengunjung.css');
const HALAMAN = BACA('src/portofolio.ts');
const TAMPIL = BACA('src/components/Gallery.tsx');
const SISI = BACA('src/components/SidePanel.tsx');
const MUSIK = BACA('src/components/MusicPlayer.tsx');
const SETELAN = BACA('src/lib/settings.ts');
const DAFTAR = BACA('src/admin/registry.tsx');

/** Ambil potongan berkas dari satu penanda sampai penanda berikutnya. */
const potong = (src: string, dari: string, sampai: string) => {
  const a = src.indexOf(dari);
  const b = src.indexOf(sampai, a + dari.length);
  expect(a, `penanda tidak ditemukan: ${dari}`).toBeGreaterThanOrEqual(0);
  return b < 0 ? src.slice(a) : src.slice(a, b);
};

/** Kunci dimensi yang benar-benar dikeluarkan fungsi pembaca. */
const KUNCI_SQL = [...MIGRASI.matchAll(/select '([a-z_]+)'(?:::text)?(?: as jenis)?,/g)]
  .map(m => m[1])
  .filter(k => k !== 'jam' && k !== 'seri');

describe('penangkap kunjungan tetap sebuah daun', () => {
  it('jejak.ts tidak mengimpor apa pun', () => {
    expect(PENANGKAP).not.toMatch(/^\s*import\s/m);
    expect(PENANGKAP).not.toMatch(/\brequire\(/);
  });

  it('halaman portofolio memasang penangkap tanpa menarik supabase-js', () => {
    expect(HALAMAN).toMatch(/from '@\/lib\/jejak'/);
    expect(HALAMAN).not.toMatch(/@supabase\/supabase-js/);
    expect(HALAMAN).not.toMatch(/from '@\/lib\/gallery'/);
    expect(HALAMAN).not.toMatch(/from '@\/lib\/supabase'/);
  });

  it('pengumpul tidak pernah membaca atau mengirim alamat internet', () => {
    expect(PENANGKAP).not.toMatch(/\b_ip\b/);
    expect(PENANGKAP).not.toMatch(/x-forwarded-for/i);
    /* Tabelnya memang tidak punya kolom untuk itu, jadi tidak ada jalan menyimpan nanti. */
    expect(MIGRASI).not.toMatch(/\bip\s+(text|inet|uuid)/);
    expect(MIGRASI).not.toMatch(/\bx_forwarded/i);
  });

  it('tab yang ditutup mengirim detak terakhir, bukan menunggu satu menit lagi', () => {
    /* Tanpa ini aksi dan detik sejak detak terakhir hilang justru pada kunjungan singkat. */
    const blok = potong(PENANGKAP, "window.addEventListener('pagehide'", "window.addEventListener('hashchange'");
    expect(blok).toMatch(/simpan\(tutupJendela\(ambil\(\)\)\)/);
    expect(blok).toMatch(/kirim\(cfg, sidik, perangkat\)/);
    expect(PENANGKAP).toMatch(/keepalive: true/);
  });

  it('tab yang disembunyikan juga mengirim detak, karena bisa tak pernah ditutup rapi', () => {
    /* Ponsel membunuh tab latar tanpa `pagehide`; tanpa kiriman di sini detik dan
       klik terakhir ikut hilang, dan detak per menit memang tidak berjalan di latar. */
    const blok = potong(PENANGKAP, "document.addEventListener('visibilitychange'", '/* Detak berjalan per menit');
    expect(blok).toMatch(/simpan\(tutupJendela\(ambil\(\)\)\);\s*\n\s*kirim\(cfg, sidik, perangkat\);/);
  });

  it('tuas perekaman dibaca sebelum penangkap boleh hidup di galeri', () => {
    const blok = potong(TAMPIL, 'void loadContent()', '.catch(');
    expect(blok).toMatch(/if \(next\.info\.jejak\) mulaiJejak\(\{ url: SUPABASE_URL, kunci: SUPABASE_ANON_KEY, situs: 'galeri' \}\)/);
  });

  it('portofolio membaca tuasnya lewat permintaan sendiri, bukan dititip ke kontak', () => {
    const blok = potong(HALAMAN, 'site_info?id=eq.1&select=jejak', '.catch(() => undefined);\n\n  /**');
    expect(blok).toMatch(/select=jejak/);
    expect(blok).toMatch(/situs: 'karya'/);
    /* Kolom kontak tidak boleh ikut permintaan pengukur: kalau 0025 belum ditempel,
       tombol WhatsApp harus tetap dapat nomornya. */
    expect(HALAMAN).toMatch(/site_info\?id=eq\.1&select=whatsapp,email`/);
  });
});

describe('uraian peramban membaca urutan yang benar', () => {
  it('Edge di Android tidak dihitung sebagai Chrome', () => {
    const u = uraiUA('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 EdgA/120.0.2210.91');
    expect(u.peramban).toBe('Edge');
    expect(u.os).toBe('Android');
    expect(u.os_ver).toBe('13');
    /* Nama perangkat tanpa spasi masuk sebagai model; merek baru terisi lewat UA-CH. */
    expect(u.model).toBe('SM-A135F');
    expect(u.merek).toBe('');
  });

  it('merek dan model Android terbelah di spasi pertama', () => {
    const u = uraiUA('Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UP1A.231005.077) AppleWebKit/537.36 Chrome/121.0 Mobile Safari/537.36');
    expect(u.merek).toBe('Pixel');
    expect(u.model).toBe('8');
    expect(u.peramban).toBe('Chrome');
  });

  it('Chrome di iOS memakai CriOS dan tetap disebut Chrome', () => {
    const u = uraiUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1');
    expect(u.peramban).toBe('Chrome');
    expect(u.os).toBe('iOS');
    expect(u.merek).toBe('Apple');
  });

  it('Safari asli hanya dikenali dari Version/…Safari', () => {
    const u = uraiUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15');
    expect(u.peramban).toBe('Safari');
    expect(u.os).toBe('macOS');
    expect(u.os_ver).toBe('10_15_7');
  });

  it('Windows NT dipetakan ke nama dagang', () => {
    expect(uraiUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0 Safari/537.36').os_ver).toBe('10/11');
    expect(uraiUA('Mozilla/5.0 (Windows NT 6.1; WOW64) Chrome/109.0').os_ver).toBe('7');
  });

  it('user-agent kosong tidak melempar', () => {
    expect(uraiUA('').peramban).toBe('');
    expect(uraiUA(undefined as unknown as string).os).toBe('');
  });
});

describe('sifat peranti tidak menyimpan angka yang tidak berarti', () => {
  it('layar 0x0 dibiarkan kosong supaya tidak menjadi ember sendiri', () => {
    expect(PENANGKAP).toMatch(/layar: screen\.width && screen\.height \? `\$\{screen\.width\}x\$\{screen\.height\}` : ''/);
  });

  it('platformVersion UA-CH tidak menimpa nama dagang Windows dari user-agent', () => {
    expect(PENANGKAP).toMatch(/kaya\.platformVersion && dasar\.os !== 'Windows'/);
  });
});

describe('rujukan hanya menyisakan host dan path', () => {
  it('query dibuang: angka dan token orang lain tidak ikut tersimpan', () => {
    const r = rujukanDari('https://news.example.com/a/b?token=rahasia123&id=99');
    expect(r.asal).toBe('news.example.com/a/b');
    expect(r.asal).not.toContain('rahasia123');
    expect(r.asal).not.toContain('?');
  });

  it('mesin pencari punya nama, t.co disebut X / Twitter', () => {
    expect(rujukanDari('https://www.google.com/search?q=g+perspective').jalan).toBe('Google');
    expect(rujukanDari('https://t.co/abcdef').jalan).toBe('X / Twitter');
  });

  it('utm_source dan penanda iklan menjadi kanal', () => {
    expect(rujukanDari('https://site.example/lp?utm_source=newsletter').kanal).toContain('newsletter');
    expect(rujukanDari('https://site.example/lp?gclid=xyz').kanal).toContain('iklan berbayar');
  });

  it('rujukan dari situs ini sendiri bukan "asal", dan bukan URL bukan http ditolak', () => {
    expect(rujukanDari('javascript:alert(1)').asal).toBe('');
    expect(rujukanDari('bukan-url').asal).toBe('');
    expect(rujukanDari('').jalan).toBe('');
  });
});

describe('migrasi 0025 menegakkan janji privasinya di database', () => {
  it('tabel dikunci RLS tanpa satu pun policy, jadi anon tidak bisa membaca', () => {
    const tabel = potong(MIGRASI, 'create table if not exists public.visitor_visits', '-- ─── 3.');
    expect(tabel).toMatch(/enable row level security/);
    expect(tabel).toMatch(/revoke all on table public\.visitor_visits from anon/);
    expect(tabel).toMatch(/grant all on table public\.visitor_visits to service_role/);
    expect(MIGRASI).not.toMatch(/create policy[\s\S]*visitor_visits/);
  });

  it('fungsi pembaca dan penulis dijaga gerbangnya', () => {
    const baca = potong(MIGRASI, 'create or replace function public.laporan_pengunjung', '-- ─── 6.');
    expect(baca).toMatch(/if not public\.has_role\(auth\.uid\(\), 'admin'\) then/);
    expect(baca).toMatch(/'alasan', 'peran'/);
    /* Anon tidak boleh memanggil laporan; hanya penulis yang diberi hak anon. */
    expect(baca).toMatch(/grant execute on function public\.laporan_pengunjung\(text, integer, integer\) to authenticated/);
    expect(baca).not.toMatch(/grant execute on function public\.laporan_pengunjung.*anon/);
    const tulis = potong(MIGRASI, 'create or replace function public.catat_kunjung', '-- ─── 5.');
    expect(tulis).toMatch(/grant execute on function public\.catat_kunjung[\s\S]*?to anon, authenticated/);
    /* Anon boleh menulis tapi tidak boleh membaca: hanya Origin situs ini yang diterima. */
    expect(tulis).toMatch(/origin/);
    expect(tulis).toMatch(/asal'/);
  });

  it('angka dari peramban tidak pernah di-cast langsung', () => {
    const bantu = potong(MIGRASI, 'create or replace function public._jejak_int', '-- Negara dugaan dari nama zona waktu');
    expect(bantu).toMatch(/language sql immutable/);
    /* Bentuk angka dijaga regex sebelum di-cast supaya 'abc' tidak menggagalkan seluruh detak. */
    expect(bantu).toContain(`~ '^-?[0-9]{1,9}$'`);
    expect(bantu).toContain(`~ '^-?[0-9]{1,9}(\\.[0-9]{1,4})?$'`);
    expect(bantu).toContain('then _min');
    expect(bantu).toContain('then _max');
    /* CASE tanpa ELSE: nilai yang bentuknya salah menghasilkan NULL, bukan galat. */
    expect(bantu).not.toMatch(/\n\s*else null\s*\n/i);
    expect(MIGRASI).toMatch(/public\._jejak_int\(v_dev ->> 'gulir', 0, 100\)/);
    expect(MIGRASI).toMatch(/public\._jejak_num\(v_dev ->> 'memori', 0, 256\)/);
  });

  it('jangkar halaman lolos penyaring jalur', () => {
    /* GALERI dan halaman karya berpindah bagian lewat "#/…". Kalau tanda pagar tidak ikut
       kelas karakternya, seluruh jalur jangkar dibuang server tanpa suara dan kolom halaman
       hanya pernah berisi satu angka. */
    expect(MIGRASI).toContain(`where u.val ~ '^[/#][A-Za-z0-9 ._?=&%/#+-]{0,179}$' and u.val not like '%..%'`);
  });

  it('bentuk sesi dan sidik dijaga CHECK, bukan hanya kode aplikasi', () => {
    expect(MIGRASI).toMatch(/visitor_visits_sesi_shape/);
    expect(MIGRASI).toMatch(/visitor_visits_sidik_shape/);
    expect(MIGRASI).toMatch(/\^\[A-Za-z0-9_\-\]\{8,40\}\$/);
    expect(MIGRASI).toMatch(/\^\[A-Za-z0-9_\-\]\{8,64\}\$/);
  });

  it('pembaca mengirim sidik utuh supaya tombol hapus bisa mencocokkan barisnya', () => {
    expect(MIGRASI).toMatch(/'sidik', k\.sidik/);
    expect(MIGRASI).not.toMatch(/'sidik', left\(/);
  });
});

describe('kartu kunjungan dan bilah lompat terbaca manusia', () => {
  it('situs disimpan sebagai kunci, ditampilkan sebagai nama', () => {
    expect(PANEL).toContain("const SITUS: Record<string, string> = { galeri: 'Galeri', karya: 'Halaman karya' };");
    expect(PANEL).toMatch(/nilai=\{SITUS\[k\.situs\] \?\? \(k\.situs \|\| '—'\)\}/);
  });

  it('waktu sesi di kartu memakai bentuk yang sama dengan kepala kartu', () => {
    /* Server mengirim dinding WIB tanpa penanda zona; `capWib` yang memecahnya. */
    expect(PANEL).toMatch(/Fakta label="Mulai sesi" nilai=\{capWib\(k\.mulai\)\}/);
    expect(PANEL).toMatch(/Fakta label="Akhir detak" nilai=\{capWib\(k\.akhir\)\}/);
  });

  it('tiap tombol lompat punya jangkar bagiannya', () => {
    expect(PANEL).toMatch(/aria-label="Lompat ke bagian laporan"/);
    expect(PANEL).toMatch(/scrollIntoView/);
    const nav = potong(PANEL, 'const LOMPAT', '];');
    const ids = [...nav.matchAll(/\['(pv-[a-z]+)'/g)].map(m => m[1]);
    expect(ids).toEqual(['pv-seri', 'pv-jam', 'pv-asal', 'pv-alat', 'pv-halaman', 'pv-aksi', 'pv-kunjungan', 'pv-mutu', 'pv-setelan']);
    /* Bagian dari JEJAK_GRUP mendapat id lewat ID_GRUP[i]; sisanya id literal. */
    expect(PANEL).toMatch(/const ID_GRUP = \['pv-asal', 'pv-alat', 'pv-halaman', 'pv-aksi'\];/);
    expect(PANEL).toMatch(/<section key=\{g\.judul\} id=\{ID_GRUP\[i\]\} className="ad-pv-grup">/);
    for (const id of ['pv-seri', 'pv-jam', 'pv-kunjungan', 'pv-mutu', 'pv-setelan']) {
      expect(PANEL.match(new RegExp(`id="${id}"`, 'g'))?.length ?? 0, id).toBe(1);
    }
  });
});

describe('jenis pembaca cocok dengan yang dikirim Postgres', () => {
  it('tabel dimensi panel persis kunci yang dikeluarkan fungsi', () => {
    expect(KUNCI_SQL.length).toBe(16);
    const panel = JEJAK_GRUP.flatMap(g => g.isi.map(x => x.kunci));
    expect(panel.length).toBe(16);
    expect([...panel].sort()).toEqual([...KUNCI_SQL].sort());
  });

  it('tiap mode menawarkan rentang yang tidak digunting server diam-diam', () => {
    expect(Object.keys(JEJAK_RENTANG).sort()).toEqual(['bulan', 'hari', 'jam', 'minggu']);
    for (const [mode, cfg] of Object.entries(JEJAK_RENTANG)) {
      expect(cfg.opsi, mode).toContain(cfg.bawaan);
      expect(cfg.opsi.length, mode).toBeGreaterThanOrEqual(3);
    }
    /* Plafon fungsi: jam 6–72, harian 2–60, mingguan 2–52, bulanan 2–36. */
    const batas: Record<string, number> = { jam: 72, hari: 60, minggu: 52, bulan: 36 };
    for (const [mode, cfg] of Object.entries(JEJAK_RENTANG)) expect(Math.max(...cfg.opsi), mode).toBeLessThanOrEqual(batas[mode]);
  });

  it('durasi dibaca sebagai umur, bukan angka detik mentah', () => {
    expect(umur(42)).toBe('42 d');
    expect(umur(245)).toBe('4 mnt 05 d');
    expect(umur(3600 * 3 + 720)).toBe('3 j 12 m');
    expect(umur(-9)).toBe('0 d');
    expect(umur(Number.NaN)).toBe('0 d');
  });
});

describe('jalur konsol tidak pernah menyentuh tabel kunjungan langsung', () => {
  it('satu panggilan laporan untuk seluruh angka', () => {
    expect(BACA_PANEL).toMatch(/supabase\.rpc\('laporan_pengunjung'/);
    expect(BACA_PANEL).not.toMatch(/from\('visitor_visits'\)/);
    expect(PANEL).not.toMatch(/from\('visitor_visits'\)/);
    expect(PANEL).toMatch(/laporanPengunjung\(mode, rentang, potong\)/);
  });

  it('panel melayani tiga keadaan fungsi dan menampilkannya sebagai teks', () => {
    expect(PANEL).toMatch(/alasan === 'peran'/);
    expect(PANEL).toMatch(/0025_jejak_pengunjung\.sql/);
    expect(PANEL).toMatch(/dimensi\?\.\[d\.kunci\]/);
    /* Belum ada data bukan keadaan darurat: tidak boleh ada pesan galat merah untuk seri kosong. */
    expect(PANEL).toMatch(/ad-pv-kosong/);
    expect(PANEL).toMatch(/ad-pv-waspada/);
  });

  it('jejak dan masa simpan tidak ikut batch saveContent', () => {
    const simpan = potong(SETELAN, 'export async function saveContent', '/**');
    expect(simpan).not.toMatch(/jejak/);
    /* Kolomnya hanya dibaca lewat loadContent yang memakai select('*'). */
    expect(SETELAN).toMatch(/jejak_hari/);
  });

  it('hanya panel ini yang boleh menulis tuasnya', () => {
    expect(BACA_PANEL).toMatch(/from\('site_info'\)\.update\(\{ jejak: nyala, jejak_hari: batas \}\)/);
    expect(BACA_PANEL).toMatch(/supabase\.rpc\('buang_pengunjung', \{ _sidik: sidik \}\)/);
    expect(PANEL).toContain('buangPengunjung(sidik)');
    expect(PANEL).toContain('setelanJejak(nyala, batas)');
  });
});

describe('panel terdaftar dan rapat seperti sisa konsol', () => {
  it('id unik dan bukan entri pertama', () => {
    const ids = [...DAFTAR.matchAll(/\n    id: '([a-z]+)',/g)].map(m => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).not.toBe('pengunjung');
    expect(ids).toContain('pengunjung');
  });

  it('jenisnya langsung supaya tidak terbawa tombol Simpan draf', () => {
    const entri = potong(DAFTAR, "id: 'pengunjung'", 'render:');
    expect(entri).toMatch(/grup: 'Konsol'/);
    expect(entri).toMatch(/jenis: 'langsung'/);
  });

  it('tipografi konsol: 13px dasar, judul 15px, label 9–12px', () => {
    const angka = [...PANEL_CSS.matchAll(/font-size: ([\d.]+)px/g)].map(m => Number(m[1]));
    expect(angka.length).toBeGreaterThan(10);
    expect(Math.max(...angka)).toBeLessThanOrEqual(18);
    expect(PANEL_CSS).toMatch(/\.ad-pv-grup-kepala h4 \{\n  margin: 0;\n  font-family: var\(--font-display\);\n  font-size: 15px;/);
  });

  it('tidak ada selector tombol telanjang', () => {
    expect(PANEL_CSS).not.toMatch(/^\s*(button|input|select|a)\s*[,{:]/m);
    /* Yang boleh hanya turunan dari kelas panel sendiri. */
    for (const m of PANEL_CSS.matchAll(/^[^@/\n][^{]*?\bbutton\b[^{]*\{/gm)) {
      expect(m[0], m[0]).toMatch(/\.ad-pv-/);
    }
  });
});

describe('setiap nama aksi punya tempat pemanggilan', () => {
  const SEMUA = [TAMPIL, SISI, MUSIK, HALAMAN].join('\n');
  it.each([...JEJAK_AKSI])('jejakAksi(%s) dipanggil suatu tempat', nama => {
    /* Nama boleh berdiri sendiri atau sebagai salah satu cabang ternary, yang penting
       ia benar-benar dikirim: daftar aksi tanpa pemanggil adalah angka hiasan. */
    expect(SEMUA).toMatch(new RegExp(`jejakAksi\\([\\s\\S]{0,80}'${nama}'`));
  });

  it('panel menampilkan kolom yang benar-benar ditulis penangkap', () => {
    expect(PANEL).toMatch(/k\.gulir/);
    expect(PANEL).toMatch(/k\.ke/);
    expect(PANEL).toMatch(/k\.perdana/);
    expect(PANEL).toMatch(/k\.arsitektur/);
    expect(PANEL).toMatch(/k\.downlink/);
  });
});
