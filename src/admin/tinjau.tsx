import { useRef } from 'react';
import { ListChecks, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { pakaiJebakanFokus } from '@/lib/fokus';
import { bedaKonten, jumlahBeda } from '@/lib/beda';
import type { SiteContent } from '@/lib/settings';

interface Props {
  /** Isi database saat ini. */
  awalan: SiteContent;
  /** Draf yang ada di layar sekarang. */
  draf: SiteContent;
  sedang: boolean;
  padaBatal: () => void;
  padaSimpan: () => void;
}

/**
 * Pagar terakhir sebelum tulisan masuk ke database: satu tombol Simpan menulis
 * enam tabel sekaligus untuk SEMUA pengunjung, jadi perubahan yang tidak sengaja
 * (tuas "Tampil" mati, slider terkgeser, nomor WhatsApp terhapus) harus bisa dilihat
 * sebelum ditekan, bukan sesudah disesali.
 *
 * Nilainya dihitung ulang tiap render dari `awalan`/`draf` — tidak ada state
 * perantara yang bisa tertinggal satu langkah di belakang tombol.
 */
export function TinjauSimpan({ awalan, draf, sedang, padaBatal, padaSimpan }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  pakaiJebakanFokus(true, wadah);
  const grup = bedaKonten(awalan, draf);
  const total = jumlahBeda(grup);

  return (
    <div className="ad-layar" role="presentation" onClick={e => (e.target === e.currentTarget ? padaBatal() : undefined)}>
      <div ref={wadah} className="ad-tinjau" role="alertdialog" aria-modal="true" aria-labelledby="ad-tinjau-judul">
        <header className="ad-tinjau-atas">
          <span className="ad-tinjau-lencana" aria-hidden="true">
            <ListChecks className="size-4" />
          </span>
          <div>
            <h2 id="ad-tinjau-judul">
              {total ? `${total} perubahan menunggu` : 'Tidak ada yang berubah'}
            </h2>
            <p>
              {total
                ? 'Kirinya isi database, kanannya draf Anda. Simpan akan menulis semuanya untuk semua pengunjung.'
                : 'Draf sudah sama dengan database. Tidak ada yang perlu ditulis.'}
            </p>
          </div>
          <Button variant="ghost" size="icon" data-fokus-awal aria-label="Tutup tinjauan" title="Tutup (Esc)" onClick={padaBatal}>
            <X className="size-4" />
          </Button>
        </header>

        <div className="ad-tinjau-isi">
          {grup.map(g => (
            <section key={g.id} className="ad-tinjau-grup">
              <h3>
                {g.label}
                <em>{g.baris.length}</em>
              </h3>
              <ul>
                {g.baris.map((b, i) => (
                  <li key={`${g.id}-${b.kunci}-${i}`} data-jenis={b.jenis}>
                    <b>{b.kunci}</b>
                    <span className="ad-tinjau-nilai">
                      <del>{b.sebelum}</del>
                      <i aria-hidden="true">→</i>
                      <ins>{b.sesudah}</ins>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!grup.length && (
            <p className="ad-tinjau-kosong">
              Tombol Simpan tetap aktif bila ada baris yang urutannya berubah tapi isinya sama.
            </p>
          )}
        </div>

        <footer className="ad-tinjau-bawah">
          <span className="ad-tinjau-ket">Perubahan ini tidak bisa dibatalkan dari halaman ini.</span>
          <Button variant="ghost" onClick={padaBatal} disabled={sedang}>
            Kembali menyunting
          </Button>
          <Button onClick={padaSimpan} disabled={sedang || !total}>
            {sedang ? 'Menyimpan…' : 'Simpan semua'}
          </Button>
        </footer>
      </div>
    </div>
  );
}
