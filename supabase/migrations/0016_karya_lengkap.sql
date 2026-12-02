-- 0016 — Kincin penuh: sepuluh karya nyata, masing-masing punya bidikan halaman lain.
--
-- Permintaannya: bingkai yang masih kosong diisi hasil kerja yang benar-benar ada,
-- kartu yang sudah masuk hanya perlu dinaikkan mutu gambarnya, dan saat layar penuh
-- dibuka pengunjung bisa melihat lebih dari satu gambar — halaman menu lain, bukan
-- cuma beranda atau dashboard.
--
-- Semua berkas di /karya adalah tangkapan layar asli yang dibingkai seperti layar di
-- atas meja studio (tools/mockup.cjs): bayangan bertingkat, kilau pada bingkai logam,
-- dan pantulan lembut di kaca. Tidak ada ilustrasi karangan dan tidak ada mockup
-- generik. Rutenya diambil dari situs yang sedang tayang, jadi apa yang terlihat di
-- gambar memang yang dikirim server.
--
-- Aturan yang dijaga di sini:
--   * link_url hanya diisi untuk host yang menjawab HTTP 200 tanpa login (diperiksa
--     2 Desember 2026 dengan `curl -o /dev/null -w '%{http_code}'`);
--   * tidak ada jumlah proyek, klien, harga, atau penghargaan yang tidak tertulis di
--     situsnya sendiri;
--   * detail_urls maksimal enam (CHECK gallery_detail_urls_aman dari migrasi 0014);
--   * hanya gambar utama kartu yang masuk INTI public/sw.js — gambar detail dilayani
--     saat layar penuh dibuka lalu diambil alih cache runtime.
--
-- Empat baris sisanya (posisi 11-14, judul "Gambar 12".. "Gambar 15") dihapus: kincin
-- sudah memuat seumur jumlah kartu, jadi bingkai kosong tidak lagi dibutuhkan dan
-- tidak ada alasan menampilkan kotak tanpa karya di halaman pemasaran.

-- 1. Kartu situs ini sendiri: judul berawalan kategori seperti kartu lain, plus
--    halaman portofolio statis yang dibaca mesin pencari.
update public.gallery_items set
  title = 'Website Galeri Foto 3D — G-Perspective Spin',
  description = 'Kincin gambar yang berputar di ruang 3D: setiap kartu bisa dibuka layar penuh, judulnya menaut ke situs aslinya, dan seluruh teks, warna, font, serta kecepatannya disunting dari konsol. Terpasang sebagai aplikasi dan tetap terbuka tanpa jaringan.',
  detail_urls = '{/karya/galeri-3d-portofolio.png}'::text[]
where position = 1;

-- 2. Deconstruction Store: halaman produk, keranjang, dan Terlaris.
update public.gallery_items set
  detail_urls = '{/karya/deconstruction-produk.png,/karya/deconstruction-keranjang.png,/karya/deconstruction-terlaris.png}'::text[]
where position = 2;

-- 3. Harvest Days: ladang, pabrik, dan toko dalam permainan.
update public.gallery_items set
  detail_urls = '{/karya/harvest-ladang.png,/karya/harvest-pabrik.png,/karya/harvest-toko.png}'::text[]
where position = 3;

-- 4. Arunika: alur reservasi langkah demi langkah sampai kalender dan konsolnya.
update public.gallery_items set
  description = 'Kalender slot studio wellness yang menghitung kapasitas dari jam operasional: pilih layanan, tentukan studio dan terapis, ambil jam yang benar-benar kosong, lalu simpan kode reservasi yang masih bisa diubah sendiri. Riwayat, pembatalan, dan daftar tunggu dikelola dari satu konsol.',
  detail_urls = '{/karya/arunika-reservasi-langkah1.png,/karya/arunika-reservasi-jadwal.png,/karya/arunika-reservasi-ringkasan.png,/karya/arunika-reservasi-admin.png}'::text[]
where position = 4;

-- 5. Pamong: dashboard pemilik, laporan, penjualan, dan stok setelah pemilih peran.
update public.gallery_items set
  detail_urls = '{/karya/pamong-dashboard.png,/karya/pamong-laporan.png,/karya/pamong-penjualan.png,/karya/pamong-stok.png}'::text[]
where position = 5;

-- 6. Saung Wangun: layanan, portofolio proyek, tentang, dan kontak.
update public.gallery_items set
  detail_urls = '{/karya/saung-layanan.png,/karya/saung-portofolio.png,/karya/saung-tentang.png,/karya/saung-kontak.png}'::text[]
where position = 6;

-- 7. Marketplace multi-penjual.
update public.gallery_items set
  title = 'Website Marketplace Multi-Penjual — Sasareng',
  description = 'Laman depan sampai belakang untuk pasar multi-penjual: jelajah katalog, satu keranjang yang menampung beberapa toko, Seller Center tempat penjual mengurus produknya sendiri, dan pusat operasi untuk admin. Data contoh hidup di perangkat, tanpa pembayaran nyata.',
  image_url = '/karya/sasareng.png',
  link_url = 'https://sasareng-marketplace-c6vh82w25x7.qoder.website/',
  detail_urls = '{/karya/sasareng-produk.png,/karya/sasareng-keranjang.png,/karya/sasareng-penjual.png,/karya/sasareng-admin.png}'::text[]
where position = 7;

-- 8. Toko daring wastra dan busana.
update public.gallery_items set
  title = 'Website Toko Daring Wastra & Busana — Kapas Lintang',
  description = 'Etalase kain dan busana dengan katalog, halaman produk, keranjang, dan pesanan yang tersimpan di perangkat; ulasan, promosi, dan pengaturan toko disunting dari panel admin. Ilustrasinya SVG inline, jadi tidak ada berkas gambar yang perlu diunduh.',
  image_url = '/karya/kapas-lintang.png',
  link_url = 'https://kapaslintang-c6vh82w25x7.qoder.website/',
  detail_urls = '{/karya/kapas-katalog.png,/karya/kapas-produk.png,/karya/kapas-keranjang.png,/karya/kapas-admin.png}'::text[]
where position = 8;

-- 9. Kursus online dan ruang belajar.
update public.gallery_items set
  title = 'Website Kursus Online & Ruang Belajar — Paguron',
  description = 'Katalog kursus yang disaring per topik, tingkat, dan format; halaman kelas dengan silabus per modul dan harga; ruang belajar peserta dengan bar progres per kelas; dan konsol platform untuk mengurus kursus, pesanan, serta audit.',
  image_url = '/karya/paguron.png',
  link_url = 'https://paguron-kelas-online-c6vh82w25x7.qoder.website/',
  detail_urls = '{/karya/paguron-katalog.png,/karya/paguron-kelas.png,/karya/paguron-dasar.png,/karya/paguron-admin.png}'::text[]
where position = 9;

-- 10. Portal properti.
update public.gallery_items set
  title = 'Website Portal Properti — Balekota Estates',
  description = 'Katalog properti jual dan sewa — rumah, apartemen, villa, tanah, ruko — dengan pencarian berfilter, halaman listing bergaleri, profil agen, favorit dan perbandingan, serta rubrik panduan properti. Semua nama, angka, dan kontak ditulis sebagai contoh.',
  image_url = '/karya/balekota-properti.png',
  link_url = 'https://balekota-properti-c6vh82w25x7.qoder.website/',
  detail_urls = '{/karya/balekota-listing.png,/karya/balekota-cari.png,/karya/balekota-agen.png}'::text[]
where position = 10;

-- Bingkai kosong yang tersisa.
delete from public.gallery_items where position > 10;

-- Catatan: tiga berkas *-detail.png warisan 0015 (arunika-reservasi-detail,
-- pamong-administrasi-detail, deconstruction-store-detail) tidak lagi dipasang ke
-- kartu karena isinya sudah tertutup bidikan per halaman di atas — wizard langkah 1,
-- pemilih peran, dan halaman Terlaris sekarang punya berkas sendiri. Ketiganya tetap
-- ada di public/karya/ karena 0015 menamai alamatnya dan riwayat migrasi tidak diubah.
