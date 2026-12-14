import { useCallback, useEffect, useMemo, useState } from 'react';
import { EyeOff, Filter, Loader2, RefreshCw, Save, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { NOT_CONFIGURED_MESSAGE } from '@/lib/supabase';
import {
  JEJAK_GRUP,
  JEJAK_RENTANG,
  bobot as lebarBatang,
  buangPengunjung,
  laporanPengunjung,
  setelanJejak,
  umur,
  type JejakDimensi,
  type JejakKartu,
  type JejakLaporan,
  type JejakMode,
} from '@/lib/pengunjung';
import { Sakelar } from '../fields';
import './pengunjung.css';

/**
 * Panel "Pengunjung": siapa yang membuka situs ini, memakai apa, dan melakukan apa.
 *
 * Semuanya datang dari SATU panggilan baca `public.laporan_pengunjung()` (migrasi 0025) —
 * panel ini tidak pernah menyentuh tabel `visitor_visits` langsung, jadi konsol tidak bisa
 * menelan seluruh riwayat kunjungan ke dalam memori peramban. Yang menulis hanya dua hal:
 * sakelar perekaman/masa simpan, dan penghapusan satu perangkat.
 *
 * Tidak ada alamat internet di layar ini karena tidak ada alamat internet di basis datanya:
 * "dari mana" berasal dari zona waktu dan rujukan yang dilaporkan peramban, dan itu ditebak —
 * karena seluruh judul kolom menyebut sumbernya, pembacaan yang salah tidak menyamar sebagai fakta.
 */

const ANGKA = new Intl.NumberFormat('id-ID');
const SATU = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const MODE_URUT: JejakMode[] = ['jam', 'hari', 'minggu', 'bulan'];
const POTONG = [10, 15, 25, 40];
/** Nilai kolom `situs` apa adanya (ditulis penangkap) → nama yang enak dibaca. */
const SITUS: Record<string, string> = { galeri: 'Galeri', karya: 'Halaman karya' };
/** Urutan sama dengan JEJAK_GRUP, dipakai bilah lompat dan jangkar bagiannya. */
const ID_GRUP = ['pv-asal', 'pv-alat', 'pv-halaman', 'pv-aksi'];

/** Bagian laporan ini panjang; bilah lompat menghemat gulir dari atas ke bawah. */
const LOMPAT: [string, string][] = [
  ['pv-seri', 'Deret'],
  ['pv-jam', 'Jam sibuk'],
  ['pv-asal', 'Dari mana'],
  ['pv-alat', 'Memakai apa'],
  ['pv-halaman', 'Halaman'],
  ['pv-aksi', 'Tindakan'],
  ['pv-kunjungan', 'Kunjungan'],
  ['pv-mutu', 'Mutu'],
  ['pv-setelan', 'Setelan'],
];

/** `awal` dari server adalah timestamp WIB TANPA penanda zona: dipecah per bagian, bukan new Date(). */
function tanggal(iso: string): { y: number; m: number; d: number; j: number; menit: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(iso || '');
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], j: +(m[4] ?? '0'), menit: +(m[5] ?? '0') };
}

/** "2026-12-14 09:12" → "14 Des 09.12". Jamnya tetap WIB karena string-nya memang dinding WIB. */
function capWib(iso: string): string {
  const t = tanggal(iso);
  if (!t) return iso || '—';
  const bulan = new Date(t.y, t.m - 1, 1).toLocaleDateString('id-ID', { month: 'short' });
  return `${t.d} ${bulan} ${String(t.j).padStart(2, '0')}.${String(t.menit).padStart(2, '0')}`;
}

/** Label periode dibuat di sini supaya namanya bahasa Indonesia; `label` dari SQL hanya cadangan. */
function labelPeriode(awal: string, mode: JejakMode, cadangan: string): string {
  const t = tanggal(awal);
  if (!t) return cadangan || '—';
  const bulan = new Date(t.y, t.m - 1, 1).toLocaleDateString('id-ID', { month: 'short' });
  if (mode === 'jam') return `${String(t.j).padStart(2, '0')} WIB`;
  if (mode === 'bulan') return `${bulan} ${t.y}`;
  return `${t.d} ${bulan}`;
}

function jam(waktu: string | null): string {
  if (!waktu) return 'belum ada';
  const d = new Date(waktu);
  if (Number.isNaN(d.getTime())) return waktu;
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function PanelPengunjung() {
  const [mode, setMode] = useState<JejakMode>('hari');
  const [rentang, setRentang] = useState(JEJAK_RENTANG.hari.bawaan);
  const [potong, setPotong] = useState(15);
  const [lap, setLap] = useState<JejakLaporan | null>(null);
  const [sedang, setSedang] = useState(true);
  const [muat, setMuat] = useState<Date | null>(null);
  const [pesan, setPesan] = useState('');
  const [saring, setSaring] = useState('');
  const [menunda, setMenunda] = useState<string | null>(null);
  const [menulis, setMenulis] = useState(false);
  /* Masa simpan disimpan sebagai teks: kotak angka yang kosong bukan berarti "nol hari",
     dan nilai yang belum disentuh tidak boleh ikut terkirim saat sakelar digeser. */
  const [hari, setHari] = useState('');

  const baca = useCallback(async () => {
    if (NOT_CONFIGURED_MESSAGE) {
      setLap({ ok: false, alasan: NOT_CONFIGURED_MESSAGE });
      setSedang(false);
      return;
    }
    setSedang(true);
    const hasil = await laporanPengunjung(mode, rentang, potong);
    setLap(hasil);
    setMuat(new Date());
    setSedang(false);
  }, [mode, rentang, potong]);

  useEffect(() => {
    void baca();
  }, [baca]);

  const siap = !!lap?.ok;
  const ditolak = !!lap && !lap.ok && lap.alasan === 'peran';
  const belum = !!lap && !lap.ok && !ditolak;
  const mati = siap && !!lap?.mati;
  const r = lap?.ringkas;
  const hariAktif = hari || String(lap?.simpan ?? 180);

  const daftar = useMemo(() => {
    const k = lap?.kunjungan ?? [];
    const q = saring.trim().toLowerCase();
    if (!q) return k;
    return k.filter(x =>
      [x.sidik, x.sesi, x.os, x.peramban, x.merek, x.model, x.zona, x.bahasa, x.negara, x.jaringan, x.asal, x.situs, ...(x.halaman ?? [])]
        .filter(Boolean)
        .some(nilai => String(nilai).toLowerCase().includes(q)),
    );
  }, [lap, saring]);

  const simpan = async (nyala: boolean, batas: number) => {
    setMenulis(true);
    const galat = await setelanJejak(nyala, batas);
    setPesan(
      galat
        ? `Gagal menyimpan setelan: ${galat}`
        : nyala
          ? 'Perekaman menyala — detak berikutnya dari halaman publik ikut tercatat.'
          : 'Perekaman MATI. Penangkap di halaman publik berhenti dikirim dan fungsi server menolak tanpa menulis apa pun.',
    );
    if (!galat) {
      setHari('');
      const hasil = await laporanPengunjung(mode, rentang, potong);
      setLap(hasil);
      setMuat(new Date());
    }
    setMenulis(false);
  };

  const buang = async (sidik: string) => {
    setMenulis(true);
    const hasil = await buangPengunjung(sidik);
    setMenunda(null);
    setPesan(
      hasil.ok
        ? `${hasil.hapus ?? 0} baris perangkat ${sidik.slice(0, 12)}… dibuang. Tindakan ini tidak bisa dibatalkan.`
        : `Gagal membuang: ${hasil.alasan ?? 'tidak diketahui'}`,
    );
    if (hasil.ok) {
      const ulang = await laporanPengunjung(mode, rentang, potong);
      setLap(ulang);
      setMuat(new Date());
    }
    setMenulis(false);
  };

  const cfg = JEJAK_RENTANG[mode];

  const lompat = (id: string) => {
    /* Gulirnya terjadi di dalam `.ad-utama`; `scrollIntoView` mengurus keduanya. */
    const perilaku = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById(id)?.scrollIntoView({ behavior: perilaku, block: 'start' });
  };

  return (
    <div className="ad-isi">
      <div className="ad-kepala">
        <Users className="size-4 text-primary" />
        <div>
          <h2>Pengunjung</h2>
          <p>
            Setiap orang yang membuka galeri atau halaman karya: dari mana, memakai apa, berapa lama, dan menekan apa.
            Dihitung di Postgres oleh <code>laporan_pengunjung()</code>, dibaca dalam satu panggilan.
          </p>
        </div>
        <div className="ad-kepala-aksi">
          <span className="ad-pv-waktu">{muat ? `Dimuat ${jam(muat.toISOString())}` : 'Belum dimuat'}</span>
          <Button variant="outline" size="sm" disabled={sedang || !!NOT_CONFIGURED_MESSAGE} onClick={() => void baca()}>
            <RefreshCw className={`size-3.5${sedang ? ' animate-spin' : ''}`} />
            Muat ulang
          </Button>
        </div>
      </div>

      <div className="ad-pv-saring">
        <div className="ad-pv-mode" role="group" aria-label="Cara mengelompokkan waktu">
          {MODE_URUT.map(m => (
            <button key={m} type="button" data-active={mode === m} onClick={() => {
              setMode(m);
              setRentang(JEJAK_RENTANG[m].bawaan);
            }}>
              {JEJAK_RENTANG[m].label}
            </button>
          ))}
        </div>
        <label className="ad-pv-kotak">
          <span>Periode</span>
          <select value={rentang} onChange={e => setRentang(Number(e.target.value))}>
            {cfg.opsi.map(n => (
              <option key={n} value={n}>
                {n} {mode === 'jam' ? 'jam' : mode === 'hari' ? 'hari' : mode === 'minggu' ? 'minggu' : 'bulan'}
              </option>
            ))}
          </select>
        </label>
        <label className="ad-pv-kotak">
          <span>Baris daftar</span>
          <select value={potong} onChange={e => setPotong(Number(e.target.value))}>
            {POTONG.map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {siap && (
          <span className="ad-pv-rentang">
            {lap?.awal} → {lap?.akhir} WIB · {lap?.zona}
          </span>
        )}
      </div>

      {mati && (
        <p className="ad-pv-mati">
          <EyeOff className="size-3.5" />
          Perekaman sedang dimatikan dari konsol. Angka di bawah adalah riwayat sebelum sakelar itu turun; tidak ada baris baru yang masuk.
        </p>
      )}

      {pesan && <p className="ad-pv-pesan">{pesan}</p>}

      {lap === null ? (
        <p className="ad-pv-waspada">
          <Loader2 className="size-3.5 animate-spin" /> Menghitung kunjungan…
        </p>
      ) : ditolak ? (
        <p className="ad-pv-waspada">
          <ShieldCheck className="size-3.5" />
          Fungsinya sudah ada tetapi menolak panggilan ini: gerbangnya <code>has_role(auth.uid(), 'admin')</code>. Masuk dengan akun
          pemilik, bukan dengan tautan baca.
        </p>
      ) : belum ? (
        <p className="ad-pv-waspada">
          <ShieldCheck className="size-3.5" />
          Hitungan belum bisa dibaca: <b>{lap.alasan || 'permintaan gagal'}</b>. Kalau pesannya menyebut fungsi atau tabel tidak
          ada, jalankan <code>supabase/migrations/0025_jejak_pengunjung.sql</code> di SQL Editor — penangkap halaman publik dan
          fungsi penulis lahir di berkas yang sama, jadi keduanya memang belum hidup sebelum migrasi itu ditempel.
        </p>
      ) : (
        <>
          <div className="ad-pv-kpi">
            {r && (
              <>
                <Kpi label="Pengunjung" nilai={ANGKA.format(r.pengunjung)} ket="perangkat berbeda di rentang ini" />
                <Kpi label="Kunjungan" nilai={ANGKA.format(r.kunjungan)} ket="sesi yang tercatat" />
                <Kpi label="Halaman dilihat" nilai={ANGKA.format(r.views)} ket="total pandangan halaman" />
                <Kpi label="Waktu dibaca" nilai={umur(r.detik)} ket="detik dengan tab terlihat" />
                <Kpi
                  label="Kelola masuk"
                  nilai={ANGKA.format(r.akun)}
                  ket={`${ANGKA.format(r.kunjungan - r.akun)} kunjungan tanpa akun`}
                />
                <Kpi label="Hari aktif" nilai={`${ANGKA.format(r.hariAktif)} / ${ANGKA.format(r.periode)}`} ket="hari yang ada isinya" />
                <Kpi label="Perangkat baru" nilai={ANGKA.format(lap.perangkatBaru ?? 0)} ket="pertama kali tercatat di rentang ini" />
                <Kpi
                  label="Halaman / kunjungan"
                  nilai={r.kunjungan > 0 ? SATU.format(r.views / r.kunjungan) : '—'}
                  ket="rata-rata satu sesi"
                />
              </>
            )}
          </div>

          <div className="ad-pv-chip">
            <span>
              Baris di tabel: <b>{ANGKA.format(lap.baris ?? 0)}</b>
            </span>
            <span>
              Perangkat sepanjang masa: <b>{ANGKA.format(lap.sidik ?? 0)}</b>
            </span>
            <span>
              Detak terakhir: <b>{jam(lap.detak ?? null)}</b> WIB
            </span>
            <span>
              Puncak jam: <b>{lap.puncakJam ?? 'belum ada'}</b>
            </span>
            <span>
              Masa simpan: <b>{ANGKA.format(lap.simpan ?? 180)} hari</b>
            </span>
          </div>

          <nav className="ad-pv-lompat" aria-label="Lompat ke bagian laporan">
            {LOMPAT.map(([id, label]) => (
              <button key={id} type="button" onClick={() => lompat(id)}>
                {label}
              </button>
            ))}
          </nav>

          <Seri rows={lap.seri ?? []} mode={mode} />
          <JamPeta rows={lap.jam ?? []} />

          {JEJAK_GRUP.map((g, i) => (
            <section key={g.judul} id={ID_GRUP[i]} className="ad-pv-grup">
              <div className="ad-pv-grup-kepala">
                <h4>{g.judul}</h4>
                <p>{g.catatan}</p>
              </div>
              <div className="ad-pv-dimensi">
                {g.isi.map(d => (
                  <Dimensi key={d.kunci} judul={d.judul} ket={d.ket} rows={lap.dimensi?.[d.kunci] ?? []} />
                ))}
              </div>
            </section>
          ))}

          <section id="pv-kunjungan" className="ad-pv-grup">
            <div className="ad-pv-grup-kepala">
              <h4>Kunjungan terakhir</h4>
              <p>
                Satu kartu = satu sesi perangkat, maksimal {ANGKA.format(Math.min(potong, 40))} baris. Fakta yang paling dicari ada di
                permukaan; sisanya di dalam “Rincian perangkat”.
              </p>
              <label className="ad-pv-cari">
                <Filter className="size-3" />
                <input
                  type="search"
                  value={saring}
                  placeholder="saring: android, /karya, Asia/Jakarta, a1b2c3…"
                  onChange={e => setSaring(e.target.value)}
                />
              </label>
            </div>
            {!daftar.length ? (
              <p className="ad-pv-kosong">
                {lap.kunjungan?.length ? `Tidak ada kunjungan yang cocok dengan “${saring}”.` : 'Belum ada satu pun baris kunjungan di rentang ini.'}
              </p>
            ) : (
              <div className="ad-pv-daftar">
                {daftar.map(k => (
                  <Kartu
                    key={k.sesi || k.sidik}
                    k={k}
                    menunda={menunda === k.sidik}
                    sibuk={menulis}
                    padaHapus={() => (menunda === k.sidik ? void buang(k.sidik) : setMenunda(k.sidik))}
                    padaBatal={() => setMenunda(null)}
                  />
                ))}
              </div>
            )}
          </section>

          {lap.mutu && (
            <section id="pv-mutu" className="ad-pv-grup">
              <div className="ad-pv-grup-kepala">
                <h4>Seberapa lengkap bacaannya</h4>
                <p>
                  Kolom yang kosong bukan kegagalan: peramban menolak sebagian keterangan (jaringan, merek perangkat, zona) dan kolomnya
                  sengaja dibiarkan kosong, tidak ditebak.
                </p>
              </div>
              <div className="ad-pv-chip">
                {(
                  [
                    ['Baris di rentang', lap.mutu.seluruh],
                    ['Sistem operasi terisi', lap.mutu.os],
                    ['Peramban terisi', lap.mutu.peramban],
                    ['Zona waktu terisi', lap.mutu.zona],
                    ['Bahasa terisi', lap.mutu.bahasa],
                    ['Layar terisi', lap.mutu.layar],
                    ['Jaringan terisi', lap.mutu.jaringan],
                    ['Rujukan terisi', lap.mutu.rujukan],
                    ['Punya tindakan', lap.mutu.aksi],
                    ['Lebih dari satu halaman', lap.mutu.banyakHalaman],
                  ] as [string, number][]
                ).map(([label, isi]) => (
                  <span key={label}>
                    {label}: <b>{`${ANGKA.format(isi)} / ${ANGKA.format(lap.mutu?.seluruh ?? 0)}`}</b>
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <section id="pv-setelan" className="ad-pv-setelan">
        <h4>Setelan perekaman</h4>
        <p>
          Dua nilai ini hidup di barisnya sendiri pada <code>site_info</code> (<code>jejak</code>, <code>jejak_hari</code>) dan sengaja
          tidak ikut tombol Simpan panel lain: draf dari tab yang terbuka lama tidak boleh menyalakan kembali pengukur yang baru
          dimatikan. Masa simpan ditegakkan oleh penulis itu sendiri dengan peluang dua persen per detak, jadi baris tua menyusut
          bertahap, bukan tepat pada detik ke-N.
        </p>
        <div className="ad-pv-setelan-baris">
          <Sakelar
            checked={siap ? !lap?.mati : true}
            label="Rekam kunjungan"
            onChange={next => void simpan(next, Number(hariAktif))}
          />
          <label className="ad-pv-kotak">
            <span>Baris dihapus setelah (hari)</span>
            <input type="number" min={7} max={730} step={1} value={hariAktif} disabled={!siap || menulis} onChange={e => setHari(e.target.value)} />
          </label>
          <Button
            variant="outline"
            size="sm"
            disabled={!siap || menulis || hari === '' || Number(hariAktif) === (lap?.simpan ?? 180)}
            onClick={() => void simpan(!lap?.mati, Number(hariAktif))}
          >
            {menulis ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            Simpan masa simpan
          </Button>
          {hari !== '' && (
            <Button variant="ghost" size="sm" disabled={menulis} onClick={() => setHari('')}>
              Buang draf
            </Button>
          )}
        </div>
        <p className="ad-pv-halus">
          Rentang 7–730 hari ditegakkan oleh CHECK basis data. Nilai di bawah 7 membuat laporan mingguan kosong, jadi angka sekecil
          apa pun tetap dijepit, bukan ditolak diam-diam.
        </p>
      </section>
    </div>
  );
}

function Kpi({ label, nilai, ket }: { label: string; nilai: string; ket: string }) {
  return (
    <div className="ad-pv-kpi-kartu">
      <span className="ad-pv-mikro">{label}</span>
      <b>{nilai}</b>
      <small>{ket}</small>
    </div>
  );
}

/** Deret waktu: batang kembar (pengunjung + kunjungan) plus tabelnya supaya angkanya bisa dibaca persis. */
function Seri({ rows, mode }: { rows: NonNullable<JejakLaporan['seri']>; mode: JejakMode }) {
  const tinggi = 104;
  const maks = Math.max(0, ...rows.map(s => Math.max(s.orang, s.sesi)));
  const langkah = Math.max(1, Math.ceil(rows.length / 12));
  const adaIsi = rows.some(s => s.sesi > 0);
  return (
    <section id="pv-seri" className="ad-pv-grup">
      <div className="ad-pv-grup-kepala">
        <h4>Per {mode === 'jam' ? 'jam' : mode === 'hari' ? 'hari' : mode === 'minggu' ? 'minggu' : 'bulan'}</h4>
        <p>Periode yang kosong tetap dikirim sebagai nol, jadi grafik tidak pernah menyamar sebagai “tidak ada waktu”.</p>
        <div className="ad-pv-keterangan">
          <span>
            <i className="is-orang" /> pengunjung
          </span>
          <span>
            <i className="is-sesi" /> kunjungan
          </span>
        </div>
      </div>
      {!rows.length ? (
        <p className="ad-pv-kosong">Deretnya kosong — fungsi belum mengembalikan satu pun periode.</p>
      ) : (
        <>
          <div className="ad-pv-batang" style={{ height: tinggi }}>
            {rows.map((s, i) => (
              <div
                key={s.awal || i}
                className="ad-pv-batang-kol"
                title={`${labelPeriode(s.awal, mode, s.label)} · ${s.orang} pengunjung · ${s.sesi} kunjungan · ${s.views} halaman · ${umur(s.detik)}`}
              >
                <span className="ad-pv-batang-pasang">
                  <i className="is-orang" style={{ height: `${lebarBatang(s.orang, maks)}%` }} />
                  <i className="is-sesi" style={{ height: `${lebarBatang(s.sesi, maks)}%` }} />
                </span>
                <span className={`ad-pv-batang-label${i % langkah === 0 ? '' : ' is-hilang'}`}>{labelPeriode(s.awal, mode, s.label)}</span>
              </div>
            ))}
          </div>
          {!adaIsi && (
            <p className="ad-pv-kosong">
              Semua periode masih nol. Wajar kalau migrasinya baru ditempel: baris mulai muncul begitu ada yang membuka situs.
            </p>
          )}
          <div className="ad-pv-gulir">
            <table className="ad-pv-tabel">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Pengunjung</th>
                  <th>Kunjungan</th>
                  <th>Halaman</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={`t-${s.awal || i}`}>
                    <td>{labelPeriode(s.awal, mode, s.label)}</td>
                    <td>{ANGKA.format(s.orang)}</td>
                    <td>{ANGKA.format(s.sesi)}</td>
                    <td>{ANGKA.format(s.views)}</td>
                    <td>{umur(s.detik)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Peta 24 jam WIB. Deretnya selalu 24 kolom dari server, jadi jam yang sepi terlihat sepi. */
function JamPeta({ rows }: { rows: NonNullable<JejakLaporan['jam']> }) {
  const maks = Math.max(0, ...rows.map(j => j.sesi));
  return (
    <section id="pv-jam" className="ad-pv-grup">
      <div className="ad-pv-grup-kepala">
        <h4>Jam sibuk (WIB)</h4>
        <p>Tinggi batang = jumlah kunjungan yang berakhir di jam itu; label ditulis tiap tiga jam supaya muat.</p>
      </div>
      {!rows.length ? (
        <p className="ad-pv-kosong">Belum ada data jam.</p>
      ) : (
        <div className="ad-pv-batang is-jam">
          {rows.map(j => (
            <div
              key={j.jam}
              className="ad-pv-batang-kol"
              title={`${String(j.jam).padStart(2, '0')}:00–${String(j.jam).padStart(2, '0')}:59 WIB · ${j.sesi} kunjungan`}
            >
              <span className="ad-pv-batang-tunggal">
                <i style={{ height: `${lebarBatang(j.sesi, maks)}%` }} />
              </span>
              <span className={`ad-pv-batang-label${j.jam % 3 === 0 ? '' : ' is-hilang'}`}>{String(j.jam).padStart(2, '0')}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Satu tabel dimensi: kunci, batang, kunjungan, orang, kejadian, persentase dari SELURUH dimensi. */
function Dimensi({ judul, ket, rows }: { judul: string; ket: string; rows: JejakDimensi[] }) {
  const maks = Math.max(0, ...rows.map(r => r.sesi));
  const adaKejadian = rows.some(r => r.jumlah !== r.sesi);
  return (
    <div className="ad-pv-dim">
      <div className="ad-pv-dim-kepala">
        <h5 title={ket}>{judul}</h5>
        <span className="ad-pv-mikro">{rows.length ? `${rows.length} baris` : 'kosong'}</span>
      </div>
      {!rows.length ? (
        <p className="ad-pv-kosong">Belum ada yang tercatat untuk kolom ini.</p>
      ) : (
        <table className="ad-pv-tabel">
          <thead>
            <tr>
              <th>{judul}</th>
              <th>Bobot</th>
              <th>Kun.</th>
              <th>Orang</th>
              {adaKejadian && <th>Kej.</th>}
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(b => (
              <tr key={b.kunci}>
                <td title={`${b.kunci || '(tanpa keterangan)'} — ${ket}`}>{b.kunci || '(tanpa keterangan)'}</td>
                <td>
                  <span className="ad-pv-dim-batang">
                    <i style={{ width: `${lebarBatang(b.sesi, maks)}%` }} />
                  </span>
                </td>
                <td>{ANGKA.format(b.sesi)}</td>
                <td>{ANGKA.format(b.orang)}</td>
                {adaKejadian && <td>{ANGKA.format(b.jumlah)}</td>}
                <td>{SATU.format(b.bagian)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="ad-pv-halus">
        Dipotong ke baris teratas panggilan ini, tetapi persennya dihitung dari SELURUH dimensi — jadi kolom % tidak harus menjumlah
        100 karena satu perangkat bisa muncul di dua kategori.
      </p>
    </div>
  );
}

/**
 * Kartu satu kunjungan. Yang dicari pengelola (berapa lama, membuka apa, perangkat apa) tampil
 * langsung; sifat yang jarang dipakai dan yang bolong ada di <details> supaya daftar tetap digulir cepat.
 */
function Kartu({
  k,
  menunda,
  sibuk,
  padaHapus,
  padaBatal,
}: {
  k: JejakKartu;
  menunda: boolean;
  sibuk: boolean;
  padaHapus: () => void;
  padaBatal: () => void;
}) {
  const halaman = k.halaman ?? [];
  const aksi = Object.entries(k.aksi ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <article className={`ad-pv-kartu${k.perdana ? ' is-perdana' : ''}`}>
      <header>
        <span className="ad-pv-kartu-waktu">
          {capWib(k.akhir)} WIB
          {k.perdana && <em>perdana</em>}
          {!k.perdana && <em>ke-{k.ke}</em>}
        </span>
        <span className="ad-pv-kartu-ringkas">
          {k.views} halaman · {umur(k.detik)} · gulir {k.gulir}%
        </span>
      </header>

      <div className="ad-pv-fakta">
        <Fakta label="Situs" nilai={SITUS[k.situs] ?? (k.situs || '—')} />
        <Fakta label="Peramban" nilai={k.peramban || '—'} />
        <Fakta label="Sistem" nilai={k.os || '—'} />
        <Fakta label="Platform" nilai={`${k.platform || '—'} · ${k.bahasa || '—'}`} />
        <Fakta label="Negara dugaan" nilai={k.negara || 'tidak terbaca'} />
        <Fakta label="Zona" nilai={`${k.zona || '—'}${k.off === null ? '' : ` · ${k.off > 0 ? '+' : ''}${k.off}m`}`} />
        <Fakta label="Jalan masuk" nilai={k.jalan || '—'} />
        <Fakta label="Rujukan" nilai={k.asal || '—'} />
        <Fakta label="Kampanye" nilai={k.kanal || '—'} />
        <Fakta label="Keadaan akun" nilai={k.akun ? 'masuk sebagai pengelola' : 'tanpa akun'} />
        <Fakta label="Layar" nilai={`${k.layar || '—'} · ${k.viewport || '—'}`} />
        <Fakta label="Jaringan" nilai={k.jaringan || '—'} />
        <Fakta label="Sidik perangkat" nilai={k.sidik ? `${k.sidik.slice(0, 12)}…` : '—'} mono />
        <Fakta label="Mulai sesi" nilai={capWib(k.mulai)} />
      </div>

      {aksi.length > 0 && (
        <div className="ad-pv-aksi">
          {aksi.map(([nama, n]) => (
            <span key={nama}>
              {nama} <b>{n}</b>
            </span>
          ))}
        </div>
      )}

      <details>
        <summary>Rincian perangkat &amp; alamat yang disentuh</summary>
        <div className="ad-pv-fakta is-kaya">
          <Fakta label="Merek" nilai={k.merek || '—'} />
          <Fakta label="Model" nilai={k.model || '—'} />
          <Fakta label="Arsitektur" nilai={k.arsitektur || '—'} />
          <Fakta label="Rasio piksel" nilai={k.dpr == null ? '—' : SATU.format(k.dpr)} />
          <Fakta label="Inti CPU" nilai={k.inti == null ? '—' : ANGKA.format(k.inti)} />
          <Fakta label="Memori" nilai={k.memori == null ? '—' : `${SATU.format(k.memori)} GB`} />
          <Fakta label="Layar sentuh" nilai={k.sentuh == null ? '—' : k.sentuh ? 'ya' : 'tidak'} />
          <Fakta label="Mode gelap" nilai={k.gelap == null ? '—' : k.gelap ? 'ya' : 'tidak'} />
          <Fakta label="RTT" nilai={k.rtt == null ? '—' : `${ANGKA.format(k.rtt)} ms`} />
          <Fakta label="Downlink" nilai={k.downlink == null ? '—' : `${SATU.format(k.downlink)} Mb/s`} />
          <Fakta label="Akhir detak" nilai={capWib(k.akhir)} />
          <Fakta label="Nomor sesi" nilai={k.sesi || '—'} mono />
        </div>
        {halaman.length > 0 && (
          <div className="ad-pv-alamat">
            {halaman.map((h, i) => (
              <span key={`${h}-${i}`}>
                {i + 1}. {h || '/'}
              </span>
            ))}
          </div>
        )}
        {halaman.length >= 12 && <p className="ad-pv-halus">Urutan alamat hanya menyimpan 12 kemunculan pertama per sesi.</p>}
        <p className="ad-pv-halus">
          Alamat internet tidak disimpan untuk kunjungan mana pun, jadi kartu ini tidak akan pernah menampilkannya — “negara” dan
          “zona” adalah dugaan dari peramban.
        </p>
      </details>

      <footer className="ad-pv-kartu-kaki">
        {menunda ? (
          <>
            <span>Buang semua baris perangkat ini?</span>
            <button type="button" disabled={sibuk} onClick={padaHapus}>
              Ya, buang
            </button>
            <button type="button" className="is-halus" disabled={sibuk} onClick={padaBatal}>
              Batal
            </button>
          </>
        ) : (
          <button type="button" className="is-bahaya" disabled={sibuk} onClick={padaHapus}>
            Buang perangkat ini
          </button>
        )}
      </footer>
    </article>
  );
}

function Fakta({ label, nilai, mono }: { label: string; nilai: string; mono?: boolean }) {
  return (
    <div className="ad-pv-fakta-kotak">
      <span className="ad-pv-mikro">{label}</span>
      <b className={mono ? 'is-mono' : undefined} title={nilai}>
        {nilai}
      </b>
    </div>
  );
}
