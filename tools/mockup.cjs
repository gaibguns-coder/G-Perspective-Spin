/*
 * Bingkai "layar di studio": mengubah tangkapan layar mentah menjadi kartu yang
 * terbaca sebagai perangkat nyata — bezel, bilah alamat, kilau diagonal, bayangan
 * melembun, lantai berpendar — tanpa dependensi apa pun.
 *
 *   node tools/mockup.cjs <sumber.png> <tujuan.png> [bit] [lebar]
 *
 * Luas layar dihitung dari rasio sumber, bukan angka tetap: dulu area layar
 * dipaksa 1468x788 (1,863) sementara bidikan dibuat 1280x800 (1,6), sehingga
 * `penuhi` memotong ±130 px dari atas-bawah halaman — kepala dan kaki konten
 * hilang dan semuanya terlihat gepeng. Sekarang sumber masuk utuh tanpa potongan.
 *
 * Digambar pada 2x lalu diturunkan supaya garis tepi dan bayangan tetap halus.
 * Tidak ada teks yang digambar: perkakas PNG ini hanya menulis RGB, jadi alamat
 * situs ditandai bentuk pil, bukan huruf.
 */
const { bacaPng, kubus, kanvas, tulisPng } = require('./png.cjs');

const W = 1600;
const H = 1000;
const SUDUT = 26;
const BILAH = 56;
const TEPI = 12;
const MARGIN = 40;
const TERANG = [126, 224, 250];
const REDUP = [58, 132, 168];
const DASAR = [9, 12, 19];

const [, , sumber, tujuan, bitArg, lebarArg] = process.argv;
if (!sumber || !tujuan) {
  console.error('pemakaian: node tools/mockup.cjs <sumber.png> <tujuan.png> [bit] [lebar]');
  process.exit(1);
}
const bit = Number(bitArg) || 7;
const keluarLebar = Number(lebarArg) || 800;
const keluarTinggi = Math.round((keluarLebar * H) / W);

const asal = bacaPng(sumber);
const rasio = asal.w / asal.h;

/* 0. Geometri perangkat: layar selebar mungkin dengan tinggi = lebar/rasio,
      lalu bilah + bezel ditambahkan dan semuanya dipusatkan pada kanvas. */
const tinggiLayar = Math.min(
  Math.round((W - MARGIN * 2 - TEPI * 2) / rasio),
  H - MARGIN * 2 - BILAH - TEPI * 2,
);
const lh = tinggiLayar - (tinggiLayar % 2);
const lw = Math.round(lh * rasio);
const pw = lw + TEPI * 2;
const ph = lh + BILAH + TEPI * 2;
const px = Math.round((W - pw) / 2);
const py = Math.round((H - ph) / 2);
const lx = px + TEPI;
const ly = py + BILAH + TEPI;

const kanvasMulai = kanvas(W, H, DASAR);
const { data } = kanvasMulai;
const idx = (x, y) => (y * W + x) * 3;

/* 1. Cahaya studio: lampu lembut dari kiri atas, dasar sudah warna gelap. */
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - W * 0.16) / (W * 0.92);
    const dy = (y - H * 0.04) / (H * 1.15);
    const kuat = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
    const u = kuat * kuat * 34;
    const i = idx(x, y);
    data[i] += u * 0.42;
    data[i + 1] += u * 0.72;
    data[i + 2] += u * 0.9;
  }
}

/* 2. Pendaran lantai: oval tipis di bawah perangkat supaya terasa berdiri di atas
      permukaan. Pita ini digambar sebelum perangkat, jadi ia hanya kelihatan di
      ruang kosong di bawah bezel. */
const lantai = py + ph;
for (let y = Math.min(lantai, H); y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - W * 0.5) / (W * 0.44);
    const dy = (y - (lantai + 6)) / 40;
    const kuat = Math.max(0, 1 - (dx * dx + dy * dy));
    if (kuat <= 0) continue;
    const i = idx(x, y);
    data[i] += kuat * 8;
    data[i + 1] += kuat * 20;
    data[i + 2] += kuat * 26;
  }
}

/* 3. Bayangan: beberapa persegi melebar dengan alpa mengecil, ditumpuk jadi lembut.
      Karena margin kini sempit, sebarannya dikecilkan dan digeser ke bawah supaya
      yang gelap hanya lantai di bawah perangkat, bukan seluruh latar. */
const lapis = 18;
for (let n = lapis; n >= 1; n--) {
  const surut = (1 - n / lapis) ** 2;
  const alpa = surut * 0.09;
  const x0 = Math.max(0, px - n + 6);
  const y0 = Math.max(0, py - n + 10);
  const x1 = Math.min(W, px + pw + n + 6);
  const y1 = Math.min(H, py + ph + n + 10);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = idx(x, y);
      data[i] *= 1 - alpa;
      data[i + 1] *= 1 - alpa;
      data[i + 2] *= 1 - alpa;
    }
  }
}

function isiPersegi(x0, y0, x1, y1, warna, alpa = 1) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = idx(x, y);
      for (let ch = 0; ch < 3; ch++) data[i + ch] = data[i + ch] * (1 - alpa) + warna[ch] * alpa;
    }
  }
}

function sudutMembulat(x, y, x0, y0, x1, y1, r) {
  const uji = (cx, cy) => (x - cx) ** 2 + (y - cy) ** 2 > r * r;
  if (x < x0 + r && y < y0 + r && uji(x0 + r, y0 + r)) return false;
  if (x >= x1 - r && y < y0 + r && uji(x1 - r - 1, y0 + r)) return false;
  if (x < x0 + r && y >= y1 - r && uji(x0 + r, y1 - r - 1)) return false;
  if (x >= x1 - r && y >= y1 - r && uji(x1 - r - 1, y1 - r - 1)) return false;
  return true;
}

/* 4. Badan perangkat: bezel gelap bergradasi, lalu layar di atasnya. */
for (let y = py; y < py + ph; y++) {
  for (let x = px; x < px + pw; x++) {
    if (!sudutMembulat(x, y, px, py, px + pw, py + ph, SUDUT)) continue;
    const i = idx(x, y);
    const atas = (y - py) / ph;
    for (let ch = 0; ch < 3; ch++) {
      const gelap = [12, 16, 25][ch];
      const terang = [26, 34, 48][ch];
      data[i + ch] = gelap + (terang - gelap) * (1 - atas);
    }
  }
}

/* Layar: sumber masuk penuh (rasionya sudah sama), tanpa potongan. */
const sumberSkala = Math.abs(asal.w - lw) < 2 && Math.abs(asal.h - lh) < 2 ? asal : kubus(asal, lw, lh, false);
const { data: pikselLayar, channels: kanalLayar } = sumberSkala;
for (let y = 0; y < lh; y++) {
  for (let x = 0; x < lw; x++) {
    const i = idx(lx + x, ly + y);
    const s = (y * lw + x) * kanalLayar;
    for (let ch = 0; ch < 3; ch++) data[i + ch] = pikselLayar[s + ch];
  }
}

/* 5. Kaca layar: kilau diagonal tipis + vignette, hanya di dalam layar. */
for (let y = 0; y < lh; y++) {
  for (let x = 0; x < lw; x++) {
    const u = x / lw;
    const v = y / lh;
    const jarak = Math.abs((u - 0.72) - (v - 0.28) * 0.7);
    const kilau = Math.max(0, 1 - jarak / 0.13) ** 2 * 17;
    const cx = u - 0.5;
    const cy = v - 0.5;
    const gelap = Math.min(0.3, (cx * cx + cy * cy) * 0.52);
    const i = idx(lx + x, ly + y);
    for (let ch = 0; ch < 3; ch++) {
      const tambah = kilau * (ch === 2 ? 1 : ch === 1 ? 0.86 : 0.6);
      /* Wajib dipangkas: `data` itu Buffer, jadi nilai di atas 255 tersimpan sebagai
         sisa bagi 256. Pada halaman terang kilau ini berubah menjadi bintik kuning dan
         merah alih-alih kaca mengilap. */
      data[i + ch] = Math.min(255, data[i + ch] * (1 - gelap) + tambah);
    }
  }
}

/* 6. Bilah perangkat: tiga titik, pil alamat, lalu garis tepi yang menangkap cahaya. */
isiPersegi(lx, ly - 12, lx + lw, ly - 10, TERANG, 0.5);
for (let n = 0; n < 3; n++) {
  const warna = [[250, 120, 120], [250, 208, 120], [126, 224, 250]][n];
  isiPersegi(lx + 26 + n * 34, py + 22, lx + 26 + n * 34 + 18, py + 40, warna, 0.82);
}
isiPersegi(lx + 150, py + 18, px + pw - 40, py + 44, [18, 26, 38], 1);
isiPersegi(lx + 150, py + 18, px + pw - 40, py + 19, REDUP, 0.5);
isiPersegi(lx + 172, py + 27, lx + 330, py + 36, REDUP, 0.42);

/* Tepi logam: kiri-atas terang, kanan-bawah gelap — arah cahaya sama dengan HUD. */
const tepi = (x0, y0, x1, y1, warna, alpa) => isiPersegi(x0, y0, x1, y1, warna, alpa);
tepi(px, py, px + pw, py + 3, TERANG, 0.6);
tepi(px, py, px + 3, py + ph, TERANG, 0.38);
tepi(px + pw - 3, py + SUDUT, px + pw, py + ph, [8, 12, 20], 0.9);
tepi(px + SUDUT, py + ph - 3, px + pw, py + ph, [8, 12, 20], 0.9);
tepi(lx - 2, ly - 2, lx + lw + 2, ly - 1, TERANG, 0.34);
tepi(lx - 2, ly + lh, lx + lw + 2, ly + lh + 2, [6, 10, 18], 0.85);
tepi(lx - 2, ly, lx - 1, ly + lh, TERANG, 0.2);

const hasil = kubus({ w: W, h: H, channels: 3, data }, keluarLebar, keluarTinggi, false);
const ukuran = tulisPng(hasil, tujuan, bit);
console.log(
  `mockup ${asal.w}x${asal.h} (${rasio.toFixed(3)}) layar ${lw}x${lh} -> ${tujuan} ${keluarLebar}x${keluarTinggi} ${(ukuran / 1024).toFixed(0)} kB (bit ${bit})`,
);
