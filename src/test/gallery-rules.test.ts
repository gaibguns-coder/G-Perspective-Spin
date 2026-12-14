import { describe, expect, it } from 'vitest';
import {
  advanceRotation,
  canEditGallery,
  DEG_PER_DETIK,
  FAKTOR_KURSI,
  easeFaktor,
  INITIAL_SLOT_COUNT,
  radiusRing,
  tileOpacity,
  VIEW_ANGLE,
} from '@/lib/motion';
import { dalamWebview, kenaliPeranti, langkahPemasangan } from '@/lib/pwa';
import { ALLOWED_AUDIO_EXT, ALLOWED_IMAGE_TYPES, MAX_DETAIL, daftarGambar, demoSlots, gambarWebp, nextPosition, tautanJudul, type GalleryItem } from '@/lib/gallery';
import { ruteKonsol } from '@/lib/routes';
import { contohSlot, contohTeks } from '@/lib/contoh';
import { nomorWa, sisaKueri, surel } from '@/lib/kontak';
import {
  adalahHal,
  adalahTaut,
  DEFAULT_MOTION,
  DEFAULT_BLOCKS,
  DEFAULT_SETTINGS,
  daftarHalaman,
  blokOf,
  fontStackOf,
  gabung,
  kontenBawaan,
  kunciHal,
  kunciIsi,
  kunciJudul,
  kunciTaut,
  menuOn,
  ruteHal,
  slugBersih,
  slugTautUnik,
  slugUnik,
  tautanHal,
  textOf,
  type MenuKey,
  type TextKey,
} from '@/lib/settings';
import { tautanAman } from '@/lib/tautan';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));

describe('aturan gerak galeri', () => {
  it('berputar dua arah dan simetris', () => {
    const left = advanceRotation(0, 1, 1, 'left');
    const right = advanceRotation(0, 1, 1, 'right');
    expect(left).toBeGreaterThan(180);
    expect(right).toBeLessThan(180);
    expect(360 - left).toBeCloseTo(right, 4);
  });

  it('kecepatan menggandakan langkah', () => {
    expect(advanceRotation(0, 0.05, 2, 'right')).toBeCloseTo(advanceRotation(0, 0.05, 1, 'right') * 2, 4);
  });

  it('jeda total saat delta waktu nol', () => {
    expect(advanceRotation(123, 0, 2, 'right')).toBe(123);
  });

  it('lonjakan waktu setelah tab dibekukan dipangkas', () => {
    expect(advanceRotation(0, 10, 1, 'right')).toBe(advanceRotation(0, 0.05, 1, 'right'));
  });

  it('hasil selalu berada di rentang 0–360', () => {
    expect(advanceRotation(359.8, 0.05, 1, 'right')).toBeCloseTo(0.2, 4);
    expect(advanceRotation(0.2, 0.05, 1, 'left')).toBeCloseTo(359.8, 4);
  });

  it('kedalaman kartu mengikuti kosinus sudut', () => {
    expect(tileOpacity(0)).toBeCloseTo(2, 4);
    expect(tileOpacity(180)).toBeCloseTo(1, 4);
  });
});

describe('geometri dan gerbang peran', () => {
  it('sudut pandang 17 derajat dengan 15 slot awal', () => {
    expect(VIEW_ANGLE).toBe(17);
    expect(INITIAL_SLOT_COUNT).toBe(15);
  });

  it('jari-jari mengikuti jumlah slot dan pengali persen', () => {
    expect(radiusRing(15)).toBeCloseTo(radiusRing(15, 100), 6);
    expect(radiusRing(15, 200)).toBeCloseTo(radiusRing(15) * 2, 6);
    expect(radiusRing(1)).toBeGreaterThan(0);
    expect(radiusRing(15) > radiusRing(6)).toBe(true);
  });

  it('kelajuan dasar derajat per detik dapat diubah', () => {
    // Delta selalu dipangkas ke 0,05 detik, jadi satu langkah = kelajuan × 0,05.
    expect(advanceRotation(0, 0.05, 1, 'right')).toBeCloseTo(DEG_PER_DETIK * 0.05, 4);
    expect(advanceRotation(0, 0.05, 1, 'right', 1, 20)).toBeCloseTo(20 * 0.05, 4);
  });

  it('redup kedalaman nol berarti tetap seperti bawaan', () => {
    expect(tileOpacity(0, 0)).toBeCloseTo(2, 4);
    expect(tileOpacity(0, 40)).toBeCloseTo(1, 4);
    expect(tileOpacity(180, 40)).toBeCloseTo(0.6, 4);
    expect(tileOpacity(180, 500)).toBeCloseTo(0.1, 4);
  });

  it('hanya peran admin yang boleh mengelola', () => {
    expect(canEditGallery(['admin'])).toBe(true);
    expect(canEditGallery(['user'])).toBe(false);
    expect(canEditGallery([])).toBe(false);
  });

  it('posisi berikutnya selalu di akhir daftar', () => {
    expect(nextPosition([{ position: 3 }, { position: 9 }, { position: 1 }])).toBe(10);
    expect(nextPosition([])).toBe(1);
  });

  it('hanya format berkas yang didukung yang diterima', () => {
    expect(ALLOWED_IMAGE_TYPES).toContain('image/webp');
    expect(ALLOWED_IMAGE_TYPES).not.toContain('image/svg+xml');
    expect(ALLOWED_AUDIO_EXT).toContain('flac');
    expect(ALLOWED_AUDIO_EXT).not.toContain('exe');
  });
});

describe('pengaturan teks dan menu', () => {
  it('bawaan memiliki teks, label, dan petunjuk untuk setiap kunci', () => {
    for (const key of Object.keys(DEFAULT_SETTINGS.texts) as TextKey[]) {
      const item = DEFAULT_SETTINGS.texts[key];
      expect(item.text.length, key).toBeGreaterThan(0);
      expect(item.label.length, key).toBeGreaterThan(0);
      expect(item.visible, key).toBe(true);
    }
    for (const key of Object.keys(DEFAULT_SETTINGS.menus) as MenuKey[]) {
      expect(DEFAULT_SETTINGS.menus[key].hint.length, key).toBeGreaterThan(0);
      expect(DEFAULT_SETTINGS.menus[key].on, key).toBe(true);
    }
  });

  it('tabel kosong menghasilkan bawaan dan tidak berbagi rujukan', () => {
    const hasil = gabung([], []);
    expect(hasil).toEqual(kontenBawaan());
    hasil.texts.introTitle.text = 'Diubah';
    expect(DEFAULT_SETTINGS.texts.introTitle.text).toBe('Galeri keluarga');
  });

  it('baris database menimpa bawaan per kolom', () => {
    const hasil = gabung(
      [{ key: 'introTitle', label: 'Judul utama', body: 'Keluarga', color: '#ff0000', font: '', visible: false, position: 3 }],
      [{ key: 'music', label: 'Pemutar musik', hint: 'Kotak hijau.', enabled: false, position: 8 }],
      { theme: 'light', color_theme: 'synthwave' },
      { direction: 'right', speed: '2.5', autoplay: false, pause_on_hover: false, view_angle: 24, slot_count: 9 },
      { page_title: 'Galeri Keluarga', lang: 'id' },
    );
    expect(hasil.texts.introTitle).toEqual({ label: 'Judul utama', text: 'Keluarga', en: '', color: '#ff0000', font: '', visible: false });
    expect(hasil.texts.brand.text).toBe('G-Perspective-Spin');
    expect(hasil.menus.music.on).toBe(false);
    expect(hasil.menus.footer.on).toBe(true);
    expect(hasil.appearance).toEqual({ theme: 'light', colorTheme: 'synthwave' });
    expect(hasil.motion).toEqual({ ...DEFAULT_MOTION, direction: 'right', speed: 2.5, autoplay: false, pauseOnHover: false, viewAngle: 24, slotCount: 9 });
    expect(hasil.info.pageTitle).toBe('Galeri Keluarga');
    expect(hasil.info.ogImage).toBe('/og-galeri.png');
  });

  it('baris gerak yang baru dipangkas ke rentang aman', () => {
    const hasil = gabung([], [], null, {
      orientation: 'vertical',
      perspective: 90,
      stage_pct: 150,
      radius_pct: 120,
      hover_pct: 40,
      ease_rate: '9.5',
      fade_pct: 200,
      deg_per_sec: 0,
    });
    expect(hasil.motion.orientation).toBe('vertical');
    expect(hasil.motion.perspective).toBe(400);
    expect(hasil.motion.stagePct).toBe(150);
    expect(hasil.motion.radiusPct).toBe(120);
    expect(hasil.motion.hoverPct).toBe(40);
    expect(hasil.motion.easeRate).toBe(9.5);
    expect(hasil.motion.fadePct).toBe(90);
    expect(hasil.motion.degPerSec).toBe(1);
  });

  it('sudut pandang negatif berarti melihat dari bawah', () => {
    expect(gabung([], [], null, { view_angle: -30 }).motion.viewAngle).toBe(-30);
    expect(gabung([], [], null, { view_angle: -80 }).motion.viewAngle).toBe(-45);
    expect(gabung([], [], null, { orientation: 'miring' }).motion.orientation).toBe('horizontal');
  });

  it('blok tak dikenal diabaikan dan nilai di luar rentang dipangkas', () => {
    const hasil = gabung([], [], null, null, null, [
      { key: 'scene', label: 'Panggung', hint: 'Ring 3D.', x: '12.5', y: -8, scale: 1.25, z: 4 },
      { key: 'tidakDikenal', x: 99 },
      { key: 'footer', x: 900, y: 'bukan angka', scale: 9 },
    ]);
    expect(Object.keys(hasil.blocks)).toHaveLength(Object.keys(DEFAULT_BLOCKS).length);
    expect(hasil.blocks.scene).toEqual({ label: 'Panggung', hint: 'Ring 3D.', x: 12.5, y: -8, scale: 1.25, z: 4 });
    expect(hasil.blocks.footer).toEqual({ ...DEFAULT_BLOCKS.footer, x: 50, y: 0, scale: 2 });
    expect(blokOf(hasil, 'header')).toEqual(DEFAULT_BLOCKS.header);
  });

  it('nilai di luar rentang atau bertipe salah dikembalikan ke bawaan', () => {
    const hasil = gabung(
      [{ key: 'brand', body: 123 }, { key: 'tidakDikenal', body: 'x' }],
      [{ key: 'footer', enabled: 'ya' }],
      { theme: 'neon' },
      { speed: 99, view_angle: -90, slot_count: 500 },
      null,
    );
    expect(hasil.texts.brand.text).toBe('G-Perspective-Spin');
    expect(Object.keys(hasil.texts)).toHaveLength(Object.keys(DEFAULT_SETTINGS.texts).length);
    expect(hasil.menus.footer.on).toBe(true);
    expect(hasil.appearance.theme).toBe('dark');
    expect(hasil.motion.speed).toBe(3);
    expect(hasil.motion.viewAngle).toBe(-45);
    expect(hasil.motion.slotCount).toBe(40);
  });

  it('penonton memakai nilai tersimpan lalu jatuh ke bawaan', () => {
    const hasil = gabung([{ key: 'emptyGallery', body: 'Belum ada foto' }], []);
    expect(textOf(hasil, 'emptyGallery').text).toBe('Belum ada foto');
    expect(textOf(hasil, 'viewerEmpty').text).toBe('Belum ada gambar');
    expect(menuOn(hasil, 'corridor')).toBe(true);
  });

  it('font asing tidak menghasilkan tumpukan CSS', () => {
    expect(fontStackOf('Pacifico')).toBe("'Pacifico', cursive");
    expect(fontStackOf('Comic Sans')).toBeUndefined();
    expect(fontStackOf('')).toBeUndefined();
  });

  it('panel Teks memilah tiap kunci bawaan ke tepat satu golongan berjudul', () => {
    const tsx = readFileSync(join(AKAR, 'src/admin/panels/konten.tsx'), 'utf8');
    const mulai = tsx.indexOf('GOLONGAN_TEKS');
    const blok = tsx.slice(mulai, tsx.indexOf('];', mulai));
    const golongan = [...blok.matchAll(/judul:\s*'([^']+)'[\s\S]*?kunci:\s*\[([^\]]*)\]/g)].map(m => ({
      judul: m[1],
      kunci: [...m[2].matchAll(/'([^']+)'/g)].map(k => k[1]),
    }));

    expect(golongan.length).toBeGreaterThanOrEqual(4);
    const semua = golongan.flatMap(g => g.kunci);
    const bawaan = Object.keys(DEFAULT_SETTINGS.texts) as TextKey[];
    /* Tidak ada baris yang hilang maupun muncul dua kali: apa pun yang tidak dipetakan
       tetap masuk lewat golongan "Lainnya" di dalam komponen. */
    expect(semua).toEqual([...new Set(semua)]);
    expect([...semua].sort()).toEqual([...bawaan].sort());
    for (const g of golongan) expect(g.judul.length, g.judul).toBeGreaterThan(0);

    /* Baris halaman kustom (`hal:…`) bukan milik daftar ini. */
    expect(tsx).toContain('!adalahHal(k)');
    expect(tsx).toContain("judul: 'Lainnya'");
    expect(tsx).toContain('<h3>{g.judul}</h3>');
  });
});

describe('ganti gambar otomatis dan bilah yang menempel', () => {
  const TSX = readFileSync(join(AKAR, 'src/components/Gallery.tsx'), 'utf8');
  const CSS = readFileSync(join(AKAR, 'src/styles.css'), 'utf8');
  const MIGRASI = readFileSync(join(AKAR, 'supabase/migrations/0018_ganti_gambar_otomatis.sql'), 'utf8');

  it('bawaannya menyala dengan jeda yang masih di dalam pagar', () => {
    expect(DEFAULT_MOTION.detailAuto).toBe(true);
    expect(DEFAULT_MOTION.detailSec).toBeGreaterThanOrEqual(1);
    expect(DEFAULT_MOTION.detailSec).toBeLessThanOrEqual(30);
  });

  it('kolom migrasi 0018 dibaca, dan yang belum ada jatuh ke bawaan', () => {
    const tersimpan = gabung([], [], null, { detail_auto: false, detail_sec: 9 }, null, []);
    expect(tersimpan.motion.detailAuto).toBe(false);
    expect(tersimpan.motion.detailSec).toBe(9);
    const belum = gabung([], [], null, { id: 1, speed: 1 }, null, []);
    expect(belum.motion.detailAuto).toBe(DEFAULT_MOTION.detailAuto);
    expect(belum.motion.detailSec).toBe(DEFAULT_MOTION.detailSec);
  });

  it('jeda liar dipangkas dan nilai bukan angka dibuang', () => {
    expect(gabung([], [], null, { detail_sec: 400 }).motion.detailSec).toBe(30);
    expect(gabung([], [], null, { detail_sec: 0 }).motion.detailSec).toBe(1);
    expect(gabung([], [], null, { detail_sec: 'empat' }).motion.detailSec).toBe(DEFAULT_MOTION.detailSec);
    expect(gabung([], [], null, { detail_auto: 'ya' }).motion.detailAuto).toBe(DEFAULT_MOTION.detailAuto);
  });

  it('migrasi idempoten dan pagarnya sama dengan angka di kode', () => {
    expect(MIGRASI).toMatch(/add column if not exists detail_auto boolean not null default true/);
    expect(MIGRASI).toMatch(/add column if not exists detail_sec\s+integer not null default 4/);
    expect(MIGRASI).toMatch(/check \(detail_sec between 1 and 30\)/);
    /* Bawaan SQL harus sama dengan bawaan aplikasi, kalau tidak, baris lama dan baru
       terlihat berbeda padahal tidak ada yang mengubahnya. */
    expect(MIGRASI).toMatch(new RegExp(`detail_sec\\s+integer not null default ${DEFAULT_MOTION.detailSec}`));
  });

  it('penghitungnya hidup hanya untuk kartu bergambar lebih dari satu', () => {
    const efek = TSX.match(/const jumlah = selected \? daftarGambar\(selected\)\.length : 0;\s*if \(jumlah < 2 \|\| !m\.detailAuto\) return;[\s\S]*?\}, \[([^\]]*)\]\);/);
    expect(efek, 'efek ganti otomatis hilang').not.toBeNull();
    expect(efek![1]).toContain('detailAktif');
    expect(efek![1]).toContain('m.detailAuto');
    expect(efek![0]).toContain('m.detailSec * 1000');
  });

  it('kepala dan gambar layar penuh di luar bidang gulir, hanya bilah bawah yang bergerak', () => {
    expect(TSX).toMatch(/className="viewer-image"[\s\S]*?<div className="viewer-bawah">/);
    expect(CSS).toMatch(/\.viewer-bawah \{[^}]*overflow-y: auto/);
    expect(CSS).toMatch(/\.viewer-image \{[^}]*flex: 0 1/);
    expect(CSS).not.toMatch(/\.viewer-image \{[^}]*flex: 1;/);
    expect(CSS).not.toMatch(/\.viewer-details \{[^}]*max-height/);
    /* Kepala tidak boleh menyusut di bawah gambar yang tingginya diminta lebih dulu. */
    expect(CSS).toMatch(/\.viewer-header \{[^}]*flex: 0 0 auto/);
  });

  it('bilah atas dan bawah halaman menempel pada wadah yang menggulir', () => {
    expect(CSS).toMatch(/\.gallery-app \{[^}]*overflow-y: auto/);
    expect(CSS).toMatch(/\.gallery-header \{[^}]*position: sticky;\s*\n\s*top: 0/);
    expect(CSS).toMatch(/\.gallery-footer \{[^}]*position: sticky;\s*\n\s*bottom: 0/);
    /* Latar tempel harus selebar layar: margin akan menyisakan parit tempat kartu muncul. */
    expect(CSS).toMatch(/\.gallery-header \{[^}]*padding: 0 5%/);
    expect(CSS).toMatch(/\.gallery-footer \{[^}]*padding: 22px 5%/);
    expect(CSS).not.toMatch(/\.gallery-(header|footer) \{[^}]*position: relative/);
  });

  it('layar penuh mengunci gulir wadah, bukan hanya dokumen', () => {
    expect(TSX).toMatch(/<main ref=\{ruang\}[^>]*data-viewer=\{tertutup \? 'nyala' : 'mati'\}/);
    expect(CSS).toMatch(/\[data-viewer='nyala'\] \{\s*\n\s*overflow-y: hidden/);
    /* Gulir wadah ikut dipulihkan saat halaman kustom dibuka, bukan window saja. */
    expect(TSX).toMatch(/ruang\.current\.scrollTop = 0/);
  });
});

describe('bingkai logam koridor dan satu layar yang meregang', () => {
  const TSX = readFileSync(join(AKAR, 'src/components/Gallery.tsx'), 'utf8');
  const KANVAS = readFileSync(join(AKAR, 'src/components/PerspectiveCorridor.tsx'), 'utf8');
  const CSS = readFileSync(join(AKAR, 'src/styles.css'), 'utf8');

  it('badan kotak digaris solid, tanpa jahitan', () => {
    expect(KANVAS).not.toMatch(/const jahit =/);
    /* Badan bingkai wajib digambar dengan dash tertutup: satu-satunya dash yang boleh
       tersisa adalah sapuan kilau, itu yang membuat bilahnya terbaca solid. */
    expect(KANVAS).toMatch(/ctx\.setLineDash\(\[\]\);\s*\n\s*ctx\.strokeStyle = radialGradient \?\? colors\.line;\s*\n\s*ctx\.lineWidth = 1;\s*\n\s*ctx\.strokeRect\(x, y, boxW, boxH\)/);
  });

  it('sisi kena cahaya lebih terang dari sisi teduh, cahaya dari kiri atas', () => {
    expect(KANVAS).toMatch(/const baja = isDark \? campur\(line, '#ffffff', 0\.72\) : campur\(line, '#ffffff', 0\.86\)/);
    expect(KANVAS).toMatch(/const teduh = isDark \? campur\(line, '#000000', 0\.5\) : campur\(line, '#000000', 0\.28\)/);
    expect(KANVAS).toMatch(/ctx\.moveTo\(x, bawah\);\s*\n\s*ctx\.lineTo\(x, y\);\s*\n\s*ctx\.lineTo\(kanan, y\);\s*\n\s*ctx\.strokeStyle = gradienBaja/);
    expect(KANVAS).toMatch(/ctx\.moveTo\(kanan, y\);\s*\n\s*ctx\.lineTo\(kanan, bawah\);\s*\n\s*ctx\.lineTo\(x, bawah\);\s*\n\s*ctx\.strokeStyle = gradienTeduh/);
    /* Sisi teduh adalah biaya tambahan, jadi ia hanya digambar pada perangkat penuh. */
    expect(KANVAS).toMatch(/if \(!ketat\) \{\s*\n\s*ctx\.beginPath\(\);\s*\n\s*ctx\.moveTo\(kanan, y\)/);
  });

  it('siku selalu berangkat dari titik sudut kotak yang sama', () => {
    expect(KANVAS).toMatch(/const SUDUT: ReadonlyArray<readonly \[number, number, number, number\]>/);
    expect(KANVAS).toMatch(/for \(const \[kx, ky, dx, dy\] of SUDUT\) \{/);
    /* Sudut dan siku memakai x/y/boxW/boxH yang sama, jadi menempel pada segala ukuran
       jendela — tidak ada koordinat kedua yang bisa melenceng. */
    expect(KANVAS).toMatch(/const px = x \+ \(kx \? boxW : 0\);/);
    expect(KANVAS).toMatch(/ctx\.moveTo\(px \+ dx \* siku, py\);\s*\n\s*ctx\.lineTo\(px, py\);\s*\n\s*ctx\.lineTo\(px, py \+ dy \* siku\)/);
    expect(KANVAS).toMatch(/const siku = Math\.max\(5, Math\.min\(sisi \* 0\.16, 30\)\)/);
  });

  it('kilau hemat keliling bingkai: satu dash per kotak, tanpa bayangan', () => {
    /* Kilau kembali dalam bentuk murah: dash ganda dengan offset yang bergeser per
       irisan, TANPA shadowBlur per bingkai — bayangan itulah yang dulu terasa lag. */
    expect(KANVAS).toMatch(/const LAMA_KILAU = 7000/);
    expect(KANVAS).toMatch(/const KILAU = 0\.11/);
    expect(KANVAS).toMatch(/const fase = \(performance\.now\(\) % LAMA_KILAU\) \/ LAMA_KILAU/);
    expect(KANVAS).toMatch(/const kilau = Math\.max\(16, keliling \* KILAU\)/);
    expect(KANVAS).toMatch(/ctx\.setLineDash\(\[kilau, keliling\]\)/);
    expect(KANVAS).toMatch(/ctx\.lineDashOffset = -\(\(fase \+ i \/ jumlahIrisan\) % 1\) \* keliling/);
    /* Bayangan kanvas tetap dilarang pada kilau: hanya reset dan nilai dasar yang boleh. */
    expect(KANVAS).not.toMatch(/shadowBlur = 6/);
    /* Sapuan kilau selalu ditutup: offset dan dash dibersihkan sebelum kotak berikutnya. */
    expect(KANVAS).toMatch(/ctx\.lineDashOffset = 0;\s*\n\s*ctx\.setLineDash\(\[\]\)/);
  });

  it('kedua sisi logam memakai profil pudar yang sama seperti sinar', () => {
    expect(KANVAS).toMatch(/const buatGradien = \(warna: string, puncak: number\) => \{/);
    expect(KANVAS).toMatch(/g\.addColorStop\(1, toRgba\(warna, pinggir\)\)/);
    expect(KANVAS).toMatch(/gradienBaja = buatGradien\(baja, inti \+ 0\.05\)/);
    expect(KANVAS).toMatch(/gradienTeduh = buatGradien\(teduh, inti \* 0\.62\)/);
  });

  it('wadah jadi kolom: kepala di atas, kaki di bawah, panggung yang meregang', () => {
    expect(CSS).toMatch(/\.gallery-app \{[^}]*display: flex;\s*\n\s*flex-direction: column/);
    /* Anak lain tetap selebar isi alaminya supaya halaman kustom yang panjang tidak dipotong. */
    expect(CSS).toMatch(/\.gallery-app > \* \{\s*\n\s*flex: 0 0 auto/);
    expect(CSS).toMatch(/\.scene \{[^}]*--tinggi-rancangan: 560px/);
    expect(CSS).toMatch(/\.scene \{[^}]*flex: 1 1 var\(--tinggi-rancangan\)/);
    expect(CSS).toMatch(/\.scene \{[^}]*height: var\(--tinggi-rancangan\)/);
    expect(CSS).toMatch(/\.scene \{[^}]*min-height: 250px/);
    /* Ponsel harus menimbang terhadap 390px, bukan terhadap angka desktop. */
    expect(CSS).toMatch(/\.scene \{[^}]*--tinggi-rancangan: 390px/);
  });

  it('ring ditimbang dari tinggi panggung yang sebenarnya', () => {
    expect(CSS).toMatch(/transform: scale\(calc\(var\(--orbit-dasar\) \* var\(--panggung, 1\) \* var\(--skala-tinggi, 1\)\)\)\s*\n\s*rotateX/);
    expect(CSS).toMatch(/transform: scale\(calc\(var\(--orbit-dasar\) \* var\(--panggung, 1\) \* var\(--skala-tinggi, 1\)\)\)\s*\n\s*rotateY/);
    expect(TSX).toMatch(/<section ref=\{panggung\} className="scene"/);
    expect(TSX).toMatch(/parseFloat\(getComputedStyle\(el\)\.getPropertyValue\('--tinggi-rancangan'\)\) \|\| 560/);
    /* Ditulis ke elemen, bukan ke state: mengubah ukuran jendela tidak boleh me-render ulang kincin. */
    expect(TSX).toMatch(/el\.style\.setProperty\('--skala-tinggi'/);
    expect(TSX).toMatch(/new ResizeObserver\(ukur\)/);
  });

  it('ruangan: irisan tipis, rel kolom, dan kota kecil di setiap pertemuan', () => {
    /* Pemetaan s harus sama persis dengan bingkai; kalau beda rumus, kotak kecil
       akan meleset dari pertemuan garis dan jaringnya terlihat miring/malas. */
    const pemetaan = [...KANVAS.matchAll(/Math\.pow\(z, 2\.2\) \* 1\.6;/g)].length;
    expect(pemetaan, 'ruangan dan bingkai wajib memakai rumus s yang sama').toBeGreaterThanOrEqual(3);
    expect(KANVAS).toMatch(/ctx\.rect\(vx - \(width \* s\) \/ 2, vy - \(height \* s\) \/ 2, width \* s, height \* s\)/);
    expect(KANVAS).toMatch(/ctx\.lineTo\(vx \+ wx \* JANGKAUAN_REL, vy \+ setengahTinggi \* JANGKAUAN_REL\)/);
    expect(KANVAS).toMatch(/ctx\.lineTo\(vx \+ wx \* JANGKAUAN_REL, vy - setengahTinggi \* JANGKAUAN_REL\)/);
    expect(KANVAS).toMatch(/ctx\.rect\(px - setengah, lantai - setengah, kota, kota\)/);
    expect(KANVAS).toMatch(/ctx\.rect\(px - setengah, langit - setengah, kota, kota\)/);
    /* Kota digambar sekali sebagai satu jalur: fill lalu stroke, bukan ribuan strokeRect. */
    expect(KANVAS).toMatch(/ctx\.fill\(\);\s*\n\s*ctx\.stroke\(\);\s*\n\s*ctx\.globalAlpha = 1;/);
    /* Isi kotak memakai gradien yang sama, bukan warna latar (yang hitam). */
    expect(KANVAS).toMatch(/ctx\.fillStyle = radialGradient \?\? colors\.line;/);
  });

  it('ruangan tetap satu gradien dan berunduk di bawah bingkai', () => {
    /* Disiplin satu gradien: hanya dua pemanggilan createRadialGradient — gradien
       utama dan buatGradien(); lapisan apa pun tidak boleh punya gradien kedua. */
    expect([...KANVAS.matchAll(/createRadialGradient\(/g)].length).toBe(2);
    /* Lapisan ruangan digambar sebelum lingkaran bingkai supaya bingkai tetap di atas. */
    expect(KANVAS.indexOf('Kota kecil')).toBeLessThan(KANVAS.indexOf('Bingkai kedalaman yang bergerak'));
    expect(KANVAS).toMatch(/const jumlahSub = ketat \? 1 : SUB_IRISAN;/);
    expect(KANVAS).toMatch(/const jumlahKolom = ketat \? 4 : KOLOM_KOTA;/);
  });
});

describe('bilah kontrol sisi yang menempel di garis kaki', () => {
  const TSX = readFileSync(join(AKAR, 'src/components/Gallery.tsx'), 'utf8');
  const CSS = readFileSync(join(AKAR, 'src/styles.css'), 'utf8');
  const SET = readFileSync(join(AKAR, 'src/lib/settings.ts'), 'utf8');

  /* Dasar bilah diukur dari kaki yang sebenarnya, bukan angka yang ditulis tangan:
     teks kaki, ukuran font, dan tombol pengelola semua mengubah tingginya. */
  it('tinggi kaki diukur, bukan ditebak', () => {
    expect(TSX).toMatch(/<footer ref=\{kaki\} className="gallery-footer"/);
    expect(TSX).toMatch(/wadah\.style\.setProperty\('--tinggi-kaki', `\$\{el\.offsetHeight\}px`\)/);
    expect(TSX).toMatch(/const ukur = \(\) => wadah\.style\.setProperty\('--tinggi-kaki'/);
    expect(TSX).toMatch(/pengamat\.observe\(el\)/);
    /* Kaki bisa disembunyikan admin: tanpa nol, bilah menggantung di tempat salah. */
    expect(TSX).toMatch(/if \(!el\) \{\s*\n\s*wadah\.style\.setProperty\('--tinggi-kaki', '0px'\)/);
    expect(CSS).toMatch(/\.gallery-app \{[^}]*--tinggi-kaki: 0px/);
  });

  it('bilah dipaku ke tepi kanan dengan dasar tepat di garis kaki', () => {
    expect(CSS).toMatch(/\.kontrol \{[^}]*position: fixed/);
    expect(CSS).toMatch(/\.kontrol \{[^}]*bottom: calc\(var\(--tinggi-kaki\) - var\(--kaki-garis\) \+ 1px\)/);
    /* z-index di atas kaki tempel (14) supaya bilahnya terbaca duduk di atas garis. */
    expect(CSS).toMatch(/\.kontrol \{[^}]*z-index: 15/);
    expect(CSS).toMatch(/\.gallery-app \{[^}]*--kaki-garis: 22px/);
  });

  it('kelompok kontrol ditumpuk vertikal dan tidak lagi mengalir di kolom', () => {
    expect(CSS).toMatch(/\.playback \{[^}]*flex-direction: column/);
    expect(CSS).toMatch(/\.playback \{[^}]*width: var\(--lebar-kontrol\)/);
    expect(CSS).toMatch(/\.playback \{[^}]*margin: 0/);
    /* Sisa geometri lama harus benar-benar hilang, kalau tidak ia menang atas aturan baru. */
    expect(CSS).not.toMatch(/\.playback \{[^}]*margin: 20px auto/);
    expect(CSS).not.toMatch(/\.playback \{[^}]*width: min\(560px/);
    /* Pembatas antar kelompok ikut berbaring dengan kembangnya sendiri, bukan berdiri. */
    expect(CSS).toMatch(/\.control-divider \{[^}]*width: 100%;\s*\n\s*height: 5px/);
    expect(CSS).toMatch(/\.control-divider \{[^}]*mask-image: linear-gradient\(90deg, transparent/);
    expect(CSS).not.toMatch(/\.control-divider \{[^}]*height: 26px/);
  });

  it('tuas show/hide melaporkan dirinya ke pembaca layar', () => {
    expect(TSX).toMatch(/className="kontrol-tutup"/);
    expect(TSX).toMatch(/aria-expanded=\{kontrolBuka\}\s*\n\s*aria-controls="kontrol-sisi"/);
    expect(TSX).toMatch(/id="kontrol-sisi" className="playback"[^>]*inert=\{!kontrolBuka\}/);
    /* `inert` menutup fokus KESELURUHAN bilah saat disembunyikan, bukan hanya tampilannya. */
    expect(TSX).toMatch(/<div className="kontrol" data-buka=\{kontrolBuka \? 'buka' : 'tutup'\}>/);
  });

  it('tutup rail jadi mahkota di atas bilah: selebar rail, tanpa celah, panah ke atas', () => {
    /* Wadah kolom: tutup duduk DI ATAS rail, bukan lagi di sampingnya. */
    expect(CSS).toMatch(/\.kontrol \{[^}]*flex-direction: column;\s*\n\s*align-items: stretch/);
    expect(CSS).not.toMatch(/\.kontrol \{[^}]*gap:/);
    expect(TSX).toMatch(/kontrolBuka \? <ChevronUp className="size-4" \/> : <ChevronDown className="size-4" \/>/);
    /* Mahkota: selebar penuh, pipih, sudut atas membulat, dan tepi bawah terbuka —
       pemisahnya garis atas milik rail, jadi tidak ada celah atau jarak. */
    expect(CSS).toMatch(/\.kontrol-tutup \{\s*\n\s*width: 100%;\s*\n\s*height: 26px/);
    expect(CSS).toMatch(/\.kontrol-tutup \{[^}]*border-radius: 12px 12px 0 0/);
    expect(CSS).toMatch(/\.kontrol-tutup \{[^}]*border-bottom: 0/);
    expect(CSS).not.toMatch(/\.kontrol-tutup \{[^}]*border-right/);
  });

  it('animasi buka/tutup duduk di pembungkus, bukan di panel yang digeser admin', () => {
    /* `letak()` menulis transform inline ke .playback; kalau animasi juga di sana,
       ia kalah dan bilahnya diam total di ponsel maupun desktop. */
    expect(TSX).toMatch(/className="playback"[^>]*style=\{letak\('playback'\)\}/);
    /* Ditutup = kolom tenggelam sebesar badannya: tutup duduk rata di garis kaki,
       bukan mengapung di puncak rail yang tak terlihat (100% - 26px tinggi tutup). */
    expect(CSS).toMatch(/\.kontrol\[data-buka='tutup'\] \{\s*\n\s*transform: translateY\(calc\(100% - 26px\)\)/);
    expect(CSS).not.toMatch(/\.kontrol\[data-buka='tutup'\] \.kontrol-tutup \{/);
    /* Badan rail saat tertutup benar-benar lenyap (bukan cuma pudar), dan saat
       membuka visibility lepas seketika supaya isinya ikut naik dari garis. */
    expect(CSS).toMatch(/\.kontrol\[data-buka='tutup'\] \.playback \{\s*\n\s*opacity: 0;\s*\n\s*visibility: hidden/);
    expect(CSS).toMatch(/\.playback \{[^}]*transition: opacity 0\.55s ease, visibility 0s/);
    expect(CSS).not.toMatch(/--lebar-tuas|--celah-kontrol/);
    expect(CSS).not.toMatch(/\.playback\[data-buka='tutup'\]/);
  });

  it('pilihan pengunjung per perangkat disimpan, bukan di server', () => {
    expect(SET).toMatch(/kontrolSisi\?: boolean/);
    expect(TSX).toMatch(/useState\(awal\.kontrolSisi \?\? true\)/);
    expect(TSX).toMatch(/simpanPreferensi\(\{ kontrolSisi: aktif \}\)/);
  });

  it('isi panggung diberi jarak dari bilah dan petunjuk ikut pindah', () => {
    expect(TSX).toMatch(/<main ref=\{ruang\}[^>]*data-kontrol=\{kontrolBuka \? 'buka' : 'tutup'\}/);
    expect(CSS).toMatch(/\[data-kontrol='buka'\] \.scene-bottom \{[^}]*calc\(8% \+ var\(--lebar-kontrol\)\)/);
    expect(CSS).toMatch(/\[data-kontrol='buka'\] \.stage-petunjuk \{\s*\n\s*right: auto;\s*\n\s*left: 3%/);
  });

  it('di ponsel bilah disempitkan tanpa meninggalkan geometri lama', () => {
    const ponsel = CSS.slice(CSS.indexOf('@media (max-width: 640px)'));
    expect(ponsel).toMatch(/--lebar-kontrol: 104px/);
    expect(CSS).not.toMatch(/\.speed-control \{[^}]*width: 104px/);
    expect(CSS).not.toMatch(/\.playback \{[^}]*margin-top: 12px/);
  });
});

describe('perlambatan hover dan pemasangan aplikasi', () => {
  it('faktor tidak berubah tanpa delta dan bergerak bertahap ke sasaran', () => {
    expect(easeFaktor(1, FAKTOR_KURSI, 0)).toBe(1);
    const sekali = easeFaktor(1, FAKTOR_KURSI, 1 / 60);
    expect(sekali).toBeLessThan(1);
    expect(sekali).toBeGreaterThan(FAKTOR_KURSI + 0.5);
  });

  it('faktor mencapai sasaran setelah cukup waktu, tanpa melompat', () => {
    let f = 1;
    for (let i = 0; i < 200; i++) f = easeFaktor(f, FAKTOR_KURSI, 1 / 60);
    expect(f).toBe(FAKTOR_KURSI);
    expect(easeFaktor(FAKTOR_KURSI, 1, 1 / 60)).toBeLessThan(0.3);
  });

  it('delta waktu negatif tidak memundurkan faktor', () => {
    expect(easeFaktor(0.5, 1, -2)).toBe(0.5);
  });

  it('faktor menurunkan langkah putaran sebanding', () => {
    expect(advanceRotation(90, 0.05, 2, 'right', 0)).toBe(90);
    expect(advanceRotation(0, 0.05, 1, 'right', 0.5)).toBeCloseTo(advanceRotation(0, 0.05, 1, 'right') * 0.5, 4);
    expect(advanceRotation(0, 0.05, 1, 'right')).toBeCloseTo(advanceRotation(0, 0.05, 1, 'right', 1), 4);
  });

  it('peranti dikenali dari user agent', () => {
    expect(kenaliPeranti('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1', 5)).toBe('ios');
    expect(kenaliPeranti('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15', 5)).toBe('ios');
    expect(kenaliPeranti('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile Safari/537.36', 5)).toBe('android');
    expect(kenaliPeranti('Mozilla/5.0 (Windows NT 10.0; Win64) Chrome/120 Safari/537.36', 0)).toBe('chrome');
    expect(kenaliPeranti('Mozilla/5.0 (Windows NT 10.0; rv:128.0) Gecko/20100101 Firefox/128.0', 0)).toBe('firefox');
    expect(kenaliPeranti('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Version/17.4 Safari/605.1.15', 0)).toBe('safari');
    expect(dalamWebview('Mozilla/5.0 (Linux; Android 14; wv) Chrome/120')).toBe(true);
    expect(dalamWebview('Mozilla/5.0 (Windows NT 10.0; Win64) Chrome/120 Safari/537.36')).toBe(false);
  });

  it('setiap peranti punya petunjuk pemasangan', () => {
    for (const peranti of ['ios', 'android', 'chrome', 'safari', 'firefox', 'lain'] as const) {
      expect(langkahPemasangan(peranti).length, peranti).toBeGreaterThan(0);
    }
  });
});

describe('alamat konsol', () => {
  it('hanya /ceopusat dan /ceopusat/ yang dialihkan dari galeri', () => {
    expect(ruteKonsol('/ceopusat/')).toBe(true);
    expect(ruteKonsol('/ceopusat')).toBe(true);
    expect(ruteKonsol('/')).toBe(false);
    expect(ruteKonsol('/portofolio.html')).toBe(false);
    expect(ruteKonsol('/ceopusat/gerak')).toBe(false);
    expect(ruteKonsol('/situs/ceopusat/')).toBe(false);
  });
});

describe('halaman buatan pengelola', () => {
  it('menurunkan slug dari nama menu', () => {
    expect(slugBersih('Tentang Kami')).toBe('tentang-kami');
    expect(slugBersih('  Kontak  ')).toBe('kontak');
    expect(slugBersih('Layanan & Harga')).toBe('layanan-harga');
    expect(slugBersih('Áksèn Terkùnci')).toBe('aksen-terkunci');
    expect(slugBersih('!!!')).toBe('halaman');
    expect(slugBersih('x'.repeat(60))).toHaveLength(40);
  });

  it('tiga baris per halaman dan tidak bentrok dengan bagian bawaan', () => {
    expect(kunciHal('tentang')).toBe('hal:tentang');
    expect(kunciJudul('tentang')).toBe('hal:tentang:judul');
    expect(kunciIsi('tentang')).toBe('hal:tentang:isi');
    expect(adalahHal('hal:tentang')).toBe(true);
    expect(adalahHal('introTitle')).toBe(false);
    expect(ruteHal('tentang')).toBe('#/hal/tentang');
    // Tombol "Buka" di konsol harus keluar dari dokumen konsol, bukan membuka konsol itu sendiri.
    expect(tautanHal('tentang')).toBe('/#/hal/tentang');
  });

  it('slug unik menambah akhiran, bukan menimpa halaman lama', () => {
    const content = kontenBawaan();
    expect(slugUnik(content, 'Tentang')).toBe('tentang');
    content.menus[kunciHal('tentang')] = { label: 'Tentang', en: '', hint: '', on: true, link: '', adminOnly: false };
    expect(slugUnik(content, 'Tentang')).toBe('tentang-2');
    content.menus[kunciHal('tentang-2')] = { label: 'Tentang', en: '', hint: '', on: true, link: '', adminOnly: false };
    expect(slugUnik(content, 'Tentang')).toBe('tentang-3');
  });

  it('daftar halaman hanya melihat halaman, bukan baris judul dan isinya', () => {
    const content = kontenBawaan();
    expect(daftarHalaman(content)).toEqual([]);
    content.menus[kunciHal('tentang')] = { label: 'Tentang', en: '', hint: '', on: true, link: '', adminOnly: false };
    content.texts[kunciJudul('tentang')] = { label: 'Judul', text: 'Tentang Kami', en: '', color: '', font: '', visible: true };
    content.texts[kunciIsi('tentang')] = { label: 'Isi', text: 'Halo', en: '', color: '', font: '', visible: true };
    const daftar = daftarHalaman(content);
    expect(daftar).toHaveLength(1);
    expect(daftar[0].slug).toBe('tentang');
    expect(daftar[0].judul.text).toBe('Tentang Kami');
    expect(daftar[0].isi.text).toBe('Halo');
  });

  it('urutan baris database yang dibaca ulang mengikuti position, bukan bawaan', () => {
    const bawaan = Object.keys(kontenBawaan().menus);
    const terbalik = [...bawaan].reverse();
    const hasil = gabung([], terbalik.map(k => ({ key: k, label: k, hint: '', enabled: true, position: 1 })));
    expect(Object.keys(hasil.menus).slice(0, terbalik.length)).toEqual(terbalik);
    // Halaman baru menempel di belakang baris bawaan, tidak menyisip di tengah.
    const dua = gabung([], [
      { key: 'hal:satu', label: 'Satu', hint: '', enabled: true, position: 1 },
      { key: bawaan[0], label: bawaan[0], hint: '', enabled: true, position: 2 },
    ]);
    expect(Object.keys(dua.menus)[0]).toBe('hal:satu');
    expect(Object.keys(dua.menus)[1]).toBe(bawaan[0]);
  });

  it('baris asing hanya diterima bila bermula hal:', () => {
    const hasil = gabung(
      [
        { key: 'hal:baru:judul', label: 'Judul', body: 'Baru', color: '', font: '', visible: true, position: 1 },
        { key: 'entriLama', label: 'Asing', body: 'buang', color: '', font: '', visible: true, position: 2 },
      ],
      [
        { key: 'hal:baru', label: 'Baru', hint: '', enabled: true, position: 1 },
        { key: 'menuLama', label: 'Asing', hint: '', enabled: false, position: 2 },
      ],
    );
    expect(hasil.texts['hal:baru:judul'].text).toBe('Baru');
    expect(hasil.texts.entriLama).toBeUndefined();
    expect(hasil.menus['hal:baru'].label).toBe('Baru');
    expect(hasil.menus.menuLama).toBeUndefined();
  });
});

describe('gambar contoh untuk bingkai yang belum diisi foto', () => {
  it('data-URI SVG, corak tetap untuk nomor yang sama', () => {
    expect(contohSlot(4)).toBe(contohSlot(4));
    expect(contohSlot(4).startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(contohSlot(4))).toContain('CONTOH');
  });

  it('dua belas bingkai berturut-turut tidak ada yang kembar', () => {
    expect(new Set(Array.from({ length: 12 }, (_, i) => contohSlot(i + 1))).size).toBe(12);
  });

  it('nomor di luar rentang tidak menghasilkan SVG rusak', () => {
    for (const svg of [contohSlot(0), contohSlot(-3), contohSlot(24)]) {
      const isi = decodeURIComponent(svg);
      expect(isi).toContain('<svg xmlns=');
      expect(isi).toContain('</svg>');
      expect(isi).not.toContain('NaN');
      expect(isi).not.toContain('undefined');
    }
  });

  it('contoh teks selalu berpasangan dan menandai dirinya sebagai contoh', () => {
    for (const n of [1, 4, 7, 11, 0, -2]) {
      const t = contohTeks(n);
      expect(t.judul.length).toBeGreaterThan(4);
      expect(t.deskripsi).toContain('contoh teks');
    }
    expect(contohTeks(1).judul).toBe(contohTeks(7).judul);
    expect(contohTeks(1).judul).not.toBe(contohTeks(2).judul);
  });
});

describe('gradasi koridor yang dapat disetel dari konsol', () => {
  it('pakai bawaan bila kolom migrasi 0007 belum ada', () => {
    const tanpa = gabung([], [], null, { id: 1, speed: 1 }, null, []);
    expect(tanpa.motion.corridorCorePct).toBe(DEFAULT_MOTION.corridorCorePct);
    expect(tanpa.motion.corridorFadePct).toBe(DEFAULT_MOTION.corridorFadePct);
    expect(tanpa.motion.corridorEdgePct).toBe(DEFAULT_MOTION.corridorEdgePct);
  });

  it('membaca angka dari baris site_motion dan mengikatnya ke rentang', () => {
    const tersimpan = gabung([], [], null, {
      corridor_core_pct: 80,
      corridor_fade_pct: 40,
      corridor_edge_pct: 5,
    }, null, []);
    expect(tersimpan.motion.corridorCorePct).toBe(80);
    expect(tersimpan.motion.corridorFadePct).toBe(40);
    expect(tersimpan.motion.corridorEdgePct).toBe(5);

    const liar = gabung([], [], null, {
      corridor_core_pct: 400,
      corridor_fade_pct: -12,
      corridor_edge_pct: 'tujuh',
    }, null, []);
    expect(liar.motion.corridorCorePct).toBe(100);
    expect(liar.motion.corridorFadePct).toBe(0);
    expect(liar.motion.corridorEdgePct).toBe(DEFAULT_MOTION.corridorEdgePct);
  });
});

describe('kontak yang disunting dari panel Metadata', () => {
  it('nomor WhatsApp dinormalkan ke digit berkode negara', () => {
    expect(nomorWa('+62 812-3456-7890')).toBe('6281234567890');
    expect(nomorWa('0812 3456 7890')).toBe('6281234567890');
    expect(nomorWa('6281234567890')).toBe('6281234567890');
    expect(nomorWa(6281234567890)).toBe('6281234567890');
    expect(nomorWa('kosong').length).toBe(0);
    expect(nomorWa('12345')).toBe('');
    expect(nomorWa('6281234567890123456')).toBe('');
    expect(nomorWa(null)).toBe('');
    // Yang bukan angka tidak pernah ikut ke href.
    expect(nomorWa('0812 3456 7890"><script>')).toBe('6281234567890');
  });

  it('hanya alamat yang benar-benar sah yang lolos ke mailto', () => {
    expect(surel('  Nama@Domain.COM ')).toBe('nama@domain.com');
    expect(surel('mailto:nama@domain.com')).toBe('nama@domain.com');
    expect(surel('nama@sub.domain.co.id')).toBe('nama@sub.domain.co.id');
    expect(surel('nama@domain')).toBe('');
    expect(surel('bukan email')).toBe('');
    expect(surel('a@b.co?id=1')).toBe('');
    expect(surel(undefined)).toBe('');
  });

  it('pesan bawaan tombol dipertahankan saat href ditimpa', () => {
    expect(sisaKueri('https://wa.me/628xxxxxxxxxx?text=Halo%2C%20saya')).toBe('?text=Halo%2C%20saya');
    expect(sisaKueri('https://wa.me/628xxxxxxxxxx')).toBe('');
    expect(sisaKueri('mailto:a@b.com?subject=X')).toBe('?subject=X');
  });

  it('baris site_info dinormalkan, dan nilai asing berarti kosong', () => {
    const diisi = gabung([], [], null, null, { whatsapp: '0812-3456-7890', email: 'MAIL@Contoh.COM' });
    expect(diisi.info.whatsapp).toBe('6281234567890');
    expect(diisi.info.email).toBe('mail@contoh.com');
    const asing = gabung([], [], null, null, { whatsapp: 'xxx', email: 'aaa' });
    expect(asing.info.whatsapp).toBe('');
    expect(asing.info.email).toBe('');
    const tanpa = gabung([], [], null, null, null);
    expect(tanpa.info.whatsapp).toBe('');
    expect(tanpa.info.email).toBe('');
  });
});

describe('tautan luar dari baris taut:', () => {
  it('hanya alamat bers bentuk sah yang diterima', () => {
    expect(tautanAman('https://pamong-c6vh82w25x7.qoder.website')).toBe('https://pamong-c6vh82w25x7.qoder.website');
    expect(tautanAman('/ceopusat/')).toBe('/ceopusat/');
    expect(tautanAman('#/hal/tentang')).toBe('#/hal/tentang');
    expect(tautanAman('')).toBe('');
    expect(tautanAman('   ')).toBe('');
    // Skema berbahaya dan tipuan pemutus atribut.
    expect(tautanAman('javascript:alert(1)')).toBe('');
    expect(tautanAman('data:text/html,<h1>x</h1>')).toBe('');
    expect(tautanAman('http://tanpa-https.com')).toBe('');
    expect(tautanAman('HTTPS://huruf-besar.com')).toBe('');
    expect(tautanAman('https://a.co" onmouseover="b()')).toBe('');
    expect(tautanAman('https://a.co/spasi akhir')).toBe('');
    // `//host` adalah protokol-relatif: keluar dari situs ini.
    expect(tautanAman('//evil.com/x')).toBe('');
    expect(tautanAman('https://a.co' + 'x'.repeat(500))).toBe('');
  });

  it('gabung menerima baris taut:, menolak kunci asing, dan memulihkan kolom yang belum ada', () => {
    const hasil = gabung([], [
      { key: 'taut:administrasi', label: 'Sistem Administrasi', hint: 'Nexora', enabled: true, position: 31, tautan: 'https://pamong-c6vh82w25x7.qoder.website', hanya_admin: false },
      { key: 'taut:konsol', label: 'Konsol Kelola', hint: '', enabled: true, position: 34, tautan: '/ceopusat/', hanya_admin: true },
      { key: 'bagian-lain', label: 'Asing', hint: '', enabled: true, position: 35, tautan: 'https://asing.co' },
    ]);
    expect(adalahTaut('taut:konsol')).toBe(true);
    expect(hasil.menus['taut:konsol']?.link).toBe('/ceopusat/');
    expect(hasil.menus['taut:konsol']?.adminOnly).toBe(true);
    // Tabel yang belum dimigrasi: kolom tidak ada, baris tetap terbaca tapi tanpa alamat.
    expect(hasil.menus['taut:administrasi']?.link).toBe('https://pamong-c6vh82w25x7.qoder.website');
    const tanpaKolom = gabung([], [{ key: 'taut:toko', label: 'Toko', hint: '', enabled: true, position: 1 }]);
    expect(tanpaKolom.menus['taut:toko']?.link).toBe('');
    // Kunci yang bukan bawaan, bukan `hal:`, bukan `taut:` tetap ditolak.
    expect(hasil.menus['bagian-lain']).toBeUndefined();
  });

  it('baris taut: tidak pernah masuk bilah galeri, tetapi tetap utuh di daftar konsol', () => {
    const hasil = gabung([], [
      { key: 'taut:administrasi', label: 'Sistem Administrasi', hint: 'Nexora', enabled: true, position: 1, tautan: 'https://pamong-c6vh82w25x7.qoder.website', hanya_admin: false },
      { key: 'taut:konsol', label: 'Konsol Kelola', hint: '', enabled: true, position: 2, tautan: '/ceopusat/', hanya_admin: true },
      { key: 'taut:mati', label: 'Mati', hint: '', enabled: false, position: 3, tautan: 'https://mati.co', hanya_admin: false },
      { key: 'taut:kosong', label: 'Tanpa alamat', hint: '', enabled: true, position: 4, tautan: '', hanya_admin: false },
      { key: 'hal:tentang', label: 'Tentang', hint: '', enabled: true, position: 5 },
    ]);
    // Bilah atas galeri hanya merender halaman `hal:` — alamat luar tidak muncul di depan.
    expect(daftarHalaman(hasil).map(h => h.slug)).toEqual(['tentang']);
    // Daftar konsol menampilkan semua baris `taut:` apa adanya, mati maupun hidup.
    expect(Object.keys(hasil.menus).filter(adalahTaut)).toEqual(['taut:administrasi', 'taut:konsol', 'taut:mati', 'taut:kosong']);
    expect(hasil.menus['taut:administrasi']?.link).toBe('https://pamong-c6vh82w25x7.qoder.website');
    expect(hasil.menus['taut:administrasi']?.hint).toBe('Nexora');
    expect(hasil.menus['taut:konsol']?.adminOnly).toBe(true);
    expect(hasil.menus['taut:mati']?.on).toBe(false);
    // Tidak ada baris `taut:` sama sekali → daftar kosong, bukan error.
    expect(Object.keys(kontenBawaan().menus).filter(adalahTaut)).toEqual([]);
  });

  it('kunci tautan memakai slug unik dan tidak menimpa baris yang sudah ada', () => {
    const hasil = gabung([], [{ key: 'taut:toko', label: 'Toko', hint: '', enabled: true, position: 1, tautan: 'https://toko.co' }]);
    expect(kunciTaut('toko')).toBe('taut:toko');
    expect(slugTautUnik(hasil, 'Toko')).toBe('toko-2');
    expect(slugTautUnik(kontenBawaan(), 'Sistem Administrasi')).toBe('sistem-administrasi');
  });
});

describe('tautan judul pada kartu galeri', () => {
  const kartu = (sebagian: Partial<GalleryItem>): GalleryItem => ({
    id: 'x',
    title: 'Deconstruction Store',
    description: '',
    title_en: '',
    description_en: '',
    image_path: null,
    position: 1,
    image_url: '/karya/deconstruction-store.png',
    image_ref: '/karya/deconstruction-store.png',
    link_url: null,
    detail_urls: [],
    ...sebagian,
  });

  it('hanya kartu berfoto dan beralamat sah yang judulnya menjadi tautan', () => {
    expect(tautanJudul(kartu({ link_url: 'https://deconstruction-store-c6vh82w25x7.qoder.website/' })))
      .toBe('https://deconstruction-store-c6vh82w25x7.qoder.website/');
    expect(tautanJudul(kartu({ link_url: '/portofolio.html' }))).toBe('/portofolio.html');
    // Kolom kosong atau belum dimigrasi: judul tetap teks biasa, bukan href kosong.
    expect(tautanJudul(kartu({}))).toBe('');
    expect(tautanJudul(kartu({ link_url: '' }))).toBe('');
    expect(tautanJudul(kartu({ link_url: undefined as unknown as string }))).toBe('');
  });

  it('bingkai contoh tidak pernah menautkan judulnya, meski kolomnya terisi', () => {
    expect(tautanJudul(kartu({ image_url: null, link_url: 'https://situs-asing.co/' }))).toBe('');
    expect(demoSlots(8).every(i => tautanJudul(i) === '')).toBe(true);
  });

  it('alamat berbahaya gugur sebelum menyentuh href', () => {
    expect(tautanJudul(kartu({ link_url: 'javascript:alert(1)' }))).toBe('');
    expect(tautanJudul(kartu({ link_url: 'data:text/html,<h1>x</h1>' }))).toBe('');
    expect(tautanJudul(kartu({ link_url: '//evil.com/x' }))).toBe('');
    expect(tautanJudul(kartu({ link_url: 'http://tanpa-https.co' }))).toBe('');
    expect(tautanJudul(kartu({ link_url: 'https://a.co" onmouseover="b()' }))).toBe('');
  });
});

describe('daftar karya yang ditulis lewat migrasi dan halaman portofolio', () => {
  const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh'];

  it('link_url yang ditulis migrasi lolos pagar yang sama dengan konsol', () => {
    const folder = join(AKAR, 'supabase/migrations');
    const alamat = readdirSync(folder)
      .filter(nama => nama.endsWith('.sql'))
      .flatMap(nama => [...readFileSync(join(folder, nama), 'utf8').matchAll(/link_url\s*=\s*'([^']+)'/g)].map(m => m[1]));
    expect(alamat.length).toBeGreaterThan(0);
    for (const a of alamat) expect(tautanAman(a)).toBe(a);
  });

  it('jumlah karya yang disebut di portofolio.html cocok dengan kartu yang terpasang', () => {
    const html = readFileSync(join(AKAR, 'portofolio.html'), 'utf8');
    const jumlah = (html.match(/<article class="lp-item">/g) ?? []).length;
    const kata = KATA[jumlah];
    const awal = kata[0].toUpperCase() + kata.slice(1);
    expect(jumlah).toBeGreaterThan(0);
    expect(html).toContain(`"numberOfItems": ${jumlah},`);
    expect(html).toContain(`Lihat ${jumlah} karya online`);
    expect(html).toContain(`${jumlah} situs dapat dibuka tanpa akun`);
    expect(html).toContain(`<h2>${awal} yang sudah tayang</h2>`);
    expect(html).toContain(`${awal} karya bisa dibuka langsung`);
    expect(html).toContain(`${awal} karya terbuka tanpa akun`);
  });

  it('setiap gambar kartu portofolio benar-benar ada di bundel', () => {
    const html = readFileSync(join(AKAR, 'portofolio.html'), 'utf8');
    const gambar = [...html.matchAll(/src="(\/karya\/[^"]+)"/g)].map(m => m[1]);
    expect(gambar.length).toBeGreaterThan(0);
    for (const g of gambar) expect(existsSync(join(AKAR, 'public', g)), g).toBe(true);
  });

  it('sumber WebP portofolio menunjuk ke berkas yang ikut terkirim', () => {
    const html = readFileSync(join(AKAR, 'portofolio.html'), 'utf8');
    const webp = [...html.matchAll(/<source type="image\/webp" srcset="(\/karya\/[^"]+\.webp)" \/>/g)].map(m => m[1]);
    /* Enam kartu: jumlah ini naik hanya bila ada karya baru yang memang dibidik kameranya. */
    expect(webp).toHaveLength(6);
    for (const g of webp) {
      expect(existsSync(join(AKAR, 'public', g)), g).toBe(true);
      /* PNG-nya harus tetap ada — itu satu-satunya jalan bagi peramban tanpa WebP. */
      expect(existsSync(join(AKAR, 'public', g.replace(/\.webp$/, '.png'))), g).toBe(true);
    }
  });
});

describe('pasangan WebP untuk gambar kartu', () => {
  it('hanya berkas PNG di folder /karya yang diberi kembaran', () => {
    expect(gambarWebp('/karya/galeri-3d.png')).toBe('/karya/galeri-3d.webp');
    expect(gambarWebp('/karya/HARVEST-DAYS.PNG')).toBe('/karya/HARVEST-DAYS.webp');
  });

  it('merek, og:image, alamat luar, dan bingkai contoh tidak ditulis ulang', () => {
    /* Data-URI contohSlot() adalah SVG: '/karya' tidak pernah muncul di depannya, jadi
       pagar ini yang menjaga agar tidak ada alamat yang dikarang-karang. */
    expect(gambarWebp('/logo.png')).toBeNull();
    expect(gambarWebp('/og-image.png')).toBeNull();
    expect(gambarWebp('https://cdn.example.com/karya/a.png')).toBeNull();
    expect(gambarWebp('/karya/harvest-days.jpg')).toBeNull();
    expect(gambarWebp('/karya/galeri-3d.png?v=2')).toBeNull();
    expect(gambarWebp('/karyax/a.png')).toBeNull();
    expect(gambarWebp('data:image/svg+xml;utf8,<svg/>')).toBeNull();
    expect(gambarWebp('')).toBeNull();
    expect(gambarWebp(null)).toBeNull();
    expect(gambarWebp(undefined)).toBeNull();
  });

  it('setiap PNG public/karya punya WebP yang lebih kecil', () => {
    const folder = join(AKAR, 'public', 'karya');
    const png = readdirSync(folder).filter(nama => nama.toLowerCase().endsWith('.png'));
    expect(png.length).toBeGreaterThan(0);
    for (const nama of png) {
      const kembar = join(folder, nama.replace(/\.png$/i, '.webp'));
      expect(existsSync(kembar), nama).toBe(true);
      const bytesPng = statSync(join(folder, nama)).size;
      const bytesWebp = statSync(kembar).size;
      /* Bila WebP justru lebih besar, sumbernya merugikan — lebih baik PNG dipakai langsung. */
      expect(bytesWebp, nama).toBeLessThan(bytesPng);
    }
  });

  it('penembang WebP tidak membaca berkas rahasia dan hanya memakai ffmpeg', () => {
    const skrip = readFileSync(join(AKAR, 'tools/webp.cjs'), 'utf8');
    expect(skrip).not.toMatch(/\.env/i);
    expect(skrip).toContain('spawnSync');
    expect(skrip).toContain('libwebp');
    /* Tanpa cangkang: nama berkas karya boleh berisi spasi, tidak boleh ikut tereksekusi. */
    expect(skrip).not.toMatch(/shell:\s*true/);
    const skripPaket = JSON.parse(readFileSync(join(AKAR, 'package.json'), 'utf8'));
    expect(skripPaket.scripts.webp).toBe('node tools/webp.cjs');
  });
});

describe('gambar detail pada layar penuh', () => {
  const GALAT = /^(\/[^/]|https:\/\/)/;

  it('daftar gambar selalu dimulai dari gambar utama dan berhenti di tujuh', () => {
    expect(daftarGambar({ image_url: '', detail_urls: ['/a.png'] })).toEqual([]);
    expect(daftarGambar({ image_url: '/utama.png', detail_urls: [] })).toEqual(['/utama.png']);
    expect(daftarGambar({ image_url: '/utama.png', detail_urls: ['/d1.png', '/d2.png'] })).toEqual([
      '/utama.png',
      '/d1.png',
      '/d2.png',
    ]);
    // Tujuh alamat masuk: pagar yang sama dipakai panel konsol dan basis data.
    const banyak = Array.from({ length: 9 }, (_, i) => `/d${i}.png`);
    expect(daftarGambar({ image_url: '/utama.png', detail_urls: banyak })).toHaveLength(MAX_DETAIL + 1);
    expect(MAX_DETAIL).toBe(6);
  });

  it('kolom yang belum dimigrasi tidak membuat layar penuh rusak', () => {
    expect(daftarGambar({ image_url: '/utama.png' })).toEqual(['/utama.png']);
    expect(daftarGambar({ image_url: '/utama.png', detail_urls: ['', null as unknown as string] })).toEqual(['/utama.png']);
  });

  it('alamat detail yang ditulis migrasi lolos pagar yang sama dengan panel', () => {
    const folder = join(AKAR, 'supabase/migrations');
    const array = readdirSync(folder)
      .filter(nama => nama.endsWith('.sql'))
      .flatMap(nama => [...readFileSync(join(folder, nama), 'utf8').matchAll(/detail_urls\s*=\s*'\{([^}]*)\}'/g)].map(m => m[1]));
    expect(array.length).toBeGreaterThan(0);
    for (const isi of array) {
      const alamat = isi.split(',').filter(Boolean);
      expect(alamat.length).toBeLessThanOrEqual(MAX_DETAIL);
      for (const a of alamat) {
        expect(GALAT.test(a), a).toBe(true);
        expect(/[\s"'<>\\]/.test(a), a).toBe(false);
      }
    }
  });

  it('gambar utama yang disebut migrasi dikarsip di muka, gambar detail cukup ada di bundel', () => {
    const folder = join(AKAR, 'supabase/migrations');
    const sw = readFileSync(join(AKAR, 'public/sw.js'), 'utf8');
    const sql = readdirSync(folder)
      .filter(nama => nama.endsWith('.sql'))
      .map(nama => readFileSync(join(folder, nama), 'utf8'))
      .join('\n');
    // Gambar detail hanya diminta saat pengunjung membuka layar penuh, jadi ia dilayani
    // saat berjalan dan diambil alih oleh cache runtime sw.js — tidak perlu diunduh di muka.
    const detail = new Set(
      [...sql.matchAll(/detail_urls\s*=\s*'\{([^}]*)\}'/g)].flatMap(m => m[1].split(',').filter(Boolean)),
    );
    const alamat = [...sql.matchAll(/'(\/karya\/[^']+)'/g)].map(m => m[1]);
    expect(alamat.length).toBeGreaterThan(0);
    for (const a of new Set(alamat)) {
      expect(existsSync(join(AKAR, 'public', a)), a).toBe(true);
      if (detail.has(a)) continue;
      /* Yang dibayar di muka adalah kembaran WebP-nya: `<picture>` memang meminta berkas
         itu lebih dulu, jadi PNG hanya turun tangan di peramban tanpa WebP. */
      const dikarsip = a.replace(/\.png$/i, '.webp');
      expect(sw.includes(`'${dikarsip}'`) || sw.includes(`'${a}'`), `${a} belum ada di INTI public/sw.js`).toBe(true);
    }
    // INTI diunduh saat instalasi service worker, jadi bobotnya harus tetap masuk akal
    // untuk jaringan ponsel: hanya gambar utama kartu yang boleh dibayar di muka.
    const inti = [...sw.matchAll(/'(\/karya\/[^']+)'/g)].map(m => m[1]);
    expect(inti.length).toBeGreaterThan(0);
    let bobot = 0;
    for (const a of inti) {
      const berkas = join(AKAR, 'public', a);
      expect(existsSync(berkas), a).toBe(true);
      bobot += statSync(berkas).size;
    }
    /* Batas lama 3 MB dipakai PNG; WebP membawa sebelas kartu ke bawah 400 KB. */
    expect(bobot).toBeLessThan(400 * 1024);
  });

  it('sepuluh kartu terakhir di kincin punya lebih dari satu gambar', () => {
    const sql = readFileSync(join(AKAR, 'supabase/migrations/0016_karya_lengkap.sql'), 'utf8');
    const blok = [...sql.matchAll(/update public\.gallery_items set([\s\S]*?)where position = (\d+);/g)];
    expect(blok.length).toBe(10);
    const posisi = new Set<number>();
    for (const [, badan, p] of blok) {
      posisi.add(Number(p));
      const array = badan.match(/detail_urls = '\{([^}]*)\}'/);
      expect(array, `posisi ${p} tidak menambah gambar detail`).not.toBeNull();
      const isi = array![1].split(',').filter(Boolean);
      expect(isi.length, `posisi ${p}`).toBeGreaterThan(0);
      expect(isi.length).toBeLessThanOrEqual(MAX_DETAIL);
      /* gambar utama + minimal satu detail = layar penuh menampilkan lebih dari satu gambar */
      expect(daftarGambar({ image_url: '/a.png', detail_urls: isi }).length).toBeGreaterThan(1);
    }
    expect([...posisi].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(sql).toMatch(/delete from public\.gallery_items where position > 10;/);
  });

  it('pagar basis data memakai batas enam yang sama dengan kode', () => {
    const sql = readFileSync(join(AKAR, 'supabase/migrations/0014_detail_galeri.sql'), 'utf8');
    expect(sql).toMatch(/array_length\(\s*urls,\s*1\s*\),\s*0\s*\)\s*<=\s*6/);
    // CHECK tidak boleh berisi subqueries, jadi validasinya fungsi immutable yang diberi hak execute.
    expect(sql).toMatch(/language sql\s+immutable/i);
    expect(sql).toMatch(/grant execute on function public\.gallery_detail_urls_aman\(text\[\]\) to [^;]*service_role/i);
  });
});

describe('dua bahasa dengan bawaan Indonesia', () => {
  const TSX = readFileSync(join(AKAR, 'src/components/Gallery.tsx'), 'utf8');
  const SET = readFileSync(join(AKAR, 'src/lib/settings.ts'), 'utf8');
  const BAHASA = readFileSync(join(AKAR, 'src/lib/bahasa.ts'), 'utf8');
  const GALERI = readFileSync(join(AKAR, 'src/lib/gallery.ts'), 'utf8');
  const CONTOH = readFileSync(join(AKAR, 'src/lib/contoh.ts'), 'utf8');
  const KONSOLE = readFileSync(join(AKAR, 'src/admin/panels/konten.tsx'), 'utf8');
  const PUSTAKA = readFileSync(join(AKAR, 'src/admin/panels/pustaka.tsx'), 'utf8');
  const MIGRASI = readFileSync(join(AKAR, 'supabase/migrations/0019_terjemahan_inggris.sql'), 'utf8');

  it('sakelar bahasa di bilah atas memakai pill dua tombol', () => {
    expect(TSX).toMatch(/const \[bahasa, pilihBahasa\] = pakaiBahasa\(\)/);
    expect(TSX).toMatch(/<div className="pilih-bahasa" role="group" aria-label=\{LABEL_BAHASA\}>/);
    /* Ganti bahasa ikut dihitung sebagai kunjungan, jadi bodinya dua pernyataan:
       yang diuji tetap pill dua tombol dengan tulisan kamus, bukan isi penanganannya. */
    expect(TSX).toMatch(/data-aktif=\{bahasa === 'id'\} aria-pressed=\{bahasa === 'id'\} onClick=\{\(\) => \{ jejakAksi\('bahasa'\); pilihBahasa\('id'\); \}\}>\s*\n\s*ID\s*\n\s*<\/button>/);
    expect(TSX).toMatch(/data-aktif=\{bahasa === 'en'\} aria-pressed=\{bahasa === 'en'\} onClick=\{\(\) => \{ jejakAksi\('bahasa'\); pilihBahasa\('en'\); \}\}>\s*\n\s*EN\s*\n\s*<\/button>/);
  });

  it('teks bawaan diterjemahkan kamus, tulisan pengelola pakai kolom en', () => {
    /* Kalimat bawaan yang belum disunting admin boleh diterjemahkan kamus. */
    expect(TSX).toMatch(/terjemahTeks\(key, setelan\.text, DEFAULT_SETTINGS\.texts\[key\]\.text\)/);
    /* Meta OG ikut bahasa pilihan. */
    expect(TSX).toMatch(/terjemahInfo\(next\.info, DEFAULT_INFO\)/);
    /* Tulisan admin hanya ganti kalau kolom en diisi; kosong berarti tetap Indonesia. */
    expect(TSX).toMatch(/setelan\.en\.trim\(\) \|\| terjemahTeks/);
    expect(TSX).toMatch(/item\.title_en\.trim\(\) \|\| item\.title/);
    expect(TSX).toMatch(/h\.menu\.en\.trim\(\) \|\| h\.menu\.label/);
  });

  it('modul bahasa menyimpan pilihan dan melayani kode non-React', () => {
    expect(BAHASA).toMatch(/type Bahasa = 'id' \| 'en'/);
    expect(BAHASA).toMatch(/export function bahasaAktif\(\)/);
    expect(BAHASA).toMatch(/useSyncExternalStore/);
    /* Kamus adalah pasangan [Indonesia, Inggris]; bahasa menentukan sisinya. */
    expect(BAHASA).toMatch(/bahasa === 'en' \? KAMUS\[kunci\]\[1\] : KAMUS\[kunci\]\[0\]/);
    expect(BAHASA).toMatch(/document\.documentElement\.lang/);
  });

  it('kolom Inggris dibaca terpisah dan disimpan batch terjemahan', () => {
    expect(SET).toMatch(/select\('key,body_en'\)/);
    expect(SET).toMatch(/select\('key,label_en'\)/);
    expect(SET).toMatch(/body_en: next\.texts\[key\]\.en/);
    expect(SET).toMatch(/label_en: next\.menus\[key\]\.en/);
    expect(SET).toMatch(/Preferensi[\s\S]*?bahasa\?: 'id' \| 'en'/);
  });

  it('katalog gambar membawa judul dan deskripsi Inggris', () => {
    expect(GALERI).toMatch(/title_en: typeof item\.title_en === 'string' \? item\.title_en : ''/);
    expect(GALERI).toMatch(/title_en: draft\.titleEn\.trim\(\)/);
    expect(CONTOH).toMatch(/TEKS_EN: \[string, string\]\[\]/);
  });

  it('konsol memberi isian Inggris untuk teks, halaman, dan katalog', () => {
    expect(KONSOLE).toMatch(/label="Teks Inggris"/);
    expect(KONSOLE).toMatch(/label="Judul halaman \(English\)"/);
    expect(KONSOLE).toMatch(/teksBaru\(kunciIsi\(h\.slug\), \{ en \}\)/);
    expect(PUSTAKA).toMatch(/Judul \(English\)/);
    expect(PUSTAKA).toMatch(/Deskripsi \(English\)/);
  });

  it('migrasi 0019 menambah kolom bahasa tanpa mengubah yang ada', () => {
    expect(MIGRASI).toMatch(/alter table site_texts\s+add column if not exists body_en\s+text not null default ''/);
    expect(MIGRASI).toMatch(/add column if not exists label_en/);
    expect(MIGRASI).toMatch(/add column if not exists title_en/);
    expect(MIGRASI).toMatch(/add column if not exists description_en/);
  });
});
