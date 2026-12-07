import { ArrowLeft, FileQuestion } from 'lucide-react';
import type { CSSProperties } from 'react';
import { fontStackOf, type HalamanKustom as Halaman } from '@/lib/settings';
import { bahasaAktif, t, teksBebasTampil } from '@/lib/bahasa';

/** Gaya warna + huruf satu baris site_texts; nilai kosong berarti ikut tema. */
function gayaTeks(setting?: { color: string; font: string }): CSSProperties {
  if (!setting) return {};
  const stack = fontStackOf(setting.font);
  return {
    ...(setting.color ? { color: setting.color } : {}),
    ...(stack ? { fontFamily: stack } : {}),
  };
}

/**
 * Halaman buatan admin. Isinya dibaca apa adanya (bukan HTML), jadi tanda kurung sudut
 * pun hanya menjadi teks — tidak ada skrip yang bisa ikut berjalan. Teks halaman ikut
 * bahasa: versi Inggris bila admin mengisinya, selainnya teks Indonesia.
 */
export function TampilanHalaman({ halaman }: { halaman: Halaman | null }) {
  if (!halaman) {
    return (
      <section className="hal-kustom">
        <a className="hal-balik" href="#/">
          <ArrowLeft className="size-3.5" />
          {t('kembali')}
        </a>
        <div className="hal-kosong">
          <FileQuestion className="size-8" />
          <h1>{t('halBelum')}</h1>
          <p>{t('halBelumIsi')}</p>
        </div>
      </section>
    );
  }

  const judulTampil = teksBebasTampil(halaman.judul);
  const isiTampil = teksBebasTampil(halaman.isi);
  const namaTampil = bahasaAktif() === 'en' ? halaman.menu.en.trim() || halaman.menu.label : halaman.menu.label;
  const paras = isiTampil.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  return (
    <section className="hal-kustom" aria-label={judulTampil || namaTampil}>
      <a className="hal-balik" href="#/">
        <ArrowLeft className="size-3.5" />
        {t('kembali')}
      </a>
      {halaman.judul.visible && judulTampil && (
        <h1 className="hal-judul" style={gayaTeks(halaman.judul)}>
          {judulTampil}
        </h1>
      )}
      {halaman.isi.visible && paras.length > 0 && (
        <div className="hal-isi" style={gayaTeks(halaman.isi)}>
          {paras.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
      {halaman.isi.visible && !paras.length && <p className="hal-kosong-isi">{t('halKosong')}</p>}
    </section>
  );
}
