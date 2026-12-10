import { useState } from 'react';
import { ExternalLink, Link2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { adalahTaut } from '@/lib/settings';
import { tautanAman } from '@/lib/tautan';
import { Baris, Grup, Isian, Sakelar } from '../fields';
import { useAdmin } from '../store';
import { tukarKunci } from './konten';
import './konten.css';

/**
 * Baris `taut:` pada site_menus: tiga contoh layanan yang pernah dikerjakan di luar galeri ini.
 * Alamatnya tidak dirender di bilah atas galeri — daftar inilah satu-satunya tempat tautan itu
 * dibaca, lengkap sebagai deskripsi tiap baris.
 */
export function PanelTautan() {
  const { draft, menuBaru, tambahTautan, hapusTautan, setSemua } = useAdmin();
  const daftar = Object.keys(draft.menus).filter(adalahTaut).map(key => ({ key, ...draft.menus[key] }));
  const [nama, setNama] = useState('');
  const [alamat, setAlamat] = useState('');
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<string | null>(null);

  const sah = tautanAman(alamat);
  const aktif = daftar.filter(m => m.on && tautanAman(m.link));
  const hanyaAdmin = aktif.filter(m => m.adminOnly).length;

  function buat(e: React.FormEvent) {
    e.preventDefault();
    setTerbuka(tambahTautan(nama, alamat));
    setNama('');
    setAlamat('');
  }

  return (
    <div className="ad-isi">
      <div className="ad-kepala">
        <Link2 className="size-4 text-primary" />
        <div>
          <h2>Tautan luar</h2>
          <p>
            Setiap baris ditulis di <code>site_menus</code> dengan kunci <code>taut:&lt;nama&gt;</code>. Isinya situs yang
            pernah kami kerjakan <b>di luar galeri ini</b> — dipakai sebagai data portofolio supaya orang tahu jenis layanan
            yang tersedia, bukan bagian dari situs ini. Karena itu alamatnya <b>tidak ditampilkan di bilah atas galeri</b>:
            daftar ini satu-satunya tempat ia dibaca, sebagai nama, alamat, dan catatan. Alamat boleh <code>/relatif</code>,{' '}
            <code>#hash</code>, atau <code>https://penuh</code>.
          </p>
        </div>
      </div>

      <form className="ad-hal-buat" onSubmit={buat}>
        <input
          type="text"
          maxLength={60}
          value={nama}
          placeholder="Nama menu, mis. Sistem Administrasi"
          onChange={e => setNama(e.target.value)}
          aria-label="Nama tautan baru"
        />
        <input
          type="text"
          inputMode="url"
          maxLength={500}
          value={alamat}
          placeholder="https://..., /ceopusat/, atau #/hal/nama"
          onChange={e => setAlamat(e.target.value)}
          aria-label="Alamat tautan baru"
        />
        <Button size="sm" type="submit" disabled={!nama.trim() || !sah}>
          <Plus className="size-3.5" />
          Tambah tautan
        </Button>
      </form>

      {alamat.trim() && !sah && (
        <p className="ad-hal-wanti">
          Alamat <code>{alamat.trim().slice(0, 60)}</code> belum diterima. Harus diawali <code>/</code> (satu garis
          miring), <code>#</code>, atau <code>https://</code>, dan tanpa spasi atau tanda kutip.
        </p>
      )}

      {!daftar.length ? (
        <p className="ad-kosong">Belum ada baris tautan. Jalankan <code>supabase/migrations/0009_tautan_bilah.sql</code> lalu <code>0010_tautan_portofolio.sql</code> untuk memasang tiga contoh layanan.</p>
      ) : (
        <Grup
          judul={`Daftar tautan (${daftar.length})`}
          petunjuk={`${aktif.length} dari ${daftar.length} baris menyala dan beralamat sah, ${hanyaAdmin} ditandai hanya-admin. Panah menyusun urutan baris di daftar ini.`}
        >
          {daftar.map((m, i) => {
            const alamatSah = tautanAman(m.link);
            return (
              <details key={m.key} className="ad-teks" open={terbuka === m.key}>
                <summary onClick={() => setTerbuka(m.key)}>
                  <span className="ad-teks-nama">
                    {m.label}
                    {m.adminOnly && <ShieldCheck className="size-3.5" aria-label="Hanya admin" />}
                  </span>
                  <span className="ad-teks-isi">
                    {(alamatSah || m.link || '— tanpa alamat —') + (m.hint ? ` — ${m.hint}` : '')}
                  </span>
                  <span className="ad-hal-slug">{m.key}</span>
                  <span className="ad-teks-tuas" onClick={e => e.preventDefault()}>
                    <Switch checked={m.on} onChange={on => menuBaru(m.key, { on })} label={m.label} />
                  </span>
                </summary>
                <div className="ad-teks-badan">
                  <Isian label="Nama baris" petunjuk="Judul yang dibaca di daftar ini; bilah atas galeri tidak lagi memakainya." max={60} value={m.label} onChange={label => menuBaru(m.key, { label })} />
                  <Isian
                    label="Alamat tujuan"
                    jenis="alamat"
                    max={500}
                    placeholder="https://situsanda.com"
                    value={m.link}
                    petunjuk={alamatSah ? 'Disimpan apa adanya, hanya https, /relatif, dan #hash yang diterima.' : 'Belum sah — alamat tidak bisa dibuka dari baris ini sampai betul.'}
                    onChange={link => menuBaru(m.key, { link })}
                  />
                  <Isian label="Catatan" petunjuk="Baris hint pada tabel, hanya dibaca di konsol." max={160} value={m.hint} onChange={hint => menuBaru(m.key, { hint })} />
                  <Baris label="Hanya untuk akun admin" petunjuk="Penanda pada baris ini saja, untuk memisahkan alamat internal. Barisnya tetap terbaca publik lewat REST — yang menjaga /ceopusat tetap RLS.">
                    <Sakelar checked={m.adminOnly} onChange={adminOnly => menuBaru(m.key, { adminOnly })} label={`Tandai ${m.label} hanya-admin`} />
                  </Baris>
                  <Baris label="Uji dan urutan">
                    <span className="ad-hal-alamat">
                      {alamatSah && (
                        <a href={m.link} target="_blank" rel="noopener noreferrer" title="Buka alamat ini">
                          <ExternalLink className="size-3.5" />
                          Buka
                        </a>
                      )}
                      <span className="ad-hal-aksi">
                        <button
                          type="button"
                          title="Tukar dengan tautan di atasnya"
                          disabled={i === 0}
                          onClick={() => setSemua({ ...draft, menus: tukarKunci(draft.menus, m.key, daftar[i - 1].key) })}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          title="Tukar dengan tautan di bawahnya"
                          disabled={i === daftar.length - 1}
                          onClick={() => setSemua({ ...draft, menus: tukarKunci(draft.menus, m.key, daftar[i + 1].key) })}
                        >
                          ↓
                        </button>
                        {konfirmasi === m.key ? (
                          <>
                            <button type="button" className="is-berbahaya" onClick={() => { hapusTautan(m.key); setKonfirmasi(null); setTerbuka(null); }}>
                              Yakin, hapus
                            </button>
                            <button type="button" onClick={() => setKonfirmasi(null)}>Batal</button>
                          </>
                        ) : (
                          <button type="button" className="is-berbahaya" title="Hapus baris tautan ini" onClick={() => setKonfirmasi(m.key)}>
                            <Trash2 className="size-3.5" />
                            Hapus
                          </button>
                        )}
                      </span>
                    </span>
                  </Baris>
                  {konfirmasi === m.key && (
                    <p className="ad-hal-wanti">
                      Baris <code>{m.key}</code> dibuang dari <code>site_menus</code> setelah tombol Simpan ditekan. Nama situsnya
                      sendiri tidak ikut terhapus.
                    </p>
                  )}
                </div>
              </details>
            );
          })}
        </Grup>
      )}

      <p className="ad-catat">
        Halaman buatan admin tetap punya menunya sendiri di panel <b>Halaman</b> (kunci <code>hal:</code>) — itulah satu-satunya
        yang dirender di bilah atas galeri. Daftar di sini hanya bahan presentasi layanan: tidak muncul di halaman depan, jadi
        salin alamatnya dari baris terkait atau buka lewat tombol <b>Buka</b>. Alamat konsol dan repositori sengaja tidak
        didaftar lagi — konsol tetap terbuka lewat tombol setelan di galeri dan <code>/ceopusat/</code>.
      </p>
    </div>
  );
}
