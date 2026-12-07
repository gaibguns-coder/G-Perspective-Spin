import { useEffect, useRef } from 'react';
import { paletteColors, type ColorThemeKey } from '@/lib/theme';
import { bacaFx } from '@/lib/perangkat';

interface CorridorProps {
  theme?: 'light' | 'dark';
  colorTheme?: ColorThemeKey;
  /** Terang garis di titik lenyap, 0–100. */
  terang?: number;
  /** Persen radius yang tetap terang penuh sebelum garis mulai pudar, 0–100. */
  pudar?: number;
  /** Terang yang tersisa di tepi layar, 0–100. */
  tepi?: number;
}

const FRAME_INTERVAL = 1000 / 30;
const SPEED_PER_FRAME = 0.003;
const NUM_RAYS = 56;
const NUM_SLICES = 28;
/** Bingkai kedalaman digambar pada kecerahan tetap; jarak diatur gradiennya saja. */
const KECERAHAN_BINGKAI = 0.8;
/** Satu kilau berjalan keliling kotak selama ini. */
const LAMA_KILAU = 7000;
/** Lebar sapuan kilau, sebagai pecahan keliling kotak. */
const KILAU = 0.11;
/** Keempat pojok kotak: [pakai sisi-x, pakai sisi-y, arah siku-x, arah siku-y]. */
const SUDUT: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 1, 1],
  [1, 0, -1, 1],
  [0, 1, 1, -1],
  [1, 1, -1, -1],
];
/** Irisan tipis di antara dua bingkai: makin banyak, makin padat jaring ruangannya. */
const SUB_IRISAN = 2;
/** Jumlah rel kolom di kiri/kanan titik pusat, pada lantai dan langit. */
const KOLOM_KOTA = 6;
/** Seberapa jauh rel kolom digambar dari titik pusat (kali setengah tinggi ruangan). */
const JANGKAUAN_REL = 3.2;

const paksa = (nilai: number, bawah: number, atas: number) =>
  Number.isFinite(nilai) ? Math.min(atas, Math.max(bawah, nilai)) : bawah;

/** Campur dua warna hex; dipakai untuk mencari warna logam di atas warna garis. */
const campur = (a: string, b: string, t: number) => {
  const baca = (hex: string) => parseInt(hex.slice(1), 16);
  const [ar, ag, ab] = [(baca(a) >> 16) & 255, (baca(a) >> 8) & 255, baca(a) & 255];
  const [br, bg, bb] = [(baca(b) >> 16) & 255, (baca(b) >> 8) & 255, baca(b) & 255];
  const canais = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${[canais(ar, br), canais(ag, bg), canais(ab, bb)].map(v => v.toString(16).padStart(2, '0')).join('')}`;
};

export function PerspectiveCorridor({
  theme = 'dark',
  colorTheme = 'cyan',
  terang = 95,
  pudar = 55,
  tepi = 14,
}: CorridorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastFrameTime = 0;
    let zOffset = 0;
    let width = 0;
    let height = 0;
    let isVisible = true;
    let isRunning = false;

    const isDark = theme === 'dark';
    const { line, glow } = paletteColors(colorTheme, isDark);

    /* Tangga perangkat: 'hemat' memperkecil biaya per bingkai, 'minimal' menggambar satu
       bingkai diam dan tidak pernah menyalakan loop. Koridor hanyalah latar — tidak ada
       interaksi yang bergantung padanya, jadi berhenti bergerak tidak merusak apa pun. */
    const tingkat = bacaFx();
    const sekaliSaja = tingkat === 'minimal';
    const ketat = tingkat !== 'penuh';
    const jumlahSinar = ketat ? NUM_RAYS / 2 : NUM_RAYS;
    const jumlahIrisan = ketat ? NUM_SLICES / 2 : NUM_SLICES;
    const jumlahSub = ketat ? 1 : SUB_IRISAN;
    const jumlahKolom = ketat ? 4 : KOLOM_KOTA;
    /* Bayangan kanvas adalah biaya terberat per garis, dan hasilnya hanya sapuan lembut
       selebar 4 px yang di layar kecil tenggelam oleh gradien itu sendiri. */
    const bayangan = ketat ? 0 : isDark ? 4 : 3;

    // Di latar terang garis dan glow perlu alpha supaya 56 sinar tidak menumpuk jadi blok warna.
    const toRgba = (hex: string, alpha: number) => {
      const nilai = parseInt(hex.slice(1), 16);
      return `rgba(${(nilai >> 16) & 255}, ${(nilai >> 8) & 255}, ${nilai & 255}, ${alpha})`;
    };

    // Latar polos: hitam pekat di tema gelap, putih bersih di tema terang.
    const colors = {
      bg: isDark ? '#000000' : '#ffffff',
      line: isDark ? line : toRgba(line, 0.5),
      glow: isDark ? glow : toRgba(glow, 0.4),
    };
    /* Dua sisi logam: cahaya dianggap datang dari kiri atas, jadi sisi atas dan kiri
       dinaikkan ke arah terang sementara sisi kanan dan bawah diturunkan — bilah yang
       sama yang dipakai kotak tile di kincin (--logam-tile-atas vs --logam-tile-bawah).
       Warna ini hanya untuk bingkai kedalaman, bukan untuk sinar. */
    const baja = isDark ? campur(line, '#ffffff', 0.72) : campur(line, '#ffffff', 0.86);
    const teduh = isDark ? campur(line, '#000000', 0.5) : campur(line, '#000000', 0.28);

    let radialGradient: CanvasGradient | null = null;
    let gradienBaja: CanvasGradient | null = null;
    let gradienTeduh: CanvasGradient | null = null;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      width = rect.width;
      height = rect.height;

      // Resolusi internal dibatasi agar kanvas tidak membebani perangkat kelas bawah.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Gradien kedalaman: terang penuh sampai `pudar`% radius, baru memudar menuju
      // `tepi`% di ujung. Karena bagian datarnya panjang, bingkai kotak di sekitar
      // kartu tetap tegas dan hanya sapuan paling luar yang menjadi transparan.
      const inti = paksa(terang, 20, 100) / 100;
      const mulai = paksa(pudar, 0, 95) / 100;
      const pinggir = (paksa(tepi, 0, 100) / 100) * inti;
      radialGradient = ctx.createRadialGradient(
        width / 2,
        height / 2,
        2,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.58,
      );
      radialGradient.addColorStop(0, toRgba(line, inti));
      radialGradient.addColorStop(mulai, toRgba(line, inti));
      radialGradient.addColorStop(1, toRgba(line, pinggir));

      /* Kedua sisi logam memakai profil pudar yang sama supaya kotak jauh tetap
       tenggelam seperti garis lain — yang berbeda hanya terangnya, bukan jauhnya. */
      const buatGradien = (warna: string, puncak: number) => {
        const g = ctx.createRadialGradient(
          width / 2,
          height / 2,
          2,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.58,
        );
        g.addColorStop(0, toRgba(warna, paksa(puncak, 0, 1)));
        g.addColorStop(mulai, toRgba(warna, paksa(puncak, 0, 1)));
        g.addColorStop(1, toRgba(warna, pinggir));
        return g;
      };
      gradienBaja = buatGradien(baja, inti + 0.05);
      gradienTeduh = buatGradien(teduh, inti * 0.62);
    };

    const gambar = () => {
      const vx = width / 2;
      const vy = height / 2;

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 0;
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, width, height);

      // Garis perspektif dari titik hilang.
      ctx.strokeStyle = radialGradient ?? colors.line;
      ctx.lineWidth = 1;
      ctx.shadowColor = colors.glow;
      ctx.shadowBlur = bayangan;

      const rayLength = Math.max(width, height) * 1.5;
      ctx.beginPath();
      for (let i = 0; i <= jumlahSinar; i++) {
        const angle = (i / jumlahSinar) * Math.PI * 2;
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(angle) * rayLength, vy + Math.sin(angle) * rayLength);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      /* ── Ruangan ─────────────────────────────────────────────────────────────
         Titik dunia (wx, wy) pada bidang lantai/langit dipetakan ke layar dengan
         s yang sama seperti bingkai, sehingga setiap pertemuan jatuh PERSIS di
         tepi kotak dan di rel kolomnya — kota kecil lahir dari geometri, bukan
         dari tebakan posisi. Kedalaman tetap diatur gradien tunggal yang sama. */
      const setengahTinggi = height / 2;
      const langkahKolom = width / 2 / (jumlahKolom + 0.5);
      ctx.strokeStyle = radialGradient ?? colors.line;
      ctx.lineWidth = 0.75;
      ctx.globalAlpha = KECERAHAN_BINGKAI * 0.5;

      // Irisan tipis di antara bingkai: kotak konsentris yang mengalir bersama.
      ctx.beginPath();
      for (let i = 0; i < jumlahIrisan; i++) {
        for (let k = 1; k <= jumlahSub; k++) {
          const z = (((i - zOffset + jumlahIrisan) % jumlahIrisan) + k / (jumlahSub + 1)) / jumlahIrisan;
          const s = Math.pow(z, 2.2) * 1.6;
          if (s <= 0.02) continue;
          ctx.rect(vx - (width * s) / 2, vy - (height * s) / 2, width * s, height * s);
        }
      }
      ctx.stroke();

      // Rel kolom lantai-langit: lurus dari titik hilang, jadi gridnya benang lurus.
      ctx.beginPath();
      for (let j = -jumlahKolom; j <= jumlahKolom; j++) {
        const wx = j * langkahKolom;
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + wx * JANGKAUAN_REL, vy + setengahTinggi * JANGKAUAN_REL);
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + wx * JANGKAUAN_REL, vy - setengahTinggi * JANGKAUAN_REL);
      }
      ctx.stroke();

      // Kota kecil: persegi mungil di setiap pertemuan rel × tepi kotak.
      ctx.globalAlpha = KECERAHAN_BINGKAI * 0.6;
      ctx.lineWidth = 1;
      ctx.fillStyle = radialGradient ?? colors.line;
      ctx.beginPath();
      for (let i = 0; i < jumlahIrisan; i++) {
        for (let k = 0; k <= jumlahSub; k++) {
          const z = (((i - zOffset + jumlahIrisan) % jumlahIrisan) + k / (jumlahSub + 1)) / jumlahIrisan;
          const s = Math.pow(z, 2.2) * 1.6;
          if (s <= 0.04) continue;
          const kota = Math.max(1.4, (width / 2) * s * 0.011);
          const setengah = kota / 2;
          const lantai = vy + setengahTinggi * s;
          const langit = vy - setengahTinggi * s;
          for (let j = -jumlahKolom; j <= jumlahKolom; j++) {
            const px = vx + j * langkahKolom * s;
            ctx.rect(px - setengah, lantai - setengah, kota, kota);
            ctx.rect(px - setengah, langit - setengah, kota, kota);
          }
        }
      }
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Bingkai kedalaman yang bergerak ke arah penonton: garis solid seperti bilah
      // logam — sisi atas-kiri lebih terang daripada kanan-bawah karena cahaya dianggap
      // datang dari kiri atas — dengan siku yang menempel di titik sudut tiap kotak dan
      // satu kilau yang berjalan keliling seperti pantulan saat kotaknya maju.
      ctx.globalAlpha = KECERAHAN_BINGKAI;
      const fase = (performance.now() % LAMA_KILAU) / LAMA_KILAU;
      for (let i = 0; i < jumlahIrisan; i++) {
        const z = ((i - zOffset + jumlahIrisan) % jumlahIrisan) / jumlahIrisan;
        const scale = Math.pow(z, 2.2) * 1.6;
        if (scale <= 0.001) continue;

        const boxW = width * scale;
        const boxH = height * scale;
        const x = vx - boxW / 2;
        const y = vy - boxH / 2;
        const kanan = x + boxW;
        const bawah = y + boxH;
        const keliling = 2 * (boxW + boxH);
        const sisi = Math.min(boxW, boxH);

        ctx.setLineDash([]);
        ctx.strokeStyle = radialGradient ?? colors.line;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, boxW, boxH);

        // Dua sisi bilah: yang kena cahaya dan yang teduh.
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, bawah);
        ctx.lineTo(x, y);
        ctx.lineTo(kanan, y);
        ctx.strokeStyle = gradienBaja ?? colors.line;
        ctx.stroke();
        if (!ketat) {
          ctx.beginPath();
          ctx.moveTo(kanan, y);
          ctx.lineTo(kanan, bawah);
          ctx.lineTo(x, bawah);
          ctx.strokeStyle = gradienTeduh ?? colors.line;
          ctx.stroke();
        }

        // Siku digambar mulai dari titik sudutnya, sehingga tidak pernah meleset
        // saat jendela diubah atau saat perangkat mengganti skala.
        const siku = Math.max(5, Math.min(sisi * 0.16, 30));
        ctx.strokeStyle = gradienBaja ?? colors.line;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const [kx, ky, dx, dy] of SUDUT) {
          const px = x + (kx ? boxW : 0);
          const py = y + (ky ? boxH : 0);
          ctx.moveTo(px + dx * siku, py);
          ctx.lineTo(px, py);
          ctx.lineTo(px, py + dy * siku);
        }
        ctx.stroke();

        /* Kilau: satu sapuan pendek yang berpindah keliling kotak. Halo lebarnya
           memberi efek cahaya yang jatuh di logam, intinya garis terang di tengah;
           keduanya satu dash panjang, bukan jahitan, jadi bilahnya tetap terbaca
           solid. Bayangan kanvas hanya untuk perangkat kelas atas. */
        const kilau = Math.max(16, keliling * KILAU);
        ctx.setLineDash([kilau, keliling]);
        ctx.lineDashOffset = -((fase + i / jumlahIrisan) % 1) * keliling;
        ctx.strokeStyle = gradienBaja ?? colors.line;
        if (!ketat) {
          ctx.shadowColor = colors.glow;
          ctx.shadowBlur = 6;
          ctx.globalAlpha = KECERAHAN_BINGKAI * 0.3;
          ctx.lineWidth = 3.5;
          ctx.strokeRect(x, y, boxW, boxH);
          ctx.shadowBlur = 0;
          ctx.globalAlpha = KECERAHAN_BINGKAI;
        }
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x, y, boxW, boxH);
        ctx.lineDashOffset = 0;
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = 1;
    };

    const render = (timestamp: number) => {
      if (!isRunning || !isVisible) return;
      rafId = requestAnimationFrame(render);

      if (!lastFrameTime) lastFrameTime = timestamp;
      const elapsed = timestamp - lastFrameTime;
      if (elapsed < FRAME_INTERVAL) return;

      // Lonjakan setelah tab dibekukan tidak boleh membuat koridor melompat.
      const delta = Math.min(elapsed, 100);
      lastFrameTime = timestamp - (elapsed % FRAME_INTERVAL);

      zOffset = (zOffset + (SPEED_PER_FRAME * delta) / (1000 / 60)) % 1;
      gambar();
    };

    const start = () => {
      if (isRunning || !isVisible || document.hidden) return;
      isRunning = true;
      lastFrameTime = 0;
      rafId = requestAnimationFrame(render);
    };

    const stop = () => {
      isRunning = false;
      cancelAnimationFrame(rafId);
    };

    const handleVisibility = () => (document.hidden ? stop() : start());
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = Boolean(entry?.isIntersecting);
      if (isVisible) start();
      else stop();
    });

    resize();

    if (sekaliSaja) {
      /* Tidak ada loop yang perlu dijeda saat tab tersembunyi, dan tidak ada
         IntersectionObserver yang perlu dibuat: satu bingkai, lalu selesai. */
      gambar();
      const pasUkur = () => {
        resize();
        gambar();
      };
      const pengamatUkur = new ResizeObserver(pasUkur);
      if (canvas.parentElement) pengamatUkur.observe(canvas.parentElement);
      return () => pengamatUkur.disconnect();
    }

    observer.observe(canvas);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      /* Tanpa langkah ini, bingkai terakhir tetap memakai lebar lama sampai putaran
         berikutnya tiba — jeda yang terlihat saat panel samping dibuka. */
      if (!isRunning) gambar();
    });
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

    document.addEventListener('visibilitychange', handleVisibility);
    start();

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [theme, colorTheme, terang, pudar, tepi]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      style={{ display: 'block' }}
    />
  );
}
