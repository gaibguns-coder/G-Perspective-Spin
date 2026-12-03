#!/usr/bin/env node
/**
 * Bangkitkan berkas .webp di samping setiap gambar kartu galeri.
 *
 *   node tools/webp.cjs [--ulang] [--kualitas=78]
 *
 * Kenapa alat dan bukan pustaka build: satu-satunya penukar WebP yang terpasang di
 * mesin ini adalah ffmpeg dengan penyandinya, libwebp (tidak ada ImageMagick, tidak ada
 * cwebp, dan `convert` yang ada di PATH adalah utilitas NTFS), jadi pipa ini sengaja
 * tipis dan hanya memanggil ffmpeg dengan argumen array — tanpa shell, tanpa penyisipan
 * perintah.
 *
 * Kenapa PNG tetap dibiarkan: basis data menyimpan jalur `.png`, mesin berbagi dan
 * og:image paling aman membaca PNG, dan `<picture>` memakai WebP hanya bila berkasnya
 * benar-benar ada. Berkas .webp yang lebih baru dari PNG-nya dilewati; --ulang memaksa
 * bangkit ulang semuanya.
 *
 * Alat ini tidak pernah membaca berkas env: yang dibutuhkan hanya berkas gambar.
 */
const { readdirSync, statSync, existsSync, mkdirSync } = require('node:fs');
const { join, extname, basename } = require('node:path');
const { spawnSync } = require('node:child_process');

const AKAR = join(__dirname, '..', 'public', 'karya');
const args = process.argv.slice(2);
const nilai = (nama, bawaan) => {
  const entri = args.find(a => a.startsWith(`--${nama}=`));
  return entri ? Number(entri.slice(nama.length + 3)) : bawaan;
};
const ulang = args.includes('--ulang');
const kualitas = Math.min(100, Math.max(40, nilai('kualitas', 78)));

if (!existsSync(AKAR)) {
  console.error(`tidak ada ${AKAR} — jalankan dari akar proyek`);
  process.exit(1);
}

const sumber = readdirSync(AKAR).filter(n => /\.(png|jpe?g)$/i.test(n));
let baru = 0, dilewati = 0, gagal = 0;
let byteLama = 0, byteBaru = 0;

for (const nama of sumber) {
  const asal = join(AKAR, nama);
  const keluar = join(AKAR, basename(nama, extname(nama)) + '.webp');
  byteLama += statSync(asal).size;
  if (!ulang && existsSync(keluar) && statSync(keluar).mtimeMs >= statSync(asal).mtimeMs) {
    dilewati++;
    byteBaru += statSync(keluar).size;
    continue;
  }
  const jalan = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-i', asal, '-c:v', 'libwebp', '-quality', String(kualitas), keluar],
    { encoding: 'utf8', windowsHide: true },
  );
  if (jalan.status === 0 && existsSync(keluar)) {
    baru++;
    byteBaru += statSync(keluar).size;
  } else {
    gagal++;
    console.error(`gagal: ${nama} (${(jalan.stderr || jalan.error || 'ffmpeg tidak ditemukan').toString().trim().slice(0, 160)})`);
  }
}

const persen = byteLama ? Math.round((1 - byteBaru / byteLama) * 100) : 0;
console.log(
  `webp: ${baru} dibangkitkan, ${dilewati} sudah baru, ${gagal} gagal — ` +
  `${(byteLama / 1048576).toFixed(1)} MB PNG → ${(byteBaru / 1048576).toFixed(1)} MB WebP (${persen}% lebih ringan, kualitas ${kualitas})`,
);
if (gagal) process.exit(1);
