-- 0026 — Setiap kartu karya punya lima gambar detail untuk layar penuh.
--
-- Permintaannya: saat kartu dibuka layar penuh, gambar yang bisa digeser masih satu
-- sampai empat per karya padahal batas MAX_DETAIL di src/lib/gallery.ts adalah enam.
-- Migrasi ini menambah bidikan halaman lain dari situs tayang yang sama ke tiap kartu
-- sehingga semuanya berisi lima gambar detail — dengan gambar utama menjadi enam
-- bingkai di layar penuh. Semua berkas adalah tangkapan layar asli yang dibingkai
-- tools/mockup.cjs dan punya kembaran .webp di folder karya; gambar detail tetap tidak
-- masuk INTI public/sw.js dan dilayani cache runtime seperti keputusan migrasi 0016.
--
-- Tiga berkas *-detail.png warisan 0015 tetap tidak dipasang: dua di antaranya
-- (arunika-reservasi-detail, pamong-administrasi-detail) hanya bidikan ulang halaman
-- yang sudah diwakili gambar utama atau gambar detail lain, dan yang dipakai di sini
-- adalah halaman lain yang benar-benar berbeda.
--
-- Bentuk larik mengikuti CHECK gallery_detail_urls_aman (migrasi 0014): maksimal enam
-- alamat, tiap alamat diawali "/" dan tanpa spasi.

-- 1. G-Perspective Spin — layar penuh kartu sendiri dan kartu lain, plus konsol.
update public.gallery_items set
  detail_urls = '{/karya/galeri-3d-portofolio.png,/karya/galeri-3d-sorotan.png,/karya/galeri-3d-sorotan-dekon.png,/karya/galeri-3d-sorotan-arunika.png,/karya/galeri-3d-konsol.png}'::text[]
where position = 1;

-- 2. Deconstruction Store — katalog koleksi dan halaman desain custom.
update public.gallery_items set
  detail_urls = '{/karya/deconstruction-produk.png,/karya/deconstruction-keranjang.png,/karya/deconstruction-terlaris.png,/karya/deconstruction-store-detail.png,/karya/deconstruction-custom.png}'::text[]
where position = 2;

-- 3. Harvest Days — kandang ternak dan area tambang.
update public.gallery_items set
  detail_urls = '{/karya/harvest-ladang.png,/karya/harvest-pabrik.png,/karya/harvest-toko.png,/karya/harvest-ternak.png,/karya/harvest-tambang.png}'::text[]
where position = 3;

-- 4. Arunika — halaman tim terapis.
update public.gallery_items set
  detail_urls = '{/karya/arunika-reservasi-langkah1.png,/karya/arunika-reservasi-jadwal.png,/karya/arunika-reservasi-ringkasan.png,/karya/arunika-reservasi-admin.png,/karya/arunika-tim.png}'::text[]
where position = 4;

-- 5. Pamong — modul pelanggan (CRM).
update public.gallery_items set
  detail_urls = '{/karya/pamong-dashboard.png,/karya/pamong-laporan.png,/karya/pamong-penjualan.png,/karya/pamong-stok.png,/karya/pamong-pelanggan.png}'::text[]
where position = 5;

-- 6. Saung Wangun — halaman wawasan.
update public.gallery_items set
  detail_urls = '{/karya/saung-layanan.png,/karya/saung-portofolio.png,/karya/saung-tentang.png,/karya/saung-kontak.png,/karya/saung-wawasan.png}'::text[]
where position = 6;

-- 7. Sasareng — halaman tentang kami.
update public.gallery_items set
  detail_urls = '{/karya/sasareng-produk.png,/karya/sasareng-keranjang.png,/karya/sasareng-penjual.png,/karya/sasareng-admin.png,/karya/sasareng-tentang.png}'::text[]
where position = 7;

-- 8. Kapas Lintang — halaman koleksi.
update public.gallery_items set
  detail_urls = '{/karya/kapas-katalog.png,/karya/kapas-produk.png,/karya/kapas-keranjang.png,/karya/kapas-admin.png,/karya/kapas-koleksi.png}'::text[]
where position = 8;

-- 9. Paguron — direktori pengajar.
update public.gallery_items set
  detail_urls = '{/karya/paguron-katalog.png,/karya/paguron-kelas.png,/karya/paguron-dasar.png,/karya/paguron-admin.png,/karya/paguron-pengajar.png}'::text[]
where position = 9;

-- 10. Balekota Estates — halaman proyek dan tentang.
update public.gallery_items set
  detail_urls = '{/karya/balekota-listing.png,/karya/balekota-cari.png,/karya/balekota-agen.png,/karya/balekota-proyek.png,/karya/balekota-tentang.png}'::text[]
where position = 10;
