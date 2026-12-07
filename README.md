# G-Perspective-Spin

Galeri gambar 3D Carousel yang berputar kanan/kiri dengan kecepatan yang bisa diatur, koridor perspektif berbasis canvas, panel samping pengaturan (terang/gelap, palet, pasang aplikasi Chrome, layar penuh), pemutar musik latar yang bisa digeser, dan konsol pengelolaan di alamat terpisah **`/ceopusat`**: CRUD gambar, CRUD musik, serta sunting seluruh teks, menu, tampilan, dan gerak dari database.

Dibangun sebagai SPA **Vite + React 19 + TypeScript + Tailwind v4** dengan **Supabase** sebagai penyimpanan data dan berkas, sehingga hasil sunting admin terlihat oleh semua pengunjung.

## Menjalankan

```sh
npm install
cp .env.example .env      # lalu isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev               # galeri di http://localhost:5175/ dan konsol di http://localhost:5175/ceopusat
```

`npm run build` menghasilkan folder `dist/` berupa situs statis yang bisa diunggah ke hosting mana pun (Qoder Sites, Netlify, Cloudflare Pages, GitHub Pages). Versi yang tayang saat ini: https://g-perspective-spin-c6vh82w25x7.qoder.website (konsol: tambahkan `/ceopusat`) — dibangun dari branch `main`, dengan `public/logo.png` (512px), `public/favicon.png` (64px), dan `public/icons/` (192px, 512px, 180px untuk apple-touch-icon) sebagai ikon instalasi.

`npm run seo` membangkitkan `public/sitemap.xml`, `public/peta-alamat.txt`, dan `public/robots.txt` dari alamat tayang. Skripnya sengaja **tidak** membaca berkas env: daftar jalur diketahui orang yang menerbitkan, dan kunci Supabase tidak boleh lewat di alat ini. `<lastmod>` diambil dari waktu ubah berkas sumber, bukan dari jam saat skrip jalan, dan `<changefreq>`/`<priority>` tidak dipakai karena Google menyatakan keduanya diabaikan. Cadangan `.txt` ada karena inang Sites menjawab `application/octet-stream` untuk `.xml`. Jalankan ulang dengan `npm run seo -- --tambah=/hal-istimewa.html` bila nanti ada berkas sungguhan; jalur yang berkasnya tidak ada di `public/` atau `dist/` dibuang dan dilaporkan di konsol, dan alamat kartu (`/#/karya/3`) tidak didaftarkan karena mesin pencari membuang bagian hash.

## Aksesibilitas, berbagi, dan tinjauan simpan

* **Layar penuh, panel samping, dan dialog tinjauan menjebak Tab** (`src/lib/fokus.ts`): Tab dari elemen terakhir melompat ke elemen pertama, Shift+Tab sebaliknya, dan fokus dikembalikan ke kartu/pemicu saat ditutup. Elemen dialog diberi `role="dialog"`/`role="alertdialog"` + `aria-modal="true"`.
* **Tiap kartu punya alamat sendiri** — `/#/karya/<posisi>`. Klik kartu menulis hash, `hashchange` membuka layarnya, jadi tautan yang dibagikan mendarat di kartu yang sama. Tombol **Bagikan** memakai Web Share bila ada, papan klip di konteks aman, lalu textarea tak terlihat sebagai jalan terakhir; hasilnya diberitakan lewat `role="status"`.
* **Yang dipaku: bilah atas, kaki halaman, dan gambar layar penuh.** Halaman galeri menggulir dirinya sendiri (`.gallery-app` setinggi `100dvh`), jadi kepala berisi **G-Perspective** dan tombol Bagikan/tutup, kaki, gambar utama, serta kepala layar penuh tidak ikut bergerak — yang naik-turun hanya isi di antaranya (kartu di kincin; thumbnail dan deskripsi di dalam `.viewer-bawah`). Tidak ada nilai ajaib yang harus dijaga: tingginya dibaca dari `sticky` + latar opaque, bukan dari `padding-top` hasil hitungan.
* **Gambar detail di layar penuh dapat berganti sendiri** setiap beberapa detik — nyalakan/matikan dan atur jedanya (1–30 detik, bawaan 4) dari konsol **Carousel → Layar penuh**. Perpindahan lewat panah atau thumbnail tetap dihitung ulang dari nol, dan kartu yang hanya punya satu gambar tidak pernah diutak-atik.
* **Alamat kartu ikut membawa gambar pratinjau.** `src/lib/og.ts` menulis `og:title` / `og:description` / `og:url` / `og:image` + `twitter:image` saat satu kartu dibuka, dan mengembalikannya ke nilai situs ketika layarnya ditutup (`terapkanOg()` dipanggil dari `Gallery.tsx`). Mesin pencari yang tidak menjalankan skrip hanya melihat `index.html`, jadi tag statis di situlah sumber kebenarannya untuk halaman akar — sementara perayap Facebook/LinkedIn/Slack menjalankan skrip dan melihat kartu yang sedang terbuka. `public/og-galeri.png` (1200×630) adalah bidikan asli kincin dengan sepuluh karya nyata, bukan komposisi; gambar pratinjau sengaja **tidak** ikut precache karena yang mengambilnya perayap, dan perayap tidak memasang service worker.
* **Simpan tidak lagi langsung menulis.** Tombol di bar bawah konsol membuka dialog "Tinjau perubahan" yang menampilkan selisih draf terhadap database per panel (`src/lib/beda.ts`, murni dan diuji), termasuk baris yang hanya **bertukar urutan**.
* **Gambar membawa ukuran aslinya** (`width`/`height` 800×500 dari `public/karya`, `decoding="async"`, `loading="lazy"` pada thumbnail) sehingga layarnya tidak melompat sebelum foto tiba.
* **Setiap kartu digambar lewat `<picture>`**: `npm run webp` (→ `tools/webp.cjs`) menaruh `.webp` di samping setiap `public/karya/*.png` — 2,6 MB PNG jadi 310 KB WebP, dan Service Worker menyimpan WebP-nya, bukan PNG-nya. `gambarWebp()` hanya menulis ulang alamat `/karya/*.png`, jadi merek, `og:image`, dan bingkai contoh (data-URI SVG) tidak pernah diganggu. Belum menjalankan skripnya pun aman: sumber yang 404 diabaikan peramban dan `src` PNG dipakai seperti biasa.
* **Satu layar yang meregang.** Wadah galeri adalah kolom flex: kepala di paling atas, kaki di paling bawah, dan hanya panggung (`.scene`) yang punya hak meregang dari tinggi rancangannya (560px, 390px di bawah 640px). Ring ikut ditimbang dari tinggi panggung sungguhan lewat `ResizeObserver` (`--skala-tinggi`, dipagar 0,55–1,35) dan kanvas koridor sudah mengikuti induknya, jadi kincin maupun latar menyesuaikan peranti tanpa angka yang harus disetel manual; halaman kustom yang lebih panjang dari layar tetap memanjang dan menggulir seperti biasa.
* **Bingkai koridor adalah bilah logam solid.** Kotak kedalaman digaris penuh, bukan dijahit: sisi kiri-atas lebih terang daripada kanan-bawah (cahaya dianggap datang dari kiri atas, sama seperti bingkai metal pada kartu kincin), empat sikunya menempel persis di titik sudut tiap kotak, dan satu sapuan cahaya berjalan keliling seperti pantulan yang berpindah saat kotaknya maju ke arah penonton.
* **Tangga kualitas render** (`src/lib/perangkat.ts` → `data-fx` di `<html>`): `penuh` / `hemat` / `minimal` dipilih dari `deviceMemory`, `hardwareConcurrency`, `effectiveType`, dan `prefers-reduced-motion` — semuanya sinyal pasif, tanpa izin dan tanpa membaca env. `hemat` melepas kilau tak berujung, blur latar, bayangan kanvas, dan separuh sinar koridor; `minimal` menghentikan loop rAF koridor dan menggambar satu bingkai diam. `prefers-reduced-motion` hanya menjangkau pengunjung yang memintanya; ponsel kelas bawah tidak meminta apa pun, dan tangga inilah yang mengurusnya.
* **Halaman portofolio hemat render**: `content-visibility: auto` pada kartu/arsip/langkah (bukan pada `#karya` yang menempel), kemunculan saat digulir lewat `animation-timeline: view()` dengan `backwards`, dan `npm run dev` memuat huruf bawaan secara memblokir sementara 15 keluarga pilihan dimuat di belakang. Semua dibungkus `@supports` dan `prefers-reduced-motion`, jadi peramban lama hanya menampilkan halaman apa adanya.

## Menyiapkan Supabase

1. Buat project Supabase, lalu buka **SQL Editor**.
2. Jalankan isi `supabase/migrations/0001_init.sql` sekali. Skrip ini membuat tabel `gallery_items`, `songs`, `user_roles`, fungsi `has_role`, policy RLS, dua bucket penyimpanan (`gallery-images`, `songs`), dan 15 slot gambar kosong.
3. Jalankan isi `supabase/migrations/0003_site_content.sql` untuk tabel konten tampilan: `site_texts` (satu baris per teks), `site_menus` (satu baris per menu), `site_appearance`, `site_motion`, dan `site_info`. Skrip ini juga mengisi benih dan menghapus `site_settings` bila masih kosong.
4. Jalankan isi `supabase/migrations/0004_carousel_layout.sql` untuk tabel `site_blocks` (geseran `x`/`y`, `scale`, `z`, dan urutan tiap bagian) sekaligus kolom geometri baru pada `site_motion`: `orientation` (horizontal/vertical), `perspective`, `stage_pct`, `radius_pct`, `hover_pct`, `ease_rate`, `fade_pct`, `deg_per_sec`, dan `view_angle` yang kini boleh negatif (melihat dari bawah). Tanpa migrasi ini panel **Carousel** dan **Tata letak** tetap terbuka, tetapi nilainya hanya tersimpan di peramban. Lanjutkan dengan `supabase/migrations/0005_gallery_image_url.sql` (kolom `image_url` pada `gallery_items`), `0006_hover_ms.sql` (lama sorot kartu), dan `0007_corridor_fade.sql` — tiga kolom `corridor_core_pct`, `corridor_fade_pct`, `corridor_edge_pct` pada `site_motion` yang menjadi sumber slider **Carousel → Gradasi latar koridor**. Selama 0007 belum dijalankan, koridor tetap tampil dengan bawaan (95 / 55 / 14) dan hanya label "koridor" yang muncul di pesan gagal menyimpan. Terakhir `0008_kontak.sql` — kolom `whatsapp` dan `email` pada `site_info` untuk panel **Metadata → Kontak portofolio**; sama seperti di atas, selama 0008 belum jalan hanya label "kontak" yang gagal dan seluruh metadata halaman tetap tersimpan. Lalu `supabase/migrations/0009_tautan_bilah.sql` — kolom `tautan` dan `hanya_admin` pada `site_menus` untuk panel **Konten → Tautan luar**, sekaligus benih lima baris `taut:` (Sistem Administrasi, Deconstruction Store, G-Harvest-Days, Konsol Kelola, Kode Sumber). Rangkai dengan `supabase/migrations/0010_tautan_portofolio.sql`: skrip kedua memangkas benih itu menjadi tiga contoh layanan dan memindahkan alamat sistem administrasi ke host barunya. Bentuknya sama: tanpa 0009 hanya label "tautan" yang gagal disimpan, dan menu bilah atas yang lama tetap tersimpan. Terakhir `supabase/migrations/0011_tautan_judul_galeri.sql` — kolom `link_url` pada `gallery_items` supaya **judul kartu galeri** bisa ditautkan ke situs karyanya (panel **Perpustakaan → Gambar galeri**), plus alamat untuk baris Deconstruction Store dan Harvest Days. Selama 0011 belum dijalankan galeri tetap utuh (`listGallery()` membaca `select('*')`), hanya judulnya tidak ada yang menaut. Lalu `supabase/migrations/0012_karya_terbaik_di_kincin.sql` — isinya data, bukan skema: tiga bingkai contoh di posisi 4-6 diisi karya nyata (Arunika, Pamong, Saung Wangun) dan judul kartu lama diberi awalan kategori. Setiap `UPDATE` di sana memang punya `where position = …`, tetapi SQL Editor tetap menampilkan peringatan "UPDATE without a WHERE clause" dan tombol **Run query** kedua yang harus ditekan; kalau hanya "Run" yang diklik, migrasinya tidak jalan sama sekali. Lalu `supabase/migrations/0013_tautan_profil_perusahaan.sql` — satu baris: `link_url` untuk kartu Saung Wangun, baru boleh dijalankan setelah `https://saung-wangun-…qoder.website/` benar-benar menjawab 200. Lalu `supabase/migrations/0014_detail_galeri.sql` — kolom `detail_urls text[]` pada `gallery_items` supaya satu kartu punya sampai enam gambar detail di layar penuh; pagarnya fungsi SQL `immutable` (`gallery_detail_urls_aman`) karena `CHECK` tidak boleh berisi subquery, dan fungsinya wajib `grant execute` sebab `CHECK` dievaluasi dengan hak peran yang menulis baris. Terakhir `supabase/migrations/0015_bidikan_detail_karya.sql` — isinya data, bukan skema: tiga bidikan asli (Arunika langkah 1 wizard reservasi, Pamong pemilih identitas demo, Deconstruction halaman Terlaris) dipasang ke posisi 4, 5, dan 2. Keduanya dijalankan berurutan: selama 0014 belum ada, panel **Perpustakaan** gagal menyimpan kartu karena kolom `detail_urls` belum dikenali, sedangkan galeri depan tetap aman karena `listGallery()` memakai `select('*')` lalu menormalkan kolom yang hilang menjadi daftar kosong. Pada 2 Desember 2026 keduanya sudah dijalankan berurutan di proyek tayang: `gallery_items.detail_urls` ada dengan `CHECK (gallery_detail_urls_aman(detail_urls))`, tiga baris (posisi 2, 4, 5) terisi alamatnya, peran `anon` masih bisa membaca kolom itu tetapi `UPDATE`-nya ditolak (`permission denied for table gallery_items`), dan percobaan menulis `{javascript:alert(1)}` gagal dengan galat `23514` — persis yang diuji `src/test/gallery-rules.test.ts`.
5. Buat akun admin lewat **Authentication → Users → Add user → Create new user** (jangan lupa matikan "Confirm email" atau gunakan jalur ini supaya akun langsung terkonfirmasi).
6. Ambil UUID akun tersebut, lalu jalankan:

   ```sql
   insert into public.user_roles (user_id, role)
   values ('UUID_AKUN_ANDA', 'admin')
   on conflict (user_id, role) do nothing;
   ```

7. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env`. Kunci hanya boleh berada di berkas `.env` (sudah di-`gitignore`) — jangan ditempel ke obrolan, dokumentasi, atau commit.

Tanpa `.env`, aplikasi tetap tampil dan menampilkan pesan bahwa backend belum disambungkan.

## Struktur

| Lokasi | Isi |
| --- | --- |
| `src/components/Gallery.tsx` | Ring 3D, header, kontrol putaran, viewer penuh |
| `src/components/SidePanel.tsx` | Panel samping: terang/gelap, palet, pasang aplikasi, layar penuh |
| `src/components/PerspectiveCorridor.tsx` | Latar koridor canvas 30 FPS |
| `src/components/MusicPlayer.tsx` | Pemutar musik melayang + playlist |
| `src/admin/App.tsx` | Kerangka konsol: gerbang login, bilah kiri, bar Simpan |
| `src/admin/registry.tsx` | Daftar `PANEL` — satu entri untuk setiap menu baru |
| `src/admin/store.tsx` | Muat semua tabel konten, draf bersama, simpan, dan cek peran |
| `src/admin/fields.tsx` | `Grup`, `Baris`, `Sakelar`, `Geser`, `Pilihan`, `Isian` |
| `src/admin/panels/` | Isi tiap menu: teks, menu, halaman, tautan luar, carousel, tata letak, tampilan, metadata, basis data, gambar, lagu |
| `src/admin/MiniKarousel.tsx` | Pratinjau ring 3D kecil yang ikut angka yang sedang disunting |
| `src/admin/boot.tsx` | Titik masuk konsol: judul, `noindex`, palet awal, lalu render |
| `src/lib/routes.ts` | Kenali `/ceopusat` dari dokumen root sehingga alamatnya tanpa `.html` |
| `src/components/ui/Switch.tsx` | Toggle bar untuk mengaktifkan menu |
| `src/lib/gallery.ts` | Lapisan data Supabase (baca, simpan, hapus, unggah) |
| `src/lib/settings.ts` | Baca/tulis enam tabel konten + preferensi perangkat |
| `src/lib/theme.ts` | Lima palet warna, varian terang/gelapnya, dan `terapkanPalet()` untuk galeri sekaligus konsol |
| `src/lib/pwa.ts` | Kenali peranti, petunjuk pasang, salin alamat, layar penuh |
| `src/lib/motion.ts` | Aturan putaran bawaan, perlambatan hover, gerbang peran admin |
| `public/sw.js` | Cache inti agar situs bisa dipasang dan dibuka luring |
| `src/styles.css` | Token tema light/dark + palet + seluruh gaya galeri |
| `portofolio.html` | Halaman portofolio: lima karya tayang + proyek internal, FAQ, JSON-LD |
| `src/portofolio.css` | Gaya halaman portofolio: latar hitam polos, tanpa garis pembatas bercahaya |
| `src/portofolio.ts` | Pengisi tahun di kaki halaman portofolio (satu-satunya skrip di sana) |
| `public/karya/*.png` | Tangkapan layar asli tiap karya (800×500; kartu Saung 800×375 hasil potongan; 6-bit) untuk kartu galeri dan portofolio |
| `tools/png.cjs` | Pustaka dekode/resample/encode PNG murni Node tanpa dependensi luar |
| `tools/gambar.cjs` | Pembuat thumbnail tangkapan layar, ilustrasi koridor, dan kartu berbagi 1200×630 |

Tabel konten: `site_texts`, `site_menus`, `site_blocks`, `site_appearance`, `site_motion`, `site_info` — setiap data pada halaman punya barisnya sendiri, dibaca saat boot dan ditulis dari konsol. `site_blocks` hanya menyimpan geometri; menyala/matinya bagian tetap milik `site_menus.enabled` supaya tidak ada dua kebenaran untuk hal yang sama.

### Membuat menu dan halaman baru

Panel **Halaman** di konsol membuat halaman sendiri tanpa menyentuh database secara manual. Karena kolom `key` pada `site_texts` dan `site_menus` berupa `text primary key` bebas (bukan enum), satu halaman baru hanya menulis tiga baris biasa — **tidak perlu migrasi SQL**:

| Baris | Tabel | `key` | Isi |
| --- | --- | --- | --- |
| Menu | `site_menus` | `hal:<slug>` | nama di bilah atas, urutan, dan tuasa tampil |
| Judul | `site_texts` | `hal:<slug>:judul` | judul + warna + jenis huruf |
| Isi | `site_texts` | `hal:<slug>:isi` | paragraf; baris kosong berpindah paragraf |

`slug` diturunkan dari nama menu (`slugBersih()`), dan bila sudah dipakai akan diberi akhiran `-2`, `-3`. Halaman dibuka lewat **rute hash** `#/hal/<slug>`, bukan path: host hanya mem-fallback path yang berakhiran garis miring, sehingga path dalam bentuk apa pun berisiko balas 404, sedangkan hash tidak pernah dikirim ke server. Galeri membaca hash di `src/components/Gallery.tsx` dan merender `src/components/HalamanKustom.tsx`; tautan **Kembali** mengembalikan pengunjung ke galeri. Menekan Simpan setelah menghapus halaman ikut membuang baris `hal:%` yang tidak ada lagi di draf (`saveContent()` menyapu baris yatim), jadi halaman tidak meninggalkan sisa.

### Tautan luar: baris `taut:<slug>`

Baris berawalan `taut:` adalah daftar situs yang pernah dikerjakan **di luar** galeri ini dan dipakai sebagai bahan presentasi layanan. Isinya, sejak keputusan pemilik situs pada 30 November 2026, hanya tiga: game kasual (G-Harvest-Days), toko daring (Deconstruction Store), dan dashboard administrasi bisnis (Sistem Administrasi Bisnis). Baris Konsol Kelola dan Kode Sumber dihapus dari daftar — konsol tetap terbuka lewat tombol setelan di galeri dan `/ceopusat/`, repositori tetap ada di GitHub, hanya tidak lagi didaftar sebagai karya. Sesuai permintaan yang sama, alamat-alamat itu **tidak ditampilkan di bilah atas galeri**: satu-satunya tempatnya adalah daftar konsol, di mana tiap baris menampilkan nama, alamat, dan catatannya sebagai deskripsi menu. `Gallery.tsx` hanya merender halaman `hal:`; fungsi penyaji `daftarTautan()` beserta tipe `TautanBilah` di `src/lib/settings.ts` dihapus bersama ikon panah `.header-link-luar`, karena tidak ada lagi komponen yang memakainya. Baris `taut:` dan `hal:` tetap hidup damai di tabel yang sama; `PanelMenu` sengaja menyaring `taut:` agar daftar "Menu & bagian" hanya berisi tuas bagian situs.

| Baris | Tabel | `key` | Kolom khusus |
| --- | --- | --- | --- |
| Tautan luar | `site_menus` | `taut:<slug>` | `tautan` (alamat) dan `hanya_admin` (penanda baris) |

- **Satu pintu normalisasi.** `tautanAman()` menolak apa pun yang bukan `https://domain/…`, `/relatif`, atau `#hash`: skema `javascript:`/`data:`/`http:`, spasi, dan karakter `" ' < > \` semuanya gugur menjadi string kosong, sehingga nilai admin tidak pernah bisa menyelipkan atribut ke dalam `href`. CHECK `site_menus_tautan_check` menegakkan aturan yang sama di database, termasuk batas 500 karakter dan larangan `//host` (protocol-relative). Pintu itu tetap dipakai walaupun alamatnya kini hanya sampai di konsol: tombol **Buka** pada baris membuka alamat di tab baru dengan `rel="noopener noreferrer"`, dan normalisasi itu yang menjaganya aman.
- **Batch sendiri.** Seperti `koridor` dan `kontak`, penulisan `taut:` memakai batch terpisah yang menunggu setelah kelompok paralel lain selesai (baris `taut:` bisa saja belum ada sama sekali saat kolomnya ditulis), sehingga kegagalannya hanya memunculkan label "tautan" dan tidak menyeret menu lain.
- **`hanya_admin` hanya penanda.** Sejak baris ini tidak lagi dirender di halaman, tuas itu tinggal label pengelompok di daftar konsol — bukan kontrol akses. Barisnya tetap terbaca siapa pun lewat REST (`select('*')`), dan yang menjaga `/ceopusat` tetap RLS + `has_role`.
- **Bilah aman di layar sempit.** Yang tersisa di bilah atas hanya halaman `hal:`, tetapi aturan yang diukur tetap dipertahankan: di atas 900px lajur link ikut membungkus ke dua baris di dalam kepala, dan pada ≤900px `.header-nav` keluar dari baris itu (`position: absolute` di bawah `.gallery-header`) menjadi satu lajur selebar kepala yang bisa digeser tanpa scrollbar terlihat. Alasannya diukur waktu bilah masih berisi lima tautan: isi kepala di 360px membengkak sampai ±580px dan tombol pengaturan terlempar keluar layar.
- **Baris yatim disapu per awalan.** Simpan menghapus `taut:%` dan `hal:%` yang tidak ada di draf. Konsekuensinya: bila tab konsol masih memuat build lama dan Simpan ditekan di sana, baris `taut:` hasil migrasi ikut tersapu. Pulih dengan menjalankan ulang `0009_tautan_bilah.sql` **lalu** `0010_tautan_portofolio.sql` — 0009 sendiri menumbuhkan lagi baris Konsol Kelola dan Kode Sumber yang sudah dicabut, dan `on conflict (key) do nothing` menjaga suntingan yang sudah ada. Alternatifnya: reload paksa tab konsol setelah rilis.

### Judul kartu yang menaut ke situs: kolom `gallery_items.link_url`

Satu baris galeri sekarang membawa tiga hal yang terlihat: gambar, judul, dan — kalau diisi — alamat situs aslinya. Pengunjung mengklik judul di viewer dan situs karya terbuka di **tab baru**, sehingga putaran galeri, posisi kartu, dan pilihan tema tidak ikut hilang.

| Bagian | Tempat | Perilaku |
| --- | --- | --- |
| Kolom | `gallery_items.link_url` (dari `0011_tautan_judul_galeri.sql`) | `text` boleh kosong; CHECK menolak `//host`, skema selain `https://`, spasi, dan kutip |
| Sunting | konsol → **Perpustakaan → Gambar galeri** → isian "Alamat web judul" | panel `langsung`: nilai ditulis saat tombol Simpan ditekan, bukan lewat draf konten |
| Render | `<h2>` pada `.viewer-details` di `src/components/Gallery.tsx` | `<a target="_blank" rel="noopener noreferrer">` + ikon `ExternalLink`; tanpa alamat, judul tetap teks biasa |

- **Satu penyaring, `tautanJudul()`.** Fungsi kecil di `src/lib/gallery.ts` ini satu-satunya jalan menuju `href` judul: ia memanggil `tautanAman()` (pagar yang sama dengan menu `taut:`) dan **selalu mengembalikan string kosong untuk bingkai tanpa foto**, karena nama bingkai contoh berasal dari `src/lib/contoh.ts` dan tidak boleh menunjuk ke situs mana pun. `Gallery.tsx` dan tooltip daftar konsol sama-sama memakainya, jadi aturannya tidak ditulis dua kali.
- **Validasi waktu simpan.** `saveGalleryItem()` menolak alamat yang tidak sah dengan pesan "Alamat web judul harus diawali …" alih-alih diam-diam mengosongkannya, persis seperti kolom `image_url` menolak `javascript:` yang masuk ke `<img src>`. Nilai bersih ditulis apa adanya atau `null`.
- **Baca pakai `select('*')`.** `listGallery()` dulu minta daftar kolom eksplisit; itu membuat seluruh galeri gugur (PGRST204) kalau migrasi 0011 belum dijalankan. Sekarang kolom yang hilang hanya berarti tidak ada tautan — sama seperti pola `loadContent()`.
- **Kartu tetap hanya gambar.** Aturan lama bertahan: tidak ada judul atau tombol yang menempel permanen pada bingkai di kincin (`.tile-info` sudah dicabut). Tautan judul hidup di viewer yang dibuka setelah kartu diklik, satu-satunya tempat nama karya dibaca.

## Konsol `/ceopusat`

Pengelolaan berada di alamat sendiri, **`/ceopusat`** — tanpa `.html`. Konsol bukan entri build ketiga: `src/main.tsx` mengenali alamat itu lewat `ruteKonsol()` dan memuat `src/admin/boot.tsx` sebagai chunk terpisah, sehingga pengunjung galeri tetap tidak menanggung kode pengelola. Konsol memasang `noindex, nofollow` sendiri sehingga tidak dirayapi.

Perilaku host yang sudah diukur pada rilis ini (`prepare_site` dengan `spa: true`):

| Alamat | Balasan host |
| --- | --- |
| `/ceopusat/` | 200 — `index.html` (fallback hanya untuk path berakhiran garis miring) |
| `/ceopusat` | **404** — `spa: true` tidak mem-fallback path tanpa garis miring |
| `/portofolio.html`, `/index.html`, `/` | 200 seperti adanya |

Karena itu `public/sw.js` menjembatani bentuk tanpa garis miring: permintaan navigasi yang dibalas bukan-200 ditukar dengan `index.html` dari cache, jadi alamat tetap terbaca `/ceopusat` dan tidak ada halaman 404 di layar. Konsekuensinya, service worker harus sudah terpasang lebih dulu — masuk dari halaman galeri (tautan **Konsol**), atau buka sekali `/ceopusat/` pada peramban yang benar-benar baru, setelah itu `/ceopusat` selalu bisa dipakai langsung dan bisa di-bookmark.

- **Satu daftar, semua menu.** `src/admin/registry.tsx` memegang `PANEL`; bilah kiri, judul, isi, dan apakah bar Simpan muncul diambil dari daftar itu. Menambah menu = menambah satu entri, bukan menyalin tombol tab.
- **Lima kelompok + satu layar ikhtisar.** `Ikhtisar` (kelompok Konsol) adalah panel pertama yang dilihat: miniatur putaran, kisi angka nyata (teks tampil, tuas nyala, halaman kustom, posisi slot, jumlah foto, jumlah lagu), daftar "yang perlu ditindak", dan pintasan ke sepuluh panel lainnya. Sisanya: Konten (Teks, Menu & bagian, Halaman, Tautan luar), Carousel (Carousel, Tata letak), Situs (Tampilan, Metadata, Basis data), Perpustakaan (Gambar galeri, Musik latar).
- **Dua jenis panel.** Panel `draf` menyunting salinan bersama dan baru tayang setelah tombol **Simpan**; panel `langsung` (gambar, lagu, basis data) menulis sendiri per tindakan.
- **Pratinjau hidup.** Palet dan tema yang sedang disunting langsung terlihat di konsol, dan panel Carousel menampilkan ring mini yang ikut angka yang diketik.
- **Gerbang tunggal.** `store.tsx` memeriksa sesi lewat `supabase.auth.getSession()` lalu peran lewat RPC `has_role`; tanpa sesi ditampilkan formulir masuk, bukan pesan "bukan admin". Menulis tetap dijaga RLS, bukan disembunyikan UI.
- **Mengisi layar, tidak dipotong.** Cangkang setinggi jendela pada semua lebar (`height: 100svh`, `overflow: hidden`): kepala dan bilah diam, hanya `.ad-utama` yang menggulir, dan bar Simpan adalah kaki cangkang di luar area gulir — bukan `position: sticky`, yang dulu mengambang di atas baris terakhir panel. Di bawah 900px bilah menjadi laci. Kanvas 16∶10 pada panel **Tata letak** dibatasi dari tinggi layar (`max-width: calc(min(52svh, 560px) * 1.6)`) supaya tidak terpotong di jendela pendek.
- Saat **Tata letak**, bagian digeser di kanvas perkiraan 16∶10; yang disimpan hanyalah pergeseran (`x`/`y` dalam persen, `scale`, `z`) dari tempat semula, jadi layar dengan tinggi berbeda tetap rapi.

## Pasang sebagai aplikasi

Panel pengaturan (ikon slider di kanan atas) punya grup **Aplikasi**.

- **Chrome, Edge, Android**: bila peramban sudah menyiapkan pemasangan, tombol "Instal sebagai aplikasi …" aktif dan menampilkan dialog pemasangan resmi — hasilnya ikon sendiri di desktop, taskbar, atau layar utama.
- **iPhone/iPad dan Safari**: peramban tidak pernah menawarkan pemasangan, jadi ikuti langkah manual yang dicetak di panel (Bagikan → "Add to Home Screen").
- **Firefox**: tidak memasang situs sebagai aplikasi; panel menyarankan Chrome/Edge.
- **Webview** (halaman yang dibuka di dalam aplikasi lain, termasuk jendela Qoder): tombol tetap nonaktif dan panel menampilkan peringatan serta kolom alamat siap salin. Buka alamat itu di Chrome/Edge untuk memasang.

Persyaratannya sudah dipenuhi: `manifest.webmanifest`, ikon 192px dan 512px, HTTPS, dan service worker `sw.js` dengan handler `fetch`. Service worker hanya didaftarkan pada hasil build (`import.meta.env.PROD`) agar dev server tetap bisa hot reload.

## Halaman portofolio

`portofolio.html` adalah halaman karya yang dibangun dari entri kedua di `vite.config.ts` (`utama` + `portofolio`). Seluruh isinya — judul, kartu karya, FAQ, dan data terstruktur JSON-LD (`ItemList` + `FAQPage`) — ditulis langsung di HTML, jadi mesin cari dan pratinjau tautan membacanya tanpa menjalankan JavaScript; `src/portofolio.ts` hanya mengisi tahun di kaki halaman dan `src/portofolio.css` memakai token warnanya sendiri di atas latar `#000000`; antarbagian dipisahkan oleh jarak, bukan garis, sama seperti halaman galeri yang sekarang polos.

Tautan pada kartu hanya dipasang ke situs yang benar-benar menjawab HTTP 200. Editor Pola Jahit tidak dipasang sebagai kartu karena pekerjaannya belum selesai; tangkapan layarnya disimpan di `tools/arsip/` supaya bisa dipasang lagi nanti. G-Perspective AI Web Builder serta G-Tutorial ditulis sebagai proyek internal tanpa tautan karena belum tayang — situs G-Tutorial sudah dihapus (`lifecycle: deleted`, menjawab HTTP 404), jadi tidak boleh ditautkan sampai tayang lagi dan benar-benar bisa dibuka.

Sebelum halaman ini dipakai promosi:

- Nomor WhatsApp dan alamat email cukup diisi dari **konsol → Metadata → Kontak portofolio** (kolom `whatsapp` dan `email` pada `site_info`, dari `supabase/migrations/0008_kontak.sql`); `src/portofolio.ts` membaca keduanya lewat REST biasa lalu menimpa `href` tombolnya, jadi berkas ini tidak perlu disentuh lagi. Nomor boleh diketik apa adanya (`0812-3456-7890` atau `+62 812 3456 7890`) karena yang tersimpan adalah digit berkode negara. Selama kolom itu masih kosong, `portofolio.html` menampilkan `628xxxxxxxxxx` dan `email-anda@domainanda.com` — dan angka itulah yang dibaca mesin cari serta pratinjau tautan, jadi sebelum halaman ini dipakai promosi isilah kolomnya (atau tanam angka aslinya di HTML). `wa.me` dan `mailto:` yang fiktif membuat pesan calon klien hilang tanpa pemberitahuan.
- Sepuluh bingkai pertama sudah berisi karya nyata (`0012_karya_terbaik_di_kincin.sql` mengisi posisi 4-6, `0016_karya_lengkap.sql` mengisi posisi 7-10 dan menghapus bingkai kosong sisanya), jadi `contohSlot()` / `contohTeks()` tidak pernah muncul lagi di situs tayang — keduanya tetap ada sebagai cadangan bila basis data belum terisi. Sembilan dari sepuluh kartu menaut ke situs aslinya lewat `link_url`; kartu pertama sengaja tanpa tautan karena ia memang situs ini sendiri. Setiap kartu membawa gambar halaman lain lewat `detail_urls` (`0015_bidikan_detail_karya.sql` lalu `0016_karya_lengkap.sql`), satu sampai lima per kartu, yang tampil sebagai strip thumbnail di bawah gambar besar pada layar penuh — judul dan deskripsi tetap satu per kartu. Di kartu, jumlah gambar ditandai sudut foto bertumpuk plus angka kecil saat kursor masuk, supaya pengunjung tahu ada halaman lain sebelum membukanya.
- Strip thumbnail di layar penuh boleh berjalan sendiri: `supabase/migrations/0018_ganti_gambar_otomatis.sql` menambah `detail_auto` (bawaan `true`) dan `detail_sec` (1–30, bawaan `4`) pada `site_motion`, disunting dari **Carousel → Layar penuh** dan ditulis lewat batch `otomatis` yang terpisah. Selama 0018 belum dijalankan, layar penuh tetap berganti otomatis empat detik sekali — nilainya diambil dari bawaan kode — dan hanya label "otomatis" yang muncul bila pengelola menekan Simpan.
- Gambar pratinjau tautan (`public/og-galeri.png`, 1200×630) adalah **tangkapan layar kincin yang sebenarnya**, bukan komposisi `tools/gambar.cjs kartu`: Chrome tanpa antarmuka pada `--window-size=1200,630` yang diarahkan ke pratinjau `dist/` lokal (`vite preview`), bukan ke situs tayang, karena rilis yang sudah terbit menempelkan lencana "Made with Qoder" ke dalam bidikan. Jangan mengompresnya dengan `bit` di bawah 8 — `kartu … 6` dan bahkan `8` menghancurkan gradien radial koridor menjadi pita pelangi, dan hasilnya justru lebih besar dari PNG mentah 206 kB. Nilai `site_info.og_image` dipindah dari `/logo.png` ke `/og-galeri.png` oleh `supabase/migrations/0017_gambar_pratinjau_tautan.sql`; selama 0017 belum dijalankan, halaman akar yang sudah dibaca peramban tetap menunjukkan logo (bukan kincin) karena yang menang adalah nilai dari basis data — sementara perayap tanpa skrip sudah melihat berkas yang benar sejak rilis ini terbit.
- Gambar kartu dibuat ulang dari tangkapan layar 1280×800 dengan perkakas sendiri:
  `node tools/gambar.cjs kecil sumber.png public/karya/nama.png 800 7` lalu
  `node tools/gambar.cjs kartu public/og-portofolio.png 6 public/karya/arunika-reservasi.png public/karya/deconstruction-store.png public/karya/pamong-administrasi.png public/karya/harvest-days.png`
  Tiga sumber ditata dua kartu di atas dan satu kartu melebar di bawah; empat sumber memakai kisi 2×2.
  Kedalaman warna diisi `7`, bukan `6`: `tulisPng()` di `tools/png.cjs` memilih filter per baris dari byte yang sudah
  terfilter, jadi pada bit 6 ada satu baris piksel per berkas yang rusak menjadi garis-garis warna.
- Sejak `0016_karya_lengkap.sql` seluruh `/karya` dibuat dengan satu perkakas lain, `tools/mockup.cjs`, supaya kincin
  terlihat seperti deretan layar sungguhan dan bukan potongan halaman web yang ditempel:
  `node tools/mockup.cjs sumber.png public/karya/nama.png 7 800`. Perintah itu menaruh bidikan di dalam bodi perangkat
  bersudut membulat, bilah alamat, dan kaca layar, lalu menambahkan cahaya studio di latar, lantai berkilau, dua puluh
  enam lapis bayangan, tepi logam yang lebih terang di atas-kiri dan lebih gelap di bawah-kanan, satu sapuan kilau
  diagonal, dan vignette — semuanya dihitung dari piksel, tanpa dependensi luar. Kacauannya sengaja dijaga lembut
  (`jarak / 0.13`, kilau dipangkat dua kali 17) karena banyak bidikan bertema terang; pada nilai yang lebih kuat halaman
  putih tampak seperti tertutup kabut.
- Bidikannya diambil Chrome tanpa antarmuka, satu perintah per situs:
  `"…/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=1280,800 --virtual-time-budget=18000 --screenshot=… "https://arunika-reservasi-c6vh82w25x7.qoder.website/"`.
  Angka `virtual-time-budget` menentukan hasilnya: di bawah 8 detik Saung Wangun masih kosong karena teks hero baru muncul
  setelah animasi masuk selesai. Untuk karya yang belum tayang, alamatnya `file:///…/dist/index.html` (kedua proyek itu
  memakai `base: './'` sehingga bundelnya jalan dari sistem berkas tanpa aturan rewrite). Kartu Saung dipotong 600 piksel
  dari atas (`potong(gambar, 1280, 600, 0)` di `tools/png.cjs`) karena dialog cookie-nya menempel di bawah — potongan,
  bukan penyembunyian: tidak ada elemen yang diubah di sumbernya.
- Tangkapan layar Nexora Business OS diambil dengan Chrome headless pada salinan `dist/` proyek itu di folder sementara
  (`--window-size=1440,900 --virtual-time-budget=20000 --screenshot=...`), setelah sebuah `seed.html` menanam
  `nxr.db.v1` hasil `buildSeed()` proyek itu plus sesi demo ke `localStorage`. Alasannya: aplikasi hanya menampilkan
  dashboard setelah identitas demo dipilih di layar masuk, dan sekali tembakan screenshot tidak bisa mengklik. Berkas
  kerangka kerja itu tidak pernah masuk ke repo ini maupun ke proyek Nexora — hanya `public/karya/nexora-business-os.png`
  hasil `kecil` yang tersimpan, dan hash bundel `index-B3EwNx43.js` lokal sama dengan yang tayang sehingga yang terlihat di
  kartu memang antarmuka yang dipublikasikan.
- Jangan menambahkan angka harga, jumlah klien, atau rating yang tidak bisa dibuktikan. FAQ sengaja tidak mencantumkan harga karena belum ada daftar tarif yang disepakati.

## Aturan teknis

- Publik hanya berhak membaca: tulis, sunting, dan hapus memerlukan peran `admin` yang dibuktikan oleh `has_role` di sisi database (RLS), bukan hanya disembunyikan di UI.
- Rotasi carousel memakai CSS 3D ring dengan perhitungan berbasis delta waktu, bukan interval tetap, agar kecepatannya konsisten pada refresh rate berapa pun.
- Kursor di atas foto tidak menghentikan putaran, hanya menurunkannya ke 18% lewat kurva eksponensial, lalu naik kembali secara perlahan saat kursor pindah. Pembesaran kartu ikut transisi `cubic-bezier` 1,1 detik.
- `prefers-reduced-motion: reduce` mematikan seluruh transisi dan semua animasi dekoratif (kedip, napas kartu, pita specular pada garis logam), tetapi tidak lagi memutuskan putaran: kincin berjalan otomatis sejak 2 Desember 2026 dan tombol Jeda menyimpan pilihan per perangkat. Pengunjung yang tidak suka berputar tinggal menekan tombol itu.
- Geometry scene (radius, sudut pandang, kanvas) dipisah dari token tema; palet warna hanya menulis ulang variabel CSS.
