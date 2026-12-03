import { useEffect, useRef, type RefObject } from 'react';

/**
 * Jebakan fokus untuk dialog layar (viewer galeri, panel pengaturan, pratinjau simpan).
 * Tanpa ini, Tab dari tombol tutup berjalan terus ke halaman di belakang dialog yang
 * sedang menutupi layar — penggabungan fokus Esc yang sudah ada jadi separuh manfaatnya.
 */

const PEMILIH_FOKUS = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'audio[controls]',
  'video[controls]',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',');

/**
 * Hanya elemen yang benar-benar terlihat. `getClientRects()` dipakai dan bukan
 * `offsetParent`: elemen yang menempel `position: fixed` selalu ber-`offsetParent`
 * null, sehingga filter itu akan membuang seluruh isi dialog.
 */
export function fokusDalam(wadah: HTMLElement): HTMLElement[] {
  return Array.from(wadah.querySelectorAll<HTMLElement>(PEMILIH_FOKUS)).filter(
    el => el.getClientRects().length > 0 || el === document.activeElement,
  );
}

/** Tahan Tab dan Shift+Tab tetap di dalam wadah. Dipisah dari hook supaya bisa diuji. */
export function jebakTab(e: KeyboardEvent, wadah: HTMLElement): void {
  if (e.key !== 'Tab') return;
  const daftar = fokusDalam(wadah);
  if (!daftar.length) {
    e.preventDefault();
    return;
  }
  const pertama = daftar[0];
  const terakhir = daftar[daftar.length - 1];
  const aktif = document.activeElement as HTMLElement | null;
  if (!aktif || !wadah.contains(aktif)) {
    e.preventDefault();
    pertama.focus();
    return;
  }
  if (e.shiftKey && (aktif === pertama || aktif === wadah)) {
    e.preventDefault();
    terakhir.focus();
  } else if (!e.shiftKey && aktif === terakhir) {
    e.preventDefault();
    pertama.focus();
  }
}

/**
 * Aktif/nonaktifkan jebakan beserta fokus awal dan pengembalian fokus.
 * Elemen pemicu cukup diberi `data-fokus-awal` bila ada sasaran yang lebih tepat
 * daripada elemen pertama (misalnya tombol tutup pada dialog gambar).
 */
export function pakaiJebakanFokus(aktif: boolean, wadah: RefObject<HTMLElement | null>): void {
  const pemicu = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = wadah.current;
    if (!aktif || !el) return;
    const wadahEl = el;
    const sebelum = document.activeElement as HTMLElement | null;
    pemicu.current = sebelum && !el.contains(sebelum) && sebelum !== document.body ? sebelum : null;
    const sasaran = el.querySelector<HTMLElement>('[data-fokus-awal]') ?? fokusDalam(el)[0] ?? null;
    /* Elemen dialog belum tentu bisa menerima fokus; wadah yang tidak punya sasaran
       dibuat fokusable sesaat supaya Tab pertama tidak lolos ke halaman belakang. */
    if (sasaran) sasaran.focus();
    else {
      el.tabIndex = -1;
      el.focus();
    }
    function turun(e: KeyboardEvent) {
      jebakTab(e, wadahEl);
    }
    /* Didengar di document dan bukan pada wadah: fokus bisa keluar ke bilah alamat
       peramban, dan peristiwa keydown dari sana tidak pernah mencapai dialog. */
    document.addEventListener('keydown', turun, true);
    return () => {
      document.removeEventListener('keydown', turun, true);
      const tujuan = pemicu.current;
      pemicu.current = null;
      if (tujuan?.isConnected) tujuan.focus();
    };
  }, [aktif, wadah]);
}
