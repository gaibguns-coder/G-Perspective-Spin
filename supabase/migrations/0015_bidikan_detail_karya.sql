-- 0015 — Gambar detail untuk karya yang sudah ada di kincin.
--
-- Kolom detail_urls (migrasi 0014) hanya dipakai di layar penuh: satu gambar utama
-- plus sampai enam bidikan yang menjelaskan kalimat pada deskripsi. Isinya di sini
-- tangkapan layar asli dari situs yang sudah tayang, diambil peramban tanpa kepala
-- pada 2 Desember 2026, lalu dikecilkan ke 800x500:
--   * Arunika   -> langkah 1 wizard reservasi (layanan, ringkasan, harga per sesi)
--   * Pamong    -> pemilih identitas demo dengan lima role, tanpa kolom sandi
--   * Deconstruction -> halaman Terlaris dengan filter kategori, warna, dan urut
-- Saung Wangun sengaja tidak diisi: setiap rute menampilkan dialog cookie di atas
-- kontennya pada profil bersih, jadi bidikannya akan menyesatkan.
--
-- Berkasnya ikut didaftarkan di INTI public/sw.js, dan penamaan dijaga supaya
-- tes "setiap /karya yang disebut ada" tetap berlaku.

update public.gallery_items set
  detail_urls = '{/karya/deconstruction-store-detail.png}'::text[]
where position = 2;

update public.gallery_items set
  detail_urls = '{/karya/arunika-reservasi-detail.png}'::text[]
where position = 4;

update public.gallery_items set
  detail_urls = '{/karya/pamong-administrasi-detail.png}'::text[]
where position = 5;
