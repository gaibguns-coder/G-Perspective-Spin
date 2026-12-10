import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { bitrateLagu, detikLagu, durasiLagu, formatLagu, ringkasLagu, ukuranBerkas, umurLagu } from '@/lib/lagu';
import { bagiJudulArtis } from '@/lib/gallery';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const BACA = (rel: string) => readFileSync(join(AKAR, rel), 'utf8');

const MIGRASI_LAGU = BACA('supabase/migrations/0020_detail_lagu.sql');
const MIGRASI_BILAH = BACA('supabase/migrations/0021_titik_bilah.sql');
const MIGRASI_KAKI = BACA('supabase/migrations/0022_titik_kaki.sql');
const GALERI = BACA('src/lib/gallery.ts');
const SETELAN = BACA('src/lib/settings.ts');
const BEDA = BACA('src/lib/beda.ts');
const GERAK = BACA('src/admin/panels/gerak.tsx');
const TAMPIL = BACA('src/components/Gallery.tsx');
const PUSTAKA = BACA('src/admin/panels/pustaka.tsx');
const PUSTAKA_CSS = BACA('src/admin/panels/pustaka.css');
const PEMUTAR = BACA('src/components/MusicPlayer.tsx');

describe('angka mentah lagu menjadi tulisan', () => {
  it('durasi ditulis menit:detik, dan jam ikut bila panjang', () => {
    expect(durasiLagu(222_000)).toBe('3:42');
    expect(durasiLagu(3_724_000)).toBe('1:02:04');
    expect(durasiLagu(0)).toBe('—');
    expect(durasiLagu(null)).toBe('—');
    expect(durasiLagu(Number.NaN)).toBe('—');
    expect(detikLagu(222_000)).toBe('222 detik');
    expect(detikLagu(null)).toBe('');
  });

  it('ukuran berkas memakai koma Indonesia dan satuan yang naik sendiri', () => {
    expect(ukuranBerkas(4_404_992)).toBe('4,2 MB');
    expect(ukuranBerkas(900)).toBe('900 B');
    expect(ukuranBerkas(20_480)).toBe('20 KB');
    expect(ukuranBerkas(null)).toBe('—');
  });

  it('format diambil dari ekstensi berkas bucket', () => {
    expect(formatLagu('8f2a.m4a')).toBe('M4A');
    expect(formatLagu('lagu.mp3')).toBe('MP3');
    expect(formatLagu(null)).toBe('—');
    expect(formatLagu('tanpa-ekstensi')).toBe('—');
  });

  it('bitrate hanya muncul bila ukuran dan durasi sama-sama ada', () => {
    expect(bitrateLagu(4_404_992, 222_000)).toMatch(/^±\d+ kbps$/);
    expect(bitrateLagu(4_404_992, null)).toBe('');
    expect(bitrateLagu(null, 222_000)).toBe('');
  });

  it('umur lagu ditulis relatif dan nilai rusak tidak melempar', () => {
    const sekarang = Date.UTC(2026, 11, 10, 12, 0, 0);
    expect(umurLagu(new Date(sekarang - 30_000).toISOString(), sekarang)).toBe('baru saja');
    expect(umurLagu(new Date(sekarang - 3 * 3_600_000).toISOString(), sekarang)).toBe('3 jam lalu');
    expect(umurLagu(new Date(sekarang - 2 * 86_400_000).toISOString(), sekarang)).toBe('2 hari lalu');
    expect(umurLagu(null, sekarang)).toBe('');
    expect(umurLagu('bukan tanggal', sekarang)).toBe('');
  });

  it('kepala daftar menghitung total durasi dan baris yang belum terukur', () => {
    expect(ringkasLagu([])).toBe('belum ada lagu');
    expect(ringkasLagu([{ duration_ms: null }])).toBe('1 lagu · durasi belum terukur');
    expect(ringkasLagu([{ duration_ms: 222_000 }, { duration_ms: 78_000 }, { duration_ms: null }])).toBe(
      '3 lagu · total 5:00 · 1 belum terukur',
    );
  });

  it('nama berkas dengan pemisah ditulis ulang menjadi judul dan kredit', () => {
    expect(bagiJudulArtis('Endless Horizon – Loso').artist).toBe('Endless Horizon');
    expect(bagiJudulArtis('Endless Horizon – Loso').title).toBe('Loso');
    expect(bagiJudulArtis('Cuma Judul')).toEqual({ title: 'Cuma Judul', artist: '' });
  });
});

describe('rincian lagu di konsol', () => {
  it('migrasi 0020 hanya menambah kolom songs dan tetap dapat dijalankan ulang', () => {
    expect(MIGRASI_LAGU).toMatch(/add column if not exists duration_ms integer/);
    expect(MIGRASI_LAGU).toMatch(/add column if not exists file_size\s+bigint/);
    expect(MIGRASI_LAGU).toMatch(/add column if not exists artist\s+text not null default ''/);
    expect(MIGRASI_LAGU).toMatch(/add column if not exists enabled\s+boolean not null default true/);
    expect(MIGRASI_LAGU).toMatch(/create index if not exists/);
    expect(MIGRASI_LAGU).not.toMatch(/\bdrop\b|\bdelete from\b|truncate/i);
  });

  it('kolom baru dibaca, dan pengunjung hanya menerima lagu yang aktif', () => {
    expect(GALERI).toMatch(/const SONG_KOLOM = '[^']*duration_ms[^']*file_size[^']*artist[^']*enabled[^']*created_at'/);
    expect(GALERI).toMatch(/\.eq\('enabled', true\)/);
    expect(GALERI).toMatch(/opts\.semua/);
    /* Proyek yang belum bermigrasi tidak boleh kehilangan musik pengunjung. */
    expect(GALERI).toMatch(/SONG_KOLOM_LAMA/);
    expect(GALERI).toMatch(/if \(!penuh\.error\) return petakanLagu/);
  });

  it('unggah mengukur durasi lebih dulu dan menyimpan ukuran serta kredit', () => {
    expect(GALERI).toMatch(/bagiJudulArtis\(namaBersih\)/);
    expect(GALERI).toMatch(/const durasi = await ukurDurasiBerkas\(musicFile\)/);
    expect(GALERI).toMatch(/duration_ms: durasi/);
    expect(GALERI).toMatch(/file_size: Math\.min\(musicFile\.size, \d+\)/);
    expect(GALERI).toMatch(/enabled: true/);
  });

  it('satu baris daftar lagu memuat judul, meta, tuas, dan kotak detail', () => {
    expect(PUSTAKA).toMatch(/<small className="ad-lagu-meta">/);
    expect(PUSTAKA).toMatch(/durasiLagu\(song\.duration_ms\)/);
    expect(PUSTAKA).toMatch(/tanggalLagu\(song\.created_at\)/);
    expect(PUSTAKA).toMatch(/ukuranBerkas\(song\.file_size\)/);
    expect(PUSTAKA).toMatch(/<dl className="ad-lagu-rinci">/);
    expect(PUSTAKA).toMatch(/<dt>Durasi<\/dt>/);
    expect(PUSTAKA).toMatch(/<dt>Tanggal unggah<\/dt>/);
    expect(PUSTAKA).toMatch(/<dt>Kredit pencipta<\/dt>/);
    expect(PUSTAKA).toMatch(/Ukur ulang/);
    expect(PUSTAKA).toMatch(/onBlur=\{\(\) => void simpanKredit\(song\)\}/);
    expect(PUSTAKA).toMatch(/is-mati/);
  });

  it('tuas pemutar berdiri sendiri supaya pilnya tidak ikut kotak 25px', () => {
    /* .ad-lagu-aksi button menyetel lebar tombol ikon; .toggle-bar juga sebuah button. */
    expect(PUSTAKA).toMatch(/<span className="ad-lagu-tuas">/);
    expect(PUSTAKA.indexOf('ad-lagu-tuas')).toBeLessThan(PUSTAKA.indexOf('className="ad-lagu-aksi"'));
    expect(PUSTAKA_CSS).toMatch(/\.ad-lagu-tuas \{/);
    expect(PUSTAKA_CSS).toMatch(/\.ad-lagu-rinci \{/);
    expect(PUSTAKA_CSS).not.toMatch(/\.ad-lagu-aksi \.toggle-bar/);
  });

  it('pemutar publik memakai daftar aktif dan menampilkan kredit', () => {
    expect(PEMUTAR).toMatch(/listSongs\(\)/);
    expect(PEMUTAR).not.toMatch(/listSongs\(\{ semua: true \}\)/);
    expect(PEMUTAR).toMatch(/\{song\.artist && <span/);
  });
});

describe('titik status bilah atas dapat dimatikan', () => {
  it('migrasi 0021 menambah header_dot dengan bawaan mati', () => {
    expect(MIGRASI_BILAH).toMatch(/add column if not exists header_dot boolean not null default false/);
    expect(MIGRASI_BILAH).not.toMatch(/\bdrop\b|\bdelete from\b|truncate/i);
  });

  it('lever punya tipe, bawaan, normalisasi, batch, dan label Indonesia', () => {
    expect(SETELAN).toMatch(/headerDot: boolean;/);
    expect(SETELAN).toMatch(/headerDot: false,/);
    expect(SETELAN).toMatch(/hasil\.motion\.headerDot = bool\(motion\?\.header_dot, DEFAULT_MOTION\.headerDot\)/);
    expect(SETELAN).toMatch(/header_dot: next\.motion\.headerDot/);
    expect(BEDA).toMatch(/headerDot: 'Titik status bilah atas'/);
    expect(GERAK).toMatch(/<Sakelar checked=\{m\.headerDot\} onChange=\{headerDot => gerakBaru\(\{ headerDot \}\)/);
  });

  it('titik hanya dirender bila lever aktif, dan tanpa teks seluruh kapsiy hilang', () => {
    expect(TAMPIL).toMatch(/\{m\.headerDot && <i className=\{`header-kedip/);
    expect(TAMPIL).toMatch(/const teksBilah = membuka \? namaHalAktif/);
    expect(TAMPIL).toMatch(/\{teksBilah && \(/);
    /* Tidak ada lagi <i className="header-kedip…"> yang tampil tanpa syarat. */
    const titik = [...TAMPIL.matchAll(/className=\{`header-kedip/g)];
    expect(titik.length).toBe(1);
  });
});

describe('titik merek garis kaki dapat dimatikan', () => {
  it('migrasi 0022 menambah footer_dot dengan bawaan mati', () => {
    expect(MIGRASI_KAKI).toMatch(/add column if not exists footer_dot boolean not null default false/);
    expect(MIGRASI_KAKI).not.toMatch(/\bdrop\b|\bdelete from\b|truncate/i);
  });

  it('lever punya tipe, bawaan, normalisasi, batch, dan label Indonesia', () => {
    expect(SETELAN).toMatch(/footerDot: boolean;/);
    expect(SETELAN).toMatch(/footerDot: false,/);
    expect(SETELAN).toMatch(/hasil\.motion\.footerDot = bool\(motion\?\.footer_dot, DEFAULT_MOTION\.footerDot\)/);
    expect(BEDA).toMatch(/footerDot: 'Titik merek garis kaki'/);
    expect(GERAK).toMatch(/<Sakelar checked=\{m\.footerDot\} onChange=\{footerDot => gerakBaru\(\{ footerDot \}\)/);
  });

  it('kedua titik menulis satu baris site_motion lewat batch "bilah"', () => {
    const batch = SETELAN.slice(SETELAN.indexOf("'bilah'"), SETELAN.indexOf("'metadata'"));
    expect(batch).toMatch(/id: 1,\s+header_dot: next\.motion\.headerDot,\s+footer_dot: next\.motion\.footerDot/);
  });

  it('titik kaki hanya dirender bila lever aktif', () => {
    expect(TAMPIL).toMatch(/\{m\.footerDot && <i className="footer-kedip"/);
    const titik = [...TAMPIL.matchAll(/className="footer-kedip/g)];
    expect(titik.length).toBe(1);
  });
});
