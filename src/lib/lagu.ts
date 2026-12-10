/* Angka mentah tabel songs diubah menjadi tulisan yang bisa dibaca pengelola:
   durasi, ukuran berkas, tanggal unggah, dan turunannya. Semua fungsi murni dan
   aman dipanggil dengan nilai null — baris lama memang belum punya kolom ini. */

const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "3:42" atau "1:02:04" untuk lagu yang lebih panjang dari satu jam. */
export function durasiLagu(ms: number | null | undefined): string {
  if (!ms || ms <= 0 || !Number.isFinite(ms)) return '—';
  const total = Math.round(ms / 1000);
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const detik = String(total % 60).padStart(2, '0');
  if (jam) return `${jam}:${String(menit).padStart(2, '0')}:${detik}`;
  return `${menit}:${detik}`;
}

/** Sekian detik, ditulis lengkap — petunjuk kecil di samping "3:42". */
export function detikLagu(ms: number | null | undefined): string {
  if (!ms || ms <= 0 || !Number.isFinite(ms)) return '';
  return `${Math.round(ms / 1000)} detik`;
}

/** Ukuran berkas dengan koma Indonesia: 4.404.992 byte menjadi "4,2 MB". */
export function ukuranBerkas(byte: number | null | undefined): string {
  if (!byte || byte <= 0 || !Number.isFinite(byte)) return '—';
  const satuan = ['B', 'KB', 'MB', 'GB'];
  let nilai = byte;
  let i = 0;
  while (nilai >= 1024 && i < satuan.length - 1) {
    nilai /= 1024;
    i += 1;
  }
  const teks = i === 0 ? String(Math.round(nilai)) : nilai.toFixed(nilai < 10 ? 1 : 0).replace('.', ',');
  return `${teks} ${satuan[i]}`;
}

/** Ekstensi berkas sebagai label format: "uuid.m4a" menjadi "M4A". */
export function formatLagu(path: string | null | undefined): string {
  const ext = (path ?? '').split('.').pop()?.toUpperCase() ?? '';
  return ext && ext.length > 0 && ext.length <= 5 ? ext : '—';
}

/** Perkiraan bitrate; hanya ukuran dan durasi yang selalu tersedia. */
export function bitrateLagu(byte: number | null | undefined, ms: number | null | undefined): string {
  if (!byte || !ms || byte <= 0 || ms <= 0) return '';
  const kbps = Math.round((byte * 8) / (ms / 1000) / 1000);
  return kbps > 0 ? `±${kbps} kbps` : '';
}

/** Tanggal unggah lengkap: "10 Des 2026, 14:31". */
export function tanggalLagu(iso: string | null | undefined): string {
  if (!iso) return '—';
  const waktu = new Date(iso);
  return Number.isNaN(waktu.getTime()) ? '—' : TANGGAL.format(waktu);
}

/** Jarak pendek ke tanggal unggah: "baru saja", "3 jam lalu", "2 hari lalu". */
export function umurLagu(iso: string | null | undefined, sekarang: number = Date.now()): string {
  if (!iso) return '';
  const awal = new Date(iso).getTime();
  if (Number.isNaN(awal)) return '';
  const detik = Math.max(0, Math.round((sekarang - awal) / 1000));
  if (detik < 60) return 'baru saja';
  const menit = Math.round(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.round(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  const minggu = Math.round(hari / 7);
  if (minggu < 5) return `${minggu} minggu lalu`;
  const bulan = Math.round(hari / 30);
  if (bulan < 12) return `${bulan} bulan lalu`;
  return `${(hari / 365).toFixed(1).replace('.', ',')} tahun lalu`;
}

/** Satu baris ringkasan di kepala daftar: jumlah lagu plus total durasinya. */
export function ringkasLagu(songs: { duration_ms: number | null }[]): string {
  if (!songs.length) return 'belum ada lagu';
  const terukur = songs.filter(s => (s.duration_ms ?? 0) > 0);
  if (!terukur.length) return `${songs.length} lagu · durasi belum terukur`;
  const total = terukur.reduce((jumlah, s) => jumlah + (s.duration_ms ?? 0), 0);
  const kurang = songs.length - terukur.length;
  return `${songs.length} lagu · total ${durasiLagu(total)}${kurang ? ` · ${kurang} belum terukur` : ''}`;
}
