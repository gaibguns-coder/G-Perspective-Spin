/**
 * Pagar alamat tautan — satu-satunya tempat aturan itu ditulis.
 *
 * Berkas ini sengaja tidak mengimpor apa pun, termasuk klien Supabase: halaman
 * portofolio (`src/portofolio.ts`) bukan React dan tidak boleh menarik chunk
 * `vendor-supabase` hanya untuk menyaring sebuah alamat. Modul galeri
 * (`src/lib/settings.ts`, `src/lib/gallery.ts`) mengambil fungsi yang sama dari sini,
 * jadi tidak ada normalizer kedua yang bisa menyimpang.
 */

/**
 * Pagar alamat: hanya `/relatif`, `#hash`, dan `https://penuh` yang diterima, sisanya
 * menjadi string kosong sehingga barisnya tidak pernah dirender sebagai tautan.
 * Bentuk ini yang menahan `javascript:`, `data:`, `//host`, spasi, kutip, dan sudut.
 * Akar `/` berdiri sendiri ikut lolos — ia alamat relatif paling pendek yang ada, dan
 * justru itu yang dipakai tombol "kembali ke galeri" di halaman karya. `//host` tetap
 * tertolak karena karakter kedua harus bukan garis miring. Garis miring di ujung JANGAN
 * pernah dibuang: host ini mem-fallback alamat berakhiran `/` ke index.html, sehingga
 * `/ceopusat/` hidup sementara `/ceopusat` tidak. Bentuk yang ditulis admin yang dipakai.
 * Nilai inilah yang masuk ke atribut href, jadi penyaringan tinggal di sini — jangan
 * dipindah ke komponen yang merender daftar.
 */
export function tautanAman(nilai: unknown): string {
  const s = String(nilai ?? '').trim();
  if (!s || s.length > 500) return '';
  if (/["'<>\\\s]/.test(s)) return '';
  if (/^https:\/\/[^/]+\.\w/.test(s)) return s;
  if (s === '/' || /^\/[^/]/.test(s) || /^#.+/.test(s)) return s;
  return '';
}
