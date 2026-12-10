import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Loader2, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Isian } from '../fields';
import { bacaPortofolio, simpanPortofolio } from '@/lib/gallery';
import { PORTO_GRUP, portoAwal, portoBersih, type PortoData } from '@/lib/porto';
import './portofolio.css';

/**
 * Suntingan halaman /portofolio.html, dipisah dari draf galeri: panel ini menulis
 * barisnya sendiri (`jenis: 'langsung'`) supaya isi halaman karya tidak ikut terbawa
 * tombol Simpan halaman depan. Daftar medannya tidak ditulis di sini — semuanya diambil
 * dari PORTO_GRUP di src/lib/porto.ts, satu sumber yang sama dengan yang dipakai
 * src/portofolio.ts saat memasang nilai ke DOM.
 *
 * Kolomnya tidak dibiarkan kosong: teks yang terazan di halaman dibaca lewat
 * `portoAwal()` dan menjadi nilai awal tiap medan. Yang masuk basis data hanya medan yang
 * isinya benar-benar berbeda dari HTML, jadi baris jsonb tetap berisi suntingan saja.
 */
const TOTAL_MEDAN = PORTO_GRUP.reduce((n, g) => n + g.medan.length, 0);
const SEMUA_GRUP = PORTO_GRUP.map(g => g.judul);

export function PanelPortofolio() {
  const [isi, setIsi] = useState<PortoData | null>(null);
  const [awal, setAwal] = useState<PortoData>({});
  const [tersimpan, setTersimpan] = useState<PortoData>({});
  const [sedang, setSedang] = useState<'muat' | 'siap' | 'menulis'>('muat');
  const [pesan, setPesan] = useState('');
  const [buka, setBuka] = useState<string[]>([PORTO_GRUP[0].judul]);

  useEffect(() => {
    let hidup = true;
    void bacaPortofolio()
      .then(data => {
        if (!hidup) return;
        setIsi(data);
        setTersimpan(data);
        setSedang('siap');
      })
      .catch(() => {
        if (!hidup) return;
        setIsi({});
        setTersimpan({});
        setSedang('siap');
        setPesan('Suntingan belum bisa dibaca — periksa migrasi 0023.');
      });
    return () => {
      hidup = false;
    };
  }, []);

  /* Teks bawaan dibaca dari berkas HTML yang sama yang dilihat pengunjung dan mesin cari,
     bukan disalin ke kode: halaman diubah tanpa menyentuh konsol pun ikut terbaca di sini. */
  useEffect(() => {
    let hidup = true;
    fetch('/portofolio.html')
      .then(jawab => (jawab.ok ? jawab.text() : Promise.reject(new Error('html tidak terbaca'))))
      .then(teks => {
        if (!hidup) return;
        setAwal(portoAwal(new DOMParser().parseFromString(teks, 'text/html')));
      })
      .catch(() => {
        if (hidup) setPesan('Teks halaman tidak terbaca — kolom ditampilkan kosong.');
      });
    return () => {
      hidup = false;
    };
  }, []);

  const terisi = useMemo(() => new Set(Object.keys(isi ?? {})), [isi]);
  const kotor = useMemo(() => JSON.stringify(isi ?? {}) !== JSON.stringify(tersimpan), [isi, tersimpan]);
  const semuaBuka = buka.length === SEMUA_GRUP.length;

  const ganti = (kunci: string, nilai: string) => {
    setIsi(sebelum => {
      const nanti = { ...(sebelum ?? {}) };
      const bersih = nilai.trim();
      /* Sama dengan teks HTML berarti tidak ada yang ditimpa: kunci buang supaya baris tetap ramping. */
      if (bersih && bersih !== (awal[kunci] ?? '')) nanti[kunci] = bersih;
      else delete nanti[kunci];
      return nanti;
    });
    setPesan('');
  };

  const simpan = async () => {
    setSedang('menulis');
    try {
      const bersih = portoBersih(isi ?? {});
      await simpanPortofolio(bersih);
      setIsi(bersih);
      setTersimpan(bersih);
      setPesan(`Tersimpan · ${Object.keys(bersih).length} medan`);
    } catch (galat) {
      setPesan(galat instanceof Error ? galat.message : 'Gagal menyimpan.');
    } finally {
      setSedang('siap');
    }
  };

  const kosong = () => {
    setIsi({});
    setPesan('Semua medan dikosongkan — tekan Simpan untuk kembali ke teks HTML.');
  };

  if (sedang === 'muat' || isi === null) {
    return (
      <div className="ad-isi">
        <div className="ad-kepala">
          <FileText className="size-4 text-primary" />
          <div>
            <h2>Halaman portofolio</h2>
            <p>Memuat suntingan halaman karya…</p>
          </div>
        </div>
        <p className="ad-porto-waspada">
          <Loader2 className="size-3.5 animate-spin" /> Menunggu baris portofolio.
        </p>
      </div>
    );
  }

  return (
    <div className="ad-isi">
      <div className="ad-kepala">
        <FileText className="size-4 text-primary" />
        <div>
          <h2>Halaman portofolio</h2>
          <p>
            Isi <code>/portofolio.html</code> — menu atas, judul, kartu karya, kemampuan, cara kerja, tanya-jawab, dan tautan
            garis kaki. Terpisah dari pengaturan galeri: apa yang Anda ketik di sini hanya mengubah halaman karya.
          </p>
        </div>
      </div>

      <p className="ad-porto-waspada">
        Setiap kolom sudah diisi dengan teks yang terazan di halaman — <b>yang berubah saja</b> yang disimpan. Medan yang
        kembali sama dengan teks HTML dilepas dari basis data, jadi halaman tetap terbaca mesin cari apa adanya. Kartu karya
        tidak bisa ditambah atau dihapus dari sini karena angka "enam" disebut di judul bagian, badge, jawaban FAQ, dan data
        terstruktur.
      </p>

      <div className="ad-porto-bar">
        <span className="ad-porto-hitam">
          {Object.keys(awal).length} dari {TOTAL_MEDAN} medan terbaca dari HTML · {terisi.size} ditimpa
        </span>
        <Button variant="ghost" size="sm" onClick={() => setBuka(semuaBuka ? [] : SEMUA_GRUP)}>
          {semuaBuka ? 'Tutup semua' : 'Buka semua'}
        </Button>
        <a className="ad-porto-buka" href="/portofolio.html" target="_blank" rel="noopener">
          <ExternalLink className="size-3.5" /> Lihat halaman
        </a>
        <Button variant="ghost" size="sm" onClick={kosong} disabled={!terisi.size}>
          <RotateCcw className="size-3.5" /> Buang suntingan
        </Button>
        <Button size="sm" onClick={() => void simpan()} disabled={!kotor || sedang === 'menulis'}>
          <Save className="size-3.5" /> {sedang === 'menulis' ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </div>

      {pesan && <p className={`ad-porto-status${kotor ? ' is-kotor' : ''}`}>{pesan}</p>}

      {PORTO_GRUP.map(grup => {
        const sunting = grup.medan.filter(m => terisi.has(m.kunci)).length;
        const terbuka = buka.includes(grup.judul);
        return (
          <section key={grup.judul} className={`ad-grup ad-porto${terbuka ? ' is-buka' : ''}`}>
            <header className="ad-grup-kepala">
              <button
                type="button"
                className="ad-porto-klik"
                aria-expanded={terbuka}
                onClick={() => setBuka(sebelum => (terbuka ? sebelum.filter(x => x !== grup.judul) : [...sebelum, grup.judul]))}
              >
                <span className="ad-porto-panah" data-aktif={terbuka || undefined} aria-hidden="true" />
                <h3>{grup.judul}</h3>
                <span className="ad-porto-jumlah">{grup.medan.length} medan</span>
                <span className={`ad-porto-angka${sunting ? ' is-isi' : ''}`}>{sunting ? `${sunting} ditimpa` : 'teks HTML'}</span>
              </button>
              {grup.petunjuk && <p>{grup.petunjuk}</p>}
            </header>
            {terbuka && (
              <div className="ad-grup-isi ad-porto-kisi">
                {grup.medan.map(medan => {
                  const isiMedan = isi[medan.kunci] ?? awal[medan.kunci] ?? '';
                  const ditimpa = terisi.has(medan.kunci);
                  return (
                    <div key={medan.kunci} className={`ad-porto-medan${ditimpa ? ' is-beda' : ''}`}>
                      <Isian
                        label={medan.label}
                        petunjuk={medan.petunjuk}
                        value={isiMedan}
                        jenis={medan.sifat === 'href' ? 'alamat' : medan.uraian ? 'uraian' : 'teks'}
                        max={medan.maks ?? (medan.uraian ? 900 : 240)}
                        placeholder={awal[medan.kunci] || 'kosong = pakai teks HTML'}
                        onChange={nilai => ganti(medan.kunci, nilai)}
                      />
                      {ditimpa && (
                        <button type="button" className="ad-porto-silang" onClick={() => ganti(medan.kunci, '')} title="Kembalikan teks HTML">
                          <RotateCcw className="size-3" /> HTML
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
