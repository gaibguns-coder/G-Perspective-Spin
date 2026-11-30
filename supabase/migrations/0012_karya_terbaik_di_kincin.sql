-- 0012 — Kincin diisi karya nyata, bukan bingkai contoh.
--
-- Tiga bingkai tanpa foto (posisi 4-6) diisi karya yang benar-benar ada: situs
-- booking/reservasi, sistem administrasi usaha, dan profil perusahaan. Dua kartu
-- yang sudah ada diberi judul berawalan kategori supaya pengunjung membaca jenis
-- jasa, bukan sekadar nama merek.
--
-- Aturan yang dijaga di sini:
--   * link_url hanya diisi untuk situs yang menjawab HTTP 200 tanpa login;
--   * gambar kartu adalah tangkapan layar asli, bukan ilustrasi karangan;
--   * tidak ada angka, klien, atau penghargaan yang tidak tertulis di situsnya.

update public.gallery_items set
  title = 'Website Toko Daring — Deconstruction Store',
  description = 'Etalase satu merek dengan katalog, drop berjadwal, keranjang, pencarian cepat, dua bahasa, dan tema terang atau gelap.'
where position = 2;

update public.gallery_items set
  title = 'Website Game Browser — Harvest Days',
  description = 'Ladang, ternak, pabrik, memancing, dan misi harian yang berjalan realtime dengan simpanan pemain di server.'
where position = 3;

update public.gallery_items set
  title = 'Website Booking dan Reservasi — Arunika',
  description = 'Kalender slot studio wellness yang menghitung kapasitas dari jam operasional: pilih layanan, tentukan studio dan terapis, ambil jam yang benar-benar kosong, lalu simpan kode reservasi yang masih bisa diubah sendiri.',
  image_url = '/karya/arunika-reservasi.png',
  link_url = 'https://arunika-reservasi-c6vh82w25x7.qoder.website/'
where position = 4;

update public.gallery_items set
  title = 'Website Sistem Administrasi Usaha — Pamong',
  description = 'Satu konsol untuk stok, penjualan, pembelian, tim, dan persetujuan. Modul dapat diaktifkan per paket, hak akses mengatur tampilan dan tindakan, setiap perubahan tercatat sebagai alur buat, periksa, setujui, selesai.',
  image_url = '/karya/pamong-administrasi.png',
  link_url = 'https://pamong-c6vh82w25x7.qoder.website/'
where position = 5;

update public.gallery_items set
  title = 'Website Profil Perusahaan — Saung Wangun',
  description = 'Profil firma rancang bangun, kontraktor, dan pengadaan material: halaman layanan, portofolio proyek, artikel wawasan, dan formulir konsultasi. Seluruh isinya disunting dari panel admin tanpa basis data; merek dan angkanya contoh.',
  image_url = '/karya/saung-profil-perusahaan.png',
  link_url = null
where position = 6;
