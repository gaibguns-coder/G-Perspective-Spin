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
/** Satu kilau jarum berjalan keliling kotak selama ini. */
const LAMA_KILAU = 7000;
/** Keempat pojok kotak: [pakai sisi-x, pakai sisi-y, arah siku-x, arah siku-y]. */
const SUDUT: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 1, 1],
  [1, 0, -1, 1],
  [0, 1, 1, -1],
  [1, 1, -1, -1],
];

const paksa = (nilai: number, bawah: number, atas: number) =>
  Number.isFinite(nilai) ? Math.min(atas, Math.max(bawah, nilai)) : bawah;

/** Campur dua warna hex; dipakai untuk mencari warna benang di atas warna garis. */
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
    /* Benang jahitan: warna garis yang dinaikkan ke arah terang (tema gelap) atau
       ke arah gelap (tema terang), supaya tusukan jarum terbaca sebagai bordir dan
       bukan sebagai garis penggaris. */
    const benang = isDark ? campur(line, '#ffffff', 0.55) : campur(line, '#000000', 0.3);

    let radialGradient: CanvasGradient | null = null;
    let gradienBenang: CanvasGradient | null = null;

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

      /* Benang memakai profil pudar yang sama supaya jahitan jauh tetap tenggelam
       seperti garis lain — hanya puncaknya yang lebih terang. */
      gradienBenang = ctx.createRadialGradient(
        width / 2,
        height / 2,
        2,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.58,
      );
      gradienBenang.addColorStop(0, toRgba(benang, Math.min(1, inti + 0.05)));
      gradienBenang.addColorStop(mulai, toRgba(benang, Math.min(1, inti + 0.05)));
      gradienBenang.addColorStop(1, toRgba(benang, pinggir));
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

      // Bingkai kedalaman yang bergerak ke arah penonton, digambar sebagai jahitan
      // jarum: tusukan pendek di sepanjang sisi, siku yang selalu menempel di titik
      // sudut tiap kotak, dan satu benang lebih terang yang berjalan keliling. Itu
      // bahasa garis yang sama dengan bilah atas dan kaki halaman.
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
        const keliling = 2 * (boxW + boxH);
        const sisi = Math.min(boxW, boxH);

        // Panjang tusukan mengikuti besar kotak, jadi kerapatannya terbaca sama
        // pada monitor lebar maupun layar ponsel.
        const jahit = Math.max(3, sisi * 0.055);
        ctx.strokeStyle = radialGradient ?? colors.line;
        ctx.lineWidth = 1;
        ctx.setLineDash([jahit, jahit * 0.8]);
        ctx.strokeRect(x, y, boxW, boxH);

        // Siku digambar mulai dari titik sudutnya, sehingga tidak pernah meleset
        // saat jendela diubah atau saat perangkat mengganti skala.
        const siku = Math.max(5, Math.min(sisi * 0.16, 30));
        ctx.setLineDash([]);
        ctx.strokeStyle = gradienBenang ?? colors.line;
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

        // Satu tusukan menyala yang berjalan keliling kotak.
        ctx.setLineDash([keliling * 0.13, keliling]);
        ctx.lineDashOffset = -((fase + i / jumlahIrisan) % 1) * keliling;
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
