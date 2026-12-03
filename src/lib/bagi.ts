/**
 * Berbagi tautan kartu. Dua jalur dipakai berurutan dan keduanya boleh gagal:
 * Web Share API (di ponsel ia membuka sheet asli aplikasi) lalu papan klip.
 * `navigator.share` dan `navigator.clipboard` hanya ada pada konteks aman, jadi
 * metode dipilih lebih dulu lewat fungsi murni supaya keputusannya bisa diuji.
 */

export type Metode = 'share' | 'klip' | 'undak' | 'tak-ada';

export interface Kondisi {
  punyaShare: boolean;
  punyaClipboard: boolean;
  aman: boolean;
}

/**
 * `share` dan `klip` butuh konteks aman; tanpa itu keduanya dilempar oleh
 * browser alih-alih bekerja. `undak` adalah salinan lewat textarea +
 * execCommand yang tetap berjalan di http lama, dan `tak-ada` berarti
 * antarmuka tidak boleh menjanjikan tombol salin sama sekali.
 */
export function pilihMetode(k: Kondisi): Metode {
  if (!k.aman) return k.punyaShare ? 'share' : 'tak-ada';
  if (k.punyaShare) return 'share';
  if (k.punyaClipboard) return 'klip';
  return 'undak';
}

export interface HasilBagi {
  metode: Metode;
  /** true bila pengguna benar-benar melihat tautannya (sheet terbuka atau tersalin). */
  berhasil: boolean;
  /** true bila ia membatalkan sheet berbagi — bukan kegagalan, jadi jangan disorot merah. */
  batal: boolean;
}

export async function bagiTeks(teks: string): Promise<boolean> {
  if (!teks) return false;
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    return false;
  }
}

/** Jalur terakhir: textarea tersembunyi, karena execCommand menolak textarea display:none. */
export function salinUndak(teks: string): boolean {
  try {
    const kotak = document.createElement('textarea');
    kotak.value = teks;
    kotak.setAttribute('readonly', '');
    kotak.style.position = 'fixed';
    kotak.style.top = '-1000px';
    kotak.style.opacity = '0';
    document.body.appendChild(kotak);
    kotak.select();
    const berhasil = document.execCommand('copy');
    kotak.remove();
    return berhasil;
  } catch {
    return false;
  }
}

/**
 * Membagikan satu kartu. `judul` dipakai bila sheet berbagi mendukungnya;
 * `alamat` adalah tautan penuh ke `#/karya/<posisi>`.
 */
export async function bagiKarya(alamat: string, judul: string): Promise<HasilBagi> {
  const metode = pilihMetode({
    punyaShare: typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    punyaClipboard: typeof navigator !== 'undefined' && !!navigator.clipboard && typeof navigator.clipboard.writeText === 'function',
    aman: typeof isSecureContext === 'boolean' ? isSecureContext : location.protocol === 'https:',
  });

  if (metode === 'share') {
    try {
      await navigator.share({ title: judul, text: judul, url: alamat });
      return { metode, berhasil: true, batal: false };
    } catch (err) {
      const nama = err instanceof Error ? err.name : '';
      if (nama === 'AbortError') return { metode, berhasil: false, batal: true };
      // Share gagal (mis. tanpa pengguna yang berinteraksi): jatuh ke papan klip.
      const tersalin = (await bagiTeks(alamat)) || salinUndak(alamat);
      return { metode: tersalin ? 'klip' : 'tak-ada', berhasil: tersalin, batal: false };
    }
  }

  if (metode === 'klip') return { metode, berhasil: await bagiTeks(alamat), batal: false };
  if (metode === 'undak') return { metode, berhasil: salinUndak(alamat), batal: false };
  return { metode, berhasil: false, batal: false };
}
