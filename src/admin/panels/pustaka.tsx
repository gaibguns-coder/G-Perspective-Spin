import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  ImageIcon,
  Languages,
  Link as LinkIcon,
  Loader2,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import {
  deleteGalleryItem,
  deleteSong,
  listGallery,
  listSongSizes,
  listSongs,
  nextPosition,
  renameSong,
  saveGalleryItem,
  simpanDetailLagu,
  tautanJudul,
  ukurDurasiTautan,
  uploadSongs,
  type GalleryItem,
  type SongItem,
} from '@/lib/gallery';
import { bitrateLagu, durasiLagu, formatLagu, ringkasLagu, ukuranBerkas, umurLagu, tanggalLagu, detikLagu } from '@/lib/lagu';
import { useBilah } from '../bilah';
import { Grup, Sakelar } from '../fields';
import './pustaka.css';

/** Dipakai panel Gambar dan Lagu: tulisannya langsung ke database, bukan lewat draf. */
function usePapan(): [(pesan: string, jenis?: 'galat' | 'sukses') => void, string, string] {
  const [galat, setGalat] = useState('');
  const [sukses, setSukses] = useState('');
  const set = useCallback((pesan: string, jenis: 'galat' | 'sukses' = 'galat') => {
    if (jenis === 'galat') {
      setGalat(pesan);
      setSukses('');
    } else {
      setSukses(pesan);
      setGalat('');
    }
  }, []);
  return [set, galat, sukses];
}

export function PanelGambar({ padaBerubah }: { padaBerubah: () => void }) {
  const rel = useBilah('gambar', 208);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [muat, setMuat] = useState(true);
  const [terpilih, setTerpilih] = useState<string | 'baru' | null>(null);
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [judulEn, setJudulEn] = useState('');
  const [deskripsiEn, setDeskripsiEn] = useState('');
  const [berkas, setBerkas] = useState<File | null>(null);
  const [alamat, setAlamat] = useState('');
  const [tautan, setTautan] = useState('');
  /** Isi kolom detail_urls. Baris kosong tidak ikut tersimpan, jadi kartu bisa ditinggal satu gambar. */
  const [detail, setDetail] = useState<string[]>([]);
  const [hapusGambar, setHapusGambar] = useState(false);
  const [sedang, setSedang] = useState(false);
  const [menghapus, setMenghapus] = useState<GalleryItem | null>(null);
  const [setPapan, galat, sukses] = usePapan();

  const baca = useCallback(async () => {
    try {
      const data = await listGallery();
      setItems(data);
      setTerpilih(w => (w && w !== 'baru' && !data.some(i => i.id === w) ? null : w));
    } catch {
      setPapan('Daftar gambar gagal dimuat.');
    } finally {
      setMuat(false);
    }
  }, [setPapan]);

  useEffect(() => {
    void baca();
  }, [baca]);

  const bentuk = (item: GalleryItem | 'baru') => {
    setTerpilih(item === 'baru' ? 'baru' : item.id);
    setJudul(item === 'baru' ? '' : item.title);
    setDeskripsi(item === 'baru' ? '' : item.description);
    setJudulEn(item === 'baru' ? '' : item.title_en);
    setDeskripsiEn(item === 'baru' ? '' : item.description_en);
    setBerkas(null);
    setAlamat(item === 'baru' ? '' : item.image_ref ?? '');
    setTautan(item === 'baru' ? '' : item.link_url ?? '');
    setDetail(item === 'baru' ? [] : [...item.detail_urls]);
    setHapusGambar(false);
    setPapan('');
  };

  const rapi = (item: GalleryItem | 'baru') => (item === 'baru' ? null : item);
  const aktif = terpilih === 'baru' ? 'baru' : terpilih === null ? null : items.find(i => i.id === terpilih) ?? null;
  /* Judul terpanjang menentukan lantai lebar bilah, jadi diukur ulang setiap daftar berubah. */
  useEffect(() => {
    rel.muatUkur();
  }, [items, rel.muatUkur]);
  /* Pratinjau berkas yang belum diunggah: URL objek dibuat dan dilepas bersama berkasnya. */
  const pratinjau = useMemo(() => (berkas ? URL.createObjectURL(berkas) : ''), [berkas]);
  useEffect(() => () => void (pratinjau && URL.revokeObjectURL(pratinjau)), [pratinjau]);
  /* Alamat yang sedang diketik ikut ditampilkan walau belum disimpan, supaya pengguna
     alih-alih menebak apakah tautan gambarnya benar. Berkas unggahan lebih diprioritaskan. */
  const pratinjauAlamat = !berkas && alamat.trim() ? alamat.trim() : '';

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (aktif === null) return;
    setSedang(true);
    try {
      const yatim = await saveGalleryItem(
        rapi(aktif),
        { title: judul, description: deskripsi, titleEn: judulEn, descriptionEn: deskripsiEn, file: berkas, removeImage: hapusGambar, url: alamat, link: tautan, details: detail },
        nextPosition(items),
      );
      await baca();
      padaBerubah();
      setPapan(yatim.length ? 'Perubahan tersimpan, tapi gambar lama gagal dibersihkan dari penyimpanan.' : 'Perubahan tersimpan.', yatim.length ? 'galat' : 'sukses');
    } catch (err) {
      setPapan(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSedang(false);
    }
  }

  async function hapus() {
    if (!menghapus) return;
    setSedang(true);
    try {
      const yatim = await deleteGalleryItem(menghapus);
      if (terpilih === menghapus.id) setTerpilih(null);
      await baca();
      setMenghapus(null);
      padaBerubah();
      setPapan(yatim.length ? 'Baris terhapus, tapi berkasnya gagal dibersihkan.' : 'Gambar dihapus.', yatim.length ? 'galat' : 'sukses');
    } catch {
      setPapan('Gambar tidak dapat dihapus.');
    } finally {
      setSedang(false);
    }
  }

  const nomor = aktif && aktif !== 'baru' ? items.findIndex(i => i.id === aktif.id) + 1 : items.length + 1;

  return (
    <div className="ad-isi">
      <div className="ad-kepala">
        <ImageIcon className="size-4 text-primary" />
        <div>
          <h2>Gambar galeri</h2>
          <p>Daftar di kiri bisa disembunyikan dan dilebarkan; kartu mengikuti posisi barisnya.</p>
        </div>
        <Button size="sm" className="ad-kepala-aksi" onClick={() => bentuk('baru')}>
          <Plus className="size-3.5" />
          Tambah gambar
        </Button>
      </div>

      {sukses && <p role="status" className="ad-papan is-sukses">{sukses}</p>}
      {galat && aktif === null && <p role="alert" className="ad-papan is-galat">{galat}</p>}

      {muat ? (
        <p className="ad-kosong">
          <Loader2 className="size-4 animate-spin" /> Memuat daftar…
        </p>
      ) : (
        <div className="ad-pustaka">
          <aside
            ref={rel.isiRef}
            className={`ad-rel${rel.sembunyi ? ' is-sembunyi' : ''}`}
            style={{ '--ad-rel-w': `${Math.round(rel.lebar)}px` } as CSSProperties}
            aria-label="Daftar gambar"
          >
            <div className="ad-rel-kepala">
              <span>{items.length} gambar</span>
              <Button variant="ghost" size="icon" className="size-6" aria-label="Sembunyikan daftar gambar" title="Sembunyikan daftar" onClick={rel.toggelSembunyi}>
                <PanelLeftClose className="size-3.5" />
              </Button>
            </div>
            <div className="ad-rel-isi">
              <button type="button" className="ad-rel-item" data-active={terpilih === 'baru'} onClick={() => bentuk('baru')}>
                <span className="ad-rel-kotak is-baru">
                  <Plus className="size-4" />
                </span>
                <span className="ad-rel-nama">Gambar baru</span>
              </button>
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  className="ad-rel-item"
                  data-active={terpilih === item.id}
                  title={tautanJudul(item) ? `${item.title} — ${tautanJudul(item)}` : item.title}
                  onClick={() => bentuk(item)}
                >
                  <span className="ad-rel-kotak">
                    {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <ImageIcon className="size-4 opacity-40" />}
                    <em>{String(i + 1).padStart(2, '0')}</em>
                  </span>
                  <span className="ad-rel-nama">{item.title || 'Tanpa judul'}</span>
                </button>
              ))}
              {!items.length && <p className="ad-rel-kosong">Belum ada gambar di galeri.</p>}
            </div>
          </aside>

          {!rel.sembunyi && <div className="ad-rel-pegang" {...rel.pegangan} />}

          <div className="ad-rinci">
            {rel.sembunyi && (
              <Button variant="outline" size="sm" onClick={rel.toggelSembunyi}>
                <PanelLeftOpen className="size-3.5" />
                Tampilkan daftar
              </Button>
            )}
            {aktif === null ? (
              <p className="ad-rinci-kosong">
                <ImageIcon className="size-6" />
                Pilih gambar di daftar kiri, atau tekan “Tambah gambar”, untuk mengubah judul, deskripsi, dan filenya.
              </p>
            ) : (
              <form className="ad-form" onSubmit={simpan}>
                <div className="ad-kepala-rinci">
                  <span className="ad-kepala-kotak">
                    {pratinjau ? (
                      <img src={pratinjau} alt="" />
                    ) : pratinjauAlamat ? (
                      <img src={pratinjauAlamat} alt="" />
                    ) : aktif !== 'baru' && aktif.image_url && !hapusGambar ? (
                      <img src={aktif.image_url} alt="" />
                    ) : (
                      <ImageIcon className="size-5 opacity-40" />
                    )}
                  </span>
                  <div>
                    <strong>{aktif === 'baru' ? 'Gambar baru' : aktif.title || 'Tanpa judul'}</strong>
                    <small>
                      Posisi {nomor} {aktif === 'baru' ? '(akan ditambahkan di belakang)' : `dari ${items.length}`}
                    </small>
                  </div>
                  {aktif !== 'baru' && (
                    <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Hapus ${aktif.title}`} onClick={() => setMenghapus(aktif)}>
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
                <label>
                  Judul
                  <input required maxLength={160} value={judul} onChange={e => setJudul(e.target.value)} />
                </label>
                <label>
                  <span className="ad-form-berkas">
                    <Languages className="size-3.5" />
                    Judul (English)
                  </span>
                  <input maxLength={160} value={judulEn} onChange={e => setJudulEn(e.target.value)} placeholder="English title" />
                  <small>
                    Dibaca pengunjung yang memilih English di bilah atas galeri. Dikosongkan berarti mereka membaca judul
                    Indonesia di atas.
                  </small>
                </label>
                <label>
                  <span className="ad-form-berkas">
                    <Languages className="size-3.5" />
                    Deskripsi (English)
                  </span>
                  <textarea maxLength={5000} value={deskripsiEn} onChange={e => setDeskripsiEn(e.target.value)} placeholder="English description" />
                  <small>
                    Cerita versi Inggris di layar penuh. Dikosongkan berarti versi Inggris memakai deskripsi Indonesia.
                  </small>
                </label>
                <label>
                  <span className="ad-form-berkas">
                    <Globe className="size-3.5" />
                    Alamat web judul
                  </span>
                  <input
                    type="text"
                    maxLength={500}
                    value={tautan}
                    onChange={e => setTautan(e.target.value)}
                    placeholder="https://situs-karya-ini.com/"
                  />
                  <small>
                    Judul kartu di galeri menjadi tautan yang terbuka di <b>tab baru</b>, jadi pengunjung
                    bisa langsung melihat situs karyanya tanpa meninggalkan putaran galeri. Hanya{' '}
                    <code>https://</code>, <code>/relatif</code>, atau <code>#hash</code> yang diterima dan
                    alamat panjangnya di bawah 500 karakter; kosong berarti judul tetap teks biasa. Bingkai
                    yang belum punya foto tidak pernah menautkan judulnya, karena namanya masih contoh.
                  </small>
                </label>
                <label>
                  Deskripsi
                  <textarea maxLength={5000} value={deskripsi} onChange={e => setDeskripsi(e.target.value)} />
                </label>
                <label>
                  <span className="ad-form-berkas">
                    <LinkIcon className="size-3.5" />
                    Alamat gambar
                  </span>
                  <input
                    type="text"
                    maxLength={600}
                    value={alamat}
                    onChange={e => setAlamat(e.target.value)}
                    placeholder="/karya/galeri-3d.png atau https://…/gambar.jpg"
                  />
                  <small>
                    Isi ini untuk memakai gambar yang sudah ada di web, tanpa mengunggah ulang. Kolom
                    alamat hanya menerima awalan <code>/</code> atau <code>https://</code>. Bila berkas di
                    bawah ikut dipilih, berkas yang dipakai dan alamat ini dikosongkan.
                  </small>
                </label>
                <div className="ad-form-detail">
                  <span className="ad-form-berkas">
                    <ImageIcon className="size-3.5" />
                    Gambar detail
                    <em>{detail.filter(s => s.trim()).length} / 6</em>
                  </span>
                  {detail.map((s, i) => (
                    <div className="ad-form-detail-baris" key={i}>
                      <input
                        type="text"
                        maxLength={600}
                        value={s}
                        onChange={e => setDetail(d => d.map((x, j) => (j === i ? e.target.value : x)))}
                        placeholder="/karya/arunika-kalender.png atau https://…/detail.jpg"
                        aria-label={`Alamat gambar detail ke-${i + 1}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={`Hapus gambar detail ke-${i + 1}`}
                        onClick={() => setDetail(d => d.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                  {detail.length < 6 && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setDetail(d => [...d, ''])}>
                      <Plus className="size-3.5" />
                      Tambah gambar detail
                    </Button>
                  )}
                  <small>
                    Gambar tambahan ini hanya tampil di <b>layar penuh</b>, sebagai keping kecil di bawah
                    gambar besar untuk memperlihatkan detail yang diceritakan deskripsi — halaman kalender,
                    modul stok, atau tampilan seluler. Judul dan deskripsi tetap satu per kartu. Sama seperti
                    alamat gambar, yang diterima hanya awalan <code>/</code> atau <code>https://</code>, dan
                    maksimal enam baris.
                  </small>
                </div>
                <label>
                  <span className="ad-form-berkas">
                    <Upload className="size-3.5" />
                    Unggah berkas
                  </span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={e => setBerkas(e.target.files?.[0] ?? null)} />
                </label>
                {aktif !== 'baru' && aktif.image_path && (
                  <label className="ad-form-centang">
                    <input type="checkbox" checked={hapusGambar} onChange={e => setHapusGambar(e.target.checked)} />
                    Kosongkan gambar, pertahankan judul dan deskripsi
                  </label>
                )}
                <Button disabled={sedang} type="submit">
                  <Save className="size-4" />
                  {sedang ? 'Menyimpan…' : 'Simpan perubahan'}
                </Button>
                {galat && (
                  <p role="alert" className="ad-form-galat">
                    {galat}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {menghapus && (
        <div className="ad-konfirmasi">
          <p>
            Hapus “{menghapus.title}” beserta berkas gambarnya? Tindakan ini tidak bisa dibatalkan dari halaman ini.
          </p>
          <div className="flex gap-2">
            <Button disabled={sedang} variant="destructive" size="sm" onClick={hapus}>
              Hapus
            </Button>
            <Button variant="outline" size="sm" disabled={sedang} onClick={() => setMenghapus(null)}>
              Batal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PanelLagu({ padaBerubah }: { padaBerubah: () => void }) {
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [muat, setMuat] = useState(true);
  const [unggah, setUnggah] = useState(false);
  const [sedang, setSedang] = useState(false);
  const [hapus, setHapus] = useState<SongItem | null>(null);
  const [suntingId, setSuntingId] = useState<string | null>(null);
  const [suntingJudul, setSuntingJudul] = useState('');
  const [rinci, setRinci] = useState<string | null>(null);
  const [mengukur, setMengukur] = useState<string | null>(null);
  const [setPapan, galat, sukses] = usePapan();
  const audio = useRef<{ id: string; el: HTMLAudioElement } | null>(null);
  const [dengar, setDengar] = useState<string | null>(null);

  const baca = useCallback(async () => {
    try {
      const daftar = await listSongs({ semua: true });
      setSongs(daftar);
      /* Baris yang diunggah sebelum kolom 0020 ada tidak punya durasi maupun ukuran;
         keduanya dibaca ulang dari peramban dan bucket, lalu disimpan kembali. */
      void (async () => {
        const kurangDurasi = daftar.filter(s => !s.duration_ms);
        const ukuran = daftar.some(s => !s.file_size) ? await listSongSizes() : {};
        for (const s of kurangDurasi) {
          const ms = await ukurDurasiTautan(s.file_url);
          if (!ms) continue;
          setSongs(prev => prev.map(x => (x.id === s.id ? { ...x, duration_ms: ms } : x)));
          await simpanDetailLagu(s.id, { durationMs: ms }).catch(() => {});
        }
        for (const s of daftar) {
          const byte = ukuran[s.file_path];
          if (s.file_size || !byte) continue;
          setSongs(prev => prev.map(x => (x.id === s.id ? { ...x, file_size: byte } : x)));
          await simpanDetailLagu(s.id, { fileSize: byte }).catch(() => {});
        }
      })();
    } catch {
      setPapan('Daftar lagu gagal dimuat.');
    } finally {
      setMuat(false);
    }
  }, [setPapan]);

  useEffect(() => {
    void baca();
    return () => {
      audio.current?.el.pause();
      audio.current = null;
    };
  }, [baca]);

  function diam() {
    audio.current?.el.pause();
    audio.current = null;
    setDengar(null);
  }

  function cobaLagi(song: SongItem) {
    if (audio.current?.id === song.id) {
      diam();
      return;
    }
    diam();
    const el = new Audio(song.file_url);
    el.onended = diam;
    void el.play().catch(error => console.error(error));
    audio.current = { id: song.id, el };
    setDengar(song.id);
  }

  async function pilihBerkas(e: React.ChangeEvent<HTMLInputElement>) {
    const berkas = e.target.files;
    if (!berkas?.length) return;
    setUnggah(true);
    try {
      await uploadSongs(berkas, nextPosition(songs));
      await baca();
      padaBerubah();
      setPapan(`${berkas.length} lagu masuk ke tabel songs.`, 'sukses');
    } catch (err) {
      setPapan(err instanceof Error ? err.message : 'Gagal mengunggah lagu.');
    } finally {
      setUnggah(false);
      e.target.value = '';
    }
  }

  async function ubahJudul(id: string) {
    if (!suntingJudul.trim()) return;
    setSedang(true);
    try {
      const bersih = await renameSong(id, suntingJudul);
      setSongs(prev => prev.map(s => (s.id === id ? { ...s, title: bersih } : s)));
      setSuntingId(null);
      padaBerubah();
      setPapan('Judul lagu diperbarui.', 'sukses');
    } catch (err) {
      setPapan(err instanceof Error ? err.message : 'Gagal mengubah judul.');
    } finally {
      setSedang(false);
    }
  }

  /** Durasi diukur ulang dari alamat publiknya; berguna untuk berkas tanpa header rapi. */
  async function ukurUlang(song: SongItem) {
    setMengukur(song.id);
    try {
      const ms = await ukurDurasiTautan(song.file_url);
      if (!ms) {
        setPapan('Peramban tidak melaporkan panjang lagu ini.');
        return;
      }
      await simpanDetailLagu(song.id, { durationMs: ms });
      setSongs(prev => prev.map(s => (s.id === song.id ? { ...s, duration_ms: ms } : s)));
      padaBerubah();
      setPapan(`Durasi tersimpan: ${durasiLagu(ms)}.`, 'sukses');
    } catch (err) {
      setPapan(err instanceof Error ? err.message : 'Gagal menyimpan durasi.');
    } finally {
      setMengukur(null);
    }
  }

  async function simpanKredit(song: SongItem) {
    try {
      await simpanDetailLagu(song.id, { artist: song.artist });
      padaBerubah();
      setPapan('Kredit tersimpan.', 'sukses');
    } catch {
      setPapan('Kredit gagal disimpan.');
    }
  }

  /** Lagu dimatikan, tidak dihapus: barisnya tetap ada di konsol dan urutannya utuh. */
  async function gantiAktif(song: SongItem, enabled: boolean) {
    setSongs(prev => prev.map(s => (s.id === song.id ? { ...s, enabled } : s)));
    try {
      await simpanDetailLagu(song.id, { enabled });
      if (!enabled && dengar === song.id) diam();
      padaBerubah();
      setPapan(enabled ? `“${song.title}” diputar lagi.` : `“${song.title}” tidak diputar ke pengunjung.`, 'sukses');
    } catch {
      setSongs(prev => prev.map(s => (s.id === song.id ? { ...s, enabled: !enabled } : s)));
      setPapan('Tuas lagu gagal disimpan.');
    }
  }

  async function buang() {
    if (!hapus) return;
    setSedang(true);
    try {
      if (dengar === hapus.id) diam();
      const yatim = await deleteSong(hapus);
      await baca();
      setHapus(null);
      padaBerubah();
      setPapan(yatim.length ? 'Baris lagu terhapus, berkasnya gagal dibersihkan.' : 'Lagu dihapus.', yatim.length ? 'galat' : 'sukses');
    } catch {
      setPapan('Gagal menghapus lagu.');
    } finally {
      setSedang(false);
    }
  }

  return (
    <div className="ad-isi">
      <div className="ad-kepala">
        <Music className="size-4 text-primary" />
        <div>
          <h2>Musik latar</h2>
          <p>File masuk ke bucket songs; pengunjung mendengar sesuai urutan baris di tabel ini.</p>
        </div>
      </div>

      {sukses && <p role="status" className="ad-papan is-sukses">{sukses}</p>}
      {galat && <p role="alert" className="ad-papan is-galat">{galat}</p>}

      <Grup judul="Unggah" petunjuk="Bisa beberapa file sekaligus. MP3, WAV, OGG, M4A, AAC, FLAC.">
        <label className="ad-unggah">
          <Music className="size-5 text-primary" />
          <span>{unggah ? 'Mengunggah…' : 'Pilih file musik'}</span>
          <input type="file" multiple accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" disabled={unggah} onChange={pilihBerkas} />
        </label>
      </Grup>

      <Grup
        judul={`Daftar lagu (${songs.length})`}
        petunjuk={`${ringkasLagu(songs)} · tuas pada tiap baris mematikan lagu untuk pengunjung tanpa menghapus barisnya.`}
      >
        {muat ? (
          <p className="ad-kosong">
            <Loader2 className="size-4 animate-spin" /> Memuat…
          </p>
        ) : !songs.length ? (
          <p className="ad-kosong">Belum ada lagu.</p>
        ) : (
          <ol className="ad-lagu">
            {songs.map((song, i) => {
              const laju = bitrateLagu(song.file_size, song.duration_ms);
              const sejak = umurLagu(song.created_at);
              return (
                <li key={song.id} className={`ad-lagu-baris${song.enabled ? '' : ' is-mati'}`}>
                  <div className="ad-lagu-kepala">
                    <span className="ad-lagu-nomor">{i + 1}</span>
                    <Button size="icon" variant="ghost" aria-label={dengar === song.id ? 'Jeda' : 'Putar'} onClick={() => cobaLagi(song)}>
                      {dengar === song.id ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    </Button>
                    {suntingId === song.id ? (
                      <span className="ad-lagu-sunting">
                        <input
                          type="text"
                          value={suntingJudul}
                          maxLength={160}
                          autoFocus
                          onChange={e => setSuntingJudul(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') void ubahJudul(song.id);
                            if (e.key === 'Escape') setSuntingId(null);
                          }}
                        />
                        <button type="button" title="Simpan judul" disabled={sedang} onClick={() => void ubahJudul(song.id)}>
                          <Check className="size-3.5" />
                        </button>
                        <button type="button" title="Batal" onClick={() => setSuntingId(null)}>
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ) : (
                      <span className="ad-lagu-nama">
                        <strong title={song.title}>{song.title}</strong>
                        <small className="ad-lagu-meta">
                          <span>
                            <Clock className="size-3" />
                            {durasiLagu(song.duration_ms)}
                          </span>
                          <span>{formatLagu(song.file_path)}</span>
                          <span>{ukuranBerkas(song.file_size)}</span>
                          {laju && <span>{laju}</span>}
                          <span>{tanggalLagu(song.created_at)}</span>
                          {song.artist && <span>{song.artist}</span>}
                        </small>
                      </span>
                    )}
                    {/* Tuasa di luar .ad-lagu-aksi: kelas itu menyetel <button> lebarnya 25px,
                        dan .toggle-bar juga sebuah <button> — pilnya akan ikut kotak. */}
                    <span className="ad-lagu-tuas">
                      <Switch checked={song.enabled} onChange={enabled => void gantiAktif(song, enabled)} label={`Putar ${song.title} untuk pengunjung`} />
                    </span>
                    <span className="ad-lagu-aksi">
                      <button
                        type="button"
                        title={rinci === song.id ? 'Tutup detail' : 'Lihat detail lagu'}
                        aria-expanded={rinci === song.id}
                        onClick={() => setRinci(rinci === song.id ? null : song.id)}
                      >
                        <ChevronDown className={`size-3.5${rinci === song.id ? ' is-terbalik' : ''}`} />
                      </button>
                      <button
                        type="button"
                        title="Ubah judul"
                        onClick={() => {
                          setSuntingId(song.id);
                          setSuntingJudul(song.title);
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button type="button" title="Hapus lagu" onClick={() => setHapus(song)}>
                        <Trash2 className="size-3.5" />
                      </button>
                    </span>
                  </div>

                  {rinci === song.id && (
                    <dl className="ad-lagu-rinci">
                      <div>
                        <dt>Durasi</dt>
                        <dd>
                          <strong>{durasiLagu(song.duration_ms)}</strong>
                          {detikLagu(song.duration_ms) && <span>{detikLagu(song.duration_ms)}</span>}
                          <button type="button" className="ad-lagu-ubah" disabled={mengukur === song.id} onClick={() => void ukurUlang(song)}>
                            {mengukur === song.id ? <Loader2 className="size-3 animate-spin" /> : <RefreshCw className="size-3" />}
                            Ukur ulang
                          </button>
                        </dd>
                      </div>
                      <div>
                        <dt>Tanggal unggah</dt>
                        <dd>
                          <strong>{tanggalLagu(song.created_at)}</strong>
                          {sejak && <span>{sejak}</span>}
                        </dd>
                      </div>
                      <div>
                        <dt>Format &amp; laju</dt>
                        <dd>
                          <strong>{formatLagu(song.file_path)}</strong>
                          {laju ? <span>{laju}</span> : <span>ukuran atau durasi belum diketahui</span>}
                        </dd>
                      </div>
                      <div>
                        <dt>Ukuran berkas</dt>
                        <dd>
                          <strong>{ukuranBerkas(song.file_size)}</strong>
                          {!song.file_size && <span>bucket songs tidak mengembalikan metadata ini</span>}
                        </dd>
                      </div>
                      <div>
                        <dt>Urutan putar</dt>
                        <dd>
                          <strong>{i + 1}</strong>
                          <span>dari {songs.length} lagu</span>
                        </dd>
                      </div>
                      <div>
                        <dt>Kredit pencipta</dt>
                        <dd className="ad-lagu-kredit">
                          <input
                            type="text"
                            maxLength={120}
                            value={song.artist}
                            placeholder="Nama pencipta atau penyanyi"
                            onChange={e =>
                              setSongs(prev => prev.map(s => (s.id === song.id ? { ...s, artist: e.target.value } : s)))
                            }
                            onBlur={() => void simpanKredit(song)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            }}
                          />
                          <span>tersimpan saat isian ditinggalkan</span>
                        </dd>
                      </div>
                      <div>
                        <dt>Putar ke pengunjung</dt>
                        <dd>
                          <Sakelar checked={song.enabled} onChange={enabled => void gantiAktif(song, enabled)} label={`Putar ${song.title}`} />
                          {!song.enabled && <span>lagu dimatikan, barisnya tetap di sini</span>}
                        </dd>
                      </div>
                      <div>
                        <dt>Berkas di bucket songs</dt>
                        <dd>
                          <code>{song.file_path}</code>
                          <a href={song.file_url} target="_blank" rel="noopener">
                            <ExternalLink className="size-3" />
                            Buka
                          </a>
                        </dd>
                      </div>
                    </dl>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Grup>

      {hapus && (
        <div className="ad-konfirmasi">
          <p>Hapus “{hapus.title}” beserta berkasnya secara permanen?</p>
          <div className="flex gap-2">
            <Button disabled={sedang} variant="destructive" size="sm" onClick={buang}>
              Hapus
            </Button>
            <Button variant="outline" size="sm" disabled={sedang} onClick={() => setHapus(null)}>
              Batal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
