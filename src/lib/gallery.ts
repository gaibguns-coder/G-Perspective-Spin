import { supabase } from './supabase';
import { portoBersih, type PortoData } from './porto';
import { tautanAman } from './tautan';
import { INITIAL_SLOT_COUNT } from './motion';

export interface GalleryItem {
  id: string;
  title: string;
  description: string;
  /** Versi Inggris judul (kolom dari 0019); kosong berarti tampil memakai `title`. */
  title_en: string;
  /** Versi Inggris deskripsi (kolom dari 0019); kosong berarti tampil memakai `description`. */
  description_en: string;
  /** Berkas di bucket gallery-images; kosong bila kartu memakai alamat gambar. */
  image_path: string | null;
  position: number;
  /** Alamat lain: relatif (mis. /karya/galeri-3d.png) atau https. */
  image_url: string | null;
  /** Isi kolom image_url apa adanya — `image_url` di atas sudah ditambah URL bucket. */
  image_ref: string | null;
  /** Alamat situs yang dibuka saat judul kartu diklik (kolom link_url). */
  link_url: string | null;
  /** Alamat gambar tambahan (kolom detail_urls) — tampil sebagai thumbnail di layar penuh. */
  detail_urls: string[];
}

export interface SongItem {
  id: string;
  title: string;
  file_path: string;
  file_url: string;
  position: number;
  /** Kolom 0020: panjang lagu dalam milidetik; null berarti belum terukur. */
  duration_ms: number | null;
  /** Kolom 0020: ukuran berkas dalam byte; null untuk baris lama yang belum disinkronkan. */
  file_size: number | null;
  /** Kolom 0020: pencipta/penyanyi untuk kredit; dipisahkan dari nama file saat unggah. */
  artist: string;
  /** Kolom 0020: false berarti lagu tetap tersimpan tetapi tidak diputar ke pengunjung. */
  enabled: boolean;
  created_at: string;
}

const IMAGE_BUCKET = 'gallery-images';
const SONG_BUCKET = 'songs';

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

export const ALLOWED_AUDIO_EXT = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'];
export const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mp4',
  'audio/flac',
  'audio/webm',
];

export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const MAX_SONG_SIZE = 25 * 1024 * 1024;

/** Batas yang sama dengan CHECK gallery_items_detail_urls_check di `0014_detail_galeri.sql`. */
export const MAX_DETAIL = 6;

function publicUrl(bucket: string, path: string) {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function listGallery(): Promise<GalleryItem[]> {
  /* `*`, bukan daftar kolom: meminta link_url yang belum ada membuat PostgREST menolak
     seluruh baris (PGRST204), jadi galeri kehilangan semua kartunya, bukan hanya tautannya. */
  const { data, error } = await supabase
    .from('gallery_items')
    .select('*')
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw new Error('Galeri tidak dapat dimuat.');
  return (data ?? []).map(item => ({
    ...item,
    /* Kolom 0019 yang belum ada berarti tanpa terjemahan, bukan galeri rusak. */
    title_en: typeof item.title_en === 'string' ? item.title_en : '',
    description_en: typeof item.description_en === 'string' ? item.description_en : '',
    image_ref: item.image_url ?? null,
    image_url: item.image_url || (item.image_path ? publicUrl(IMAGE_BUCKET, item.image_path) : null),
    link_url: item.link_url ?? null,
    /* Kolom yang belum ada (migrasi 0014 belum dijalankan) berarti tanpa detail, bukan galeri rusak. */
    detail_urls: Array.isArray(item.detail_urls) ? item.detail_urls.filter(Boolean).slice(0, MAX_DETAIL) : [],
  }));
}

const SONG_KOLOM = 'id,title,file_path,file_url,position,duration_ms,file_size,artist,enabled,created_at';
const SONG_KOLOM_LAMA = 'id,title,file_path,file_url,position';

/**
 * Daftar lagu. `semua` dipakai konsol: baris yang dimatikan tetap harus terlihat di
 * sana supaya bisa dinyalakan lagi, sementara pengunjung hanya mendapat yang aktif.
 */
function petakanLagu(baris: Record<string, unknown>[] | null): SongItem[] {
  return (baris ?? []).map(row => ({
    id: row.id as string,
    title: (row.title as string) ?? '',
    file_path: (row.file_path as string) ?? '',
    file_url: (row.file_url as string) || publicUrl(SONG_BUCKET, (row.file_path as string) ?? ''),
    position: (row.position as number) ?? 0,
    duration_ms: (row.duration_ms as number | null) ?? null,
    file_size: (row.file_size as number | null) ?? null,
    artist: (row.artist as string) ?? '',
    enabled: row.enabled !== false,
    created_at: (row.created_at as string) ?? '',
  }));
}

/**
 * Daftar lagu. `semua` dipakai konsol: baris yang dimatikan tetap harus terlihat di
 * sana supaya bisa dinyalakan lagi, sementara pengunjung hanya mendapat yang aktif.
 */
export async function listSongs(opts: { semua?: boolean } = {}): Promise<SongItem[]> {
  const penuh = await (opts.semua
    ? supabase.from('songs').select(SONG_KOLOM).order('position', { ascending: true }).order('created_at', { ascending: true })
    : supabase.from('songs').select(SONG_KOLOM).eq('enabled', true).order('position', { ascending: true }).order('created_at', { ascending: true })
  );
  if (!penuh.error) return petakanLagu(penuh.data as Record<string, unknown>[] | null);

  /* Galat di sini berarti kolom 0020 belum ada di proyek ini; jatuh ke kueri lama
     supaya musik pengunjung tidak ikut lenyap hanya karena migrasi tertunda. */
  const lama = await supabase.from('songs').select(SONG_KOLOM_LAMA).order('position', { ascending: true }).order('created_at', { ascending: true });
  if (lama.error) return [];
  return petakanLagu(lama.data as Record<string, unknown>[] | null);
}

export async function checkAdminAccess(): Promise<boolean> {
  const {
    data: { user },
    error: galatSesi,
  } = await supabase.auth.getUser();
  if (galatSesi) throw new Error(`Sesi tidak dapat dibaca: ${galatSesi.message}`);
  if (!user) return false;
  const { data, error } = await supabase.rpc('has_role', {
    _user_id: user.id,
    _role: 'admin',
  });
  if (error) throw new Error(`Peran admin tidak dapat diperiksa: ${error.message}`);
  return Boolean(data);
}

/**
 * Kesalahan Supabase diteruskan apa adanya. Pesan umum dipakai sebelumnya
 * ("periksa email dan password") menutupi tiga sebab berbeda: sandi memang salah,
 * email belum terdaftar di project ini, atau terlalu banyak percobaan.
 */
export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    const kode = (error as { error_code?: string }).error_code;
    throw new Error(kode ? `${error.message} (${kode})` : error.message);
  }
}

export async function signOut() {
  await supabase.auth.signOut();
}

export interface GalleryDraft {
  title: string;
  description: string;
  /** Versi Inggris keduanya; kosong berarti pengunjung EN melihat teks Indonesia. */
  titleEn: string;
  descriptionEn: string;
  file: File | null;
  removeImage: boolean;
  /** Alamat gambar lain (mis. /karya/galeri-3d.png). Mengisi ini mengosongkan unggahan. */
  url: string;
  /** Alamat situs yang dibuka saat judul kartu diklik (mis. https://toko.../). */
  link: string;
  /** Alamat gambar detail; baris kosong di formulir tidak ikut tersimpan. */
  details: string[];
}

/**
 * Kanvas bikinan tools/gambar.cjs: `kecil` melebar ke 800 dan `koridor` 800×500, jadi
 * seluruh bidikan galeri berbandingan 16:10. Angka ini dipakai sebagai atribut
 * `width`/`height` pada <img> supaya kartu punya kerangka walau CSS belum sempat
 * dibaca; `.gallery-tile img` dan `.viewer-image img` mengatur kedua sumbu, jadi
 * gambar yang berbandingan lain tetap tidak akan terlihat gepeng.
 */
export const KARYA_LEBAR = 800;
export const KARYA_TINGGI = 500;

/**
 * Jalur WebP untuk satu gambar kartu, atau null bila tidak ada.
 *
 * `tools/webp.cjs` menaruh `.webp` di samping `.png`-nya, jadi pasangan ini bisa
 * ditebak tanpa membaca daftar berkas. Hanya `/karya/*.png` yang ikut: merek dan
 * og:image di luar folder itu belum pernah dikonversi, dan bingkai contoh berupa
 * data-URI SVG tidak boleh ditulis ulang menjadi alamat yang tidak pernah ada.
 */
export function gambarWebp(src: string | null | undefined): string | null {
  if (!src || !/^\/karya\/[^?#]+\.png$/i.test(src)) return null;
  return src.replace(/\.png$/i, '.webp');
}

/**
 * Gambar yang boleh ditampilkan layar penuh untuk satu kartu: gambar utama dulu,
 * lalu detailnya. Bingkai contoh tidak pernah masuk sini — `image_url`-nya kosong,
 * jadi yang tampil tetap SVG bikinan `contohSlot()`.
 */
export function daftarGambar(item: Pick<GalleryItem, 'image_url'> & { detail_urls?: string[] | null }): string[] {
  if (!item.image_url) return [];
  return [item.image_url, ...(item.detail_urls ?? [])].filter(Boolean).slice(0, MAX_DETAIL + 1);
}

/**
 * Alamat yang boleh dipakai sebagai `href` judul kartu. Bingkai contoh tidak pernah
 * menautkan judulnya: namanya juga bikinan src/lib/contoh.ts, jadi tautan ke situs
 * sungguhan akan mengklaim karya yang tidak ada. `tautanAman()` adalah satu-satunya
 * penyaring — pagar yang sama dipakai menu `taut:` dan CHECK gallery_items.link_url.
 */
export function tautanJudul(item: Pick<GalleryItem, 'image_url' | 'link_url'>): string {
  return item.image_url ? tautanAman(item.link_url) : '';
}

/**
 * Hapus berkas dari bucket. Baris data dan berkas storage tidak terikat asing,
 * jadi kegagalan penghapusan berkas dikembalikan sebagai daftar path yatim agar
 * UI bisa memperingatkan pengguna alih-alih berpura-pura bersih.
 */
async function removeFiles(bucket: string, paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  const { error } = await supabase.storage.from(bucket).remove(paths);
  return error ? paths : [];
}

export async function saveGalleryItem(
  existing: GalleryItem | null,
  draft: GalleryDraft,
  nextPosition: number,
): Promise<string[]> {
  if (!draft.file && !draft.title.trim()) throw new Error('Judul wajib diisi.');

  const alamat = draft.url.trim();
  /* Hanya alamat relatif atau https: `javascript:` dan `data:` masuk lewat kolom ini
     dan di-render sebagai <img src>, jadi ditolak di sini, bukan di UI. */
  if (alamat && !/^(\/[^/]|https:\/\/)/.test(alamat)) {
    throw new Error('Alamat gambar harus diawali "/" atau "https://".');
  }
  /* Pintu yang sama untuk kolom tautan: isinya masuk ke href, bukan ke src. */
  const tautan = tautanAman(draft.link);
  if (draft.link.trim() && !tautan) {
    throw new Error('Alamat web judul harus diawali "/", "#", atau "https://" — tanpa spasi.');
  }
  /* Detail memakai pagar yang sama dengan gambar utama, dengan nomor baris yang disebut
     supaya admin tahu field mana yang ditolak. */
  const detail = (draft.details ?? []).map(s => s.trim()).filter(Boolean);
  if (detail.length > MAX_DETAIL) throw new Error(`Gambar detail maksimal ${MAX_DETAIL} alamat.`);
  detail.forEach((a, i) => {
    if (!/^(\/[^/]|https:\/\/)/.test(a)) {
      throw new Error(`Alamat detail ke-${i + 1} harus diawali "/" atau "https://".`);
    }
  });

  let newPath: string | null = null;
  const oldPath = existing?.image_path ?? null;

  if (draft.file) {
    if (!ALLOWED_IMAGE_TYPES.includes(draft.file.type)) {
      throw new Error('Pilih gambar JPG, PNG, WebP, GIF, atau AVIF.');
    }
    if (draft.file.size > MAX_IMAGE_SIZE) throw new Error('Ukuran gambar maksimal 10 MB.');
    const ext = draft.file.type.split('/')[1] ?? 'png';
    newPath = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from(IMAGE_BUCKET)
      .upload(newPath, draft.file, { contentType: draft.file.type });
    if (error) {
      newPath = null;
      throw new Error('Gambar tidak dapat diunggah.');
    }
  }

  const values = {
    title: draft.title.trim().slice(0, 160),
    description: draft.description.trim().slice(0, 5000),
    title_en: draft.titleEn.trim().slice(0, 160),
    description_en: draft.descriptionEn.trim().slice(0, 5000),
    image_path: newPath ?? (draft.removeImage ? null : oldPath),
    image_url: newPath ? null : alamat.slice(0, 600) || null,
    link_url: tautan || null,
    detail_urls: detail.map(s => s.slice(0, 600)),
  };

  const query = existing
    ? supabase.from('gallery_items').update(values).eq('id', existing.id)
    : supabase.from('gallery_items').insert({ ...values, position: nextPosition });

  const { error } = await query;
  if (error) {
    if (newPath) {
      const yatim = await removeFiles(IMAGE_BUCKET, [newPath]);
      if (yatim.length) console.warn('Bekas unggahan gagal dibersihkan:', yatim);
    }
    throw new Error('Perubahan tidak dapat disimpan.');
  }
  if (oldPath && (newPath || draft.removeImage)) return removeFiles(IMAGE_BUCKET, [oldPath]);
  return [];
}

export async function deleteGalleryItem(item: GalleryItem): Promise<string[]> {
  const { error } = await supabase.from('gallery_items').delete().eq('id', item.id);
  if (error) throw new Error('Gambar tidak dapat dihapus.');
  return item.image_path ? removeFiles(IMAGE_BUCKET, [item.image_path]) : [];
}

/**
 * Validasi header biner supaya file yang menyamar sebagai audio (mis. .exe
 * diberi nama .mp3) tidak ikut terunggah.
 */
export async function verifyAudioHeader(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const b = (i: number) => bytes[i] ?? -1;

  const isMp3 = (b(0) === 0x49 && b(1) === 0x44 && b(2) === 0x33) || (b(0) === 0xff && (b(1) & 0xe0) === 0xe0);
  const isWav = b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46;
  const isOgg = b(0) === 0x4f && b(1) === 0x67 && b(2) === 0x67 && b(3) === 0x53;
  const isFlac = b(0) === 0x66 && b(1) === 0x4c && b(2) === 0x61 && b(3) === 0x43;
  const isM4a = b(4) === 0x66 && b(5) === 0x74 && b(6) === 0x79 && b(7) === 0x70;
  const isWebm = b(0) === 0x1a && b(1) === 0x45 && b(2) === 0xdf && b(3) === 0xa3;

  return isMp3 || isWav || isOgg || isFlac || isM4a || isWebm;
}

/**
 * Durasi dibaca peramban lewat `loadedmetadata`: panjang berkas diketahui tanpa
 * mengunduh seluruh file, jadi unggahan 25 MB tetap cepat. Berkas tertentu (sebagian
 * OGG/FLAC) melaporkan `Infinity` — dikembalikan null supaya konsol bisa mengukurnya
 * lagi, bukan menyimpan angka palsu.
 */
function durasiDari(src: string, beres?: () => void): Promise<number | null> {
  return new Promise(resolve => {
    const el = document.createElement('audio');
    const tutup = (nilai: number | null) => {
      beres?.();
      resolve(nilai);
    };
    el.preload = 'metadata';
    el.onloadedmetadata = () =>
      tutup(Number.isFinite(el.duration) && el.duration > 0 ? Math.round(el.duration * 1000) : null);
    el.onerror = () => tutup(null);
    window.setTimeout(() => tutup(null), 15000);
    el.src = src;
  });
}

export const ukurDurasiBerkas = (file: File) => {
  const src = URL.createObjectURL(file);
  return durasiDari(src, () => URL.revokeObjectURL(src));
};

export const ukurDurasiTautan = (url: string) => durasiDari(url);

/** "Artis – Judul.mp3" dipisah menjadi kredit dan judul; satu nama tetap utuh. */
export function bagiJudulArtis(nama: string): { title: string; artist: string } {
  const cocok = nama.split(/\s+[–—-]\s+/);
  if (cocok.length < 2) return { title: nama, artist: '' };
  return { artist: cocok[0].slice(0, 120), title: cocok.slice(1).join(' - ').slice(0, 160) };
}

export async function uploadSongs(files: FileList | File[], startPos: number): Promise<number> {
  let position = startPos;
  for (const musicFile of Array.from(files)) {
    if (musicFile.size > MAX_SONG_SIZE) {
      throw new Error(`Ukuran file "${musicFile.name}" melebihi batas 25 MB.`);
    }
    if (musicFile.type && !ALLOWED_AUDIO_TYPES.includes(musicFile.type.toLowerCase())) {
      throw new Error(`File "${musicFile.name}" bukan format audio yang didukung.`);
    }
    if (!(await verifyAudioHeader(musicFile))) {
      throw new Error(`File "${musicFile.name}" bukan file audio yang valid.`);
    }

    const rawExt = musicFile.name.split('.').pop()?.toLowerCase() ?? 'mp3';
    const safeExt = ALLOWED_AUDIO_EXT.includes(rawExt) ? rawExt : 'mp3';
    const safeName = `${crypto.randomUUID()}.${safeExt}`;
    const namaBersih = musicFile.name.replace(/\.[^/.]+$/, '').trim() || 'Lagu Tanpa Judul';
    const { title: cleanTitle, artist } = bagiJudulArtis(namaBersih);
    const durasi = await ukurDurasiBerkas(musicFile);

    const { error: uploadErr } = await supabase.storage
      .from(SONG_BUCKET)
      .upload(safeName, musicFile, {
        contentType: `audio/${safeExt === 'mp3' ? 'mpeg' : safeExt}`,
        upsert: false,
      });
    if (uploadErr) throw new Error(`Gagal mengunggah "${musicFile.name}".`);

    const { error: insertErr } = await supabase.from('songs').insert({
      title: cleanTitle.slice(0, 160),
      artist,
      file_path: safeName,
      file_url: publicUrl(SONG_BUCKET, safeName),
      position,
      duration_ms: durasi,
      file_size: Math.min(musicFile.size, 26214400),
      enabled: true,
    });
    if (insertErr) {
      const yatim = await removeFiles(SONG_BUCKET, [safeName]);
      if (yatim.length) console.warn('Bekas unggahan musik gagal dibersihkan:', yatim);
      throw new Error(`Rekaman "${musicFile.name}" gagal disimpan.`);
    }
    position += 1;
  }
  return position;
}

export async function deleteSong(song: SongItem): Promise<string[]> {
  const { error } = await supabase.from('songs').delete().eq('id', song.id);
  if (error) throw new Error('Gagal menghapus lagu.');
  return removeFiles(SONG_BUCKET, [song.file_path]);
}

export async function renameSong(id: string, title: string) {
  const clean = title.trim().slice(0, 160);
  if (!clean) throw new Error('Judul musik tidak boleh kosong.');
  const { error } = await supabase.from('songs').update({ title: clean }).eq('id', id);
  if (error) throw new Error('Gagal mengubah judul musik.');
  return clean;
}

export async function persistSongOrder(songs: SongItem[]) {
  await Promise.all(
    songs
      .map((song, index) => ({ song, order: index + 1 }))
      .filter(({ song, order }) => song.position !== order)
      .map(({ song, order }) => supabase.from('songs').update({ position: order }).eq('id', song.id)),
  );
}

/** Menyimpan satu detail lagu (durasi, ukuran, kredit, tuas) tanpa menyentuh yang lain. */
export async function simpanDetailLagu(
  id: string,
  ubah: { durationMs?: number | null; fileSize?: number | null; artist?: string; enabled?: boolean },
): Promise<void> {
  const values: Record<string, unknown> = {};
  if (ubah.durationMs !== undefined) values.duration_ms = ubah.durationMs;
  if (ubah.fileSize !== undefined) values.file_size = ubah.fileSize;
  if (ubah.artist !== undefined) values.artist = ubah.artist.trim().slice(0, 120);
  if (ubah.enabled !== undefined) values.enabled = ubah.enabled;
  if (!Object.keys(values).length) return;
  const { error } = await supabase.from('songs').update(values).eq('id', id);
  if (error) throw new Error('Detail lagu gagal disimpan.');
}

/**
 * Ukuran berkas dari bucket songs. Dipakai untuk melengkapi baris yang diunggah
 * sebelum kolom `file_size` ada, tanpa mengunduh audionya.
 */
export async function listSongSizes(): Promise<Record<string, number>> {
  const { data, error } = await supabase.storage
    .from(SONG_BUCKET)
    .list('', { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
  if (error || !data) return {};
  const out: Record<string, number> = {};
  for (const berkas of data) {
    const ukuran = (berkas.metadata as { size?: number } | undefined)?.size;
    if (typeof ukuran === 'number' && ukuran > 0) out[berkas.name] = ukuran;
  }
  return out;
}

export function nextPosition(items: readonly { position: number }[]) {
  return Math.max(0, ...items.map(item => item.position)) + 1;
}

/**
 * Slot kosong bawaan untuk tampilan tanpa backend, supaya kerangka 3D tetap
 * bisa dinilai sebelum Supabase disambungkan. Jumlahnya ikut tabel site_motion.
 */
export function demoSlots(jumlah: number = INITIAL_SLOT_COUNT): GalleryItem[] {
  const pas = Math.min(40, Math.max(3, Math.round(jumlah)));
  return Array.from({ length: pas }, (_, i) => ({
    id: `demo-${i + 1}`,
    title: `Gambar ${String(i + 1).padStart(2, '0')}`,
    description: '',
    title_en: '',
    description_en: '',
    image_path: null,
    position: i + 1,
    image_url: null,
    image_ref: null,
    link_url: null,
    detail_urls: [],
  }));
}

/**
 * Suntingan teks halaman /portofolio.html: satu baris jsonb di public.portofolio.
 * Dibaca dan ditulis dari konsol saja — halaman publik mengambilnya lewat REST biasa
 * di src/portofolio.ts supaya chunk Supabase tidak mendarat di sana.
 */
export async function bacaPortofolio(): Promise<PortoData> {
  const { data, error } = await supabase.from('portofolio').select('data').eq('id', 1).maybeSingle();
  /* Tabel belum dimigrasi bukan galat: halaman tetap memakai teks bawaan HTML. */
  if (error || !data) return {};
  return portoBersih(data.data);
}

export async function simpanPortofolio(data: PortoData): Promise<void> {
  const { error } = await supabase
    .from('portofolio')
    .upsert({ id: 1, data: portoBersih(data), updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw new Error('Suntingan portofolio gagal disimpan.');
}
