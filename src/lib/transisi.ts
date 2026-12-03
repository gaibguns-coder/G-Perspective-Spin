/**
 * View Transition untuk perpindahan yang mengubah seluruh isi layar (panel konsol,
 * dialog pratinjau). Dipisah dari komponen supaya pemeriksaan dukungan dan
 * `prefers-reduced-motion` hanya ditulis satu kali.
 *
 * Hanya transisi SAME-document yang dipakai: transisi antar-dokumen memerlukan
 * header `Cross-Origin-Opener-Policy`, dan hosting statis tidak mengirimnya —
 * permintaan itu akan gagal senyap dan layarnya justru berkedip.
 */
type DokTransisi = Document & { startViewTransition?: (cb: () => void) => unknown };

export function dukungTransisi(): boolean {
  return typeof document !== 'undefined' && typeof (document as DokTransisi).startViewTransition === 'function';
}

/** Pengunjung yang meminta gerakan minimal tetap berpindah, hanya tanpa silang. */
export function hematGerak(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Jalankan `ubah`; bila peramban mendukung, pembalikan gambarnya ditangani peramban. */
export function lembut(ubah: () => void): void {
  const dok = document as DokTransisi;
  if (typeof dok.startViewTransition === 'function' && !hematGerak()) {
    dok.startViewTransition(ubah);
    return;
  }
  ubah();
}
