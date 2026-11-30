-- G-Perspective-Spin — daftar `taut:` diringkas menjadi tiga contoh layanan.
-- Jalankan setelah 0009_tautan_bilah.sql. Idempoten: boleh diulang, hasilnya sama.
--
-- Keputusan pemilik pada 30 Nov 2026: daftar ini hanya berisi tiga situs yang pernah
-- dikerjakan di luar galeri ini — game kasual, toko daring, dan dashboard administrasi
-- bisnis. Ketiganya bahan presentasi layanan ("kami juga mengerjakan situs jenis ini"),
-- bukan bagian dari situs ini. Karena itu baris Konsol Kelola dan Kode Sumber dikeluarkan:
-- konsol tetap terbuka lewat tombol setelan di galeri dan alamat /ceopusat/, repositori
-- tetap ada di GitHub — hanya tidak lagi didaftar sebagai karya.
--
-- Alamat sistem administrasi juga diperbaiki. Situs itu diganti alamatnya pada 30 Nov 2026;
-- host lama g-bisnis-adm-c6vh82w25x7.qoder.website sejak itu balas 404
-- sites_gateway_site_not_found, sedangkan pamong-c6vh82w25x7.qoder.website balas 200.

delete from public.site_menus where key in ('taut:konsol', 'taut:github');

update public.site_menus
   set label = 'Sistem Administrasi Bisnis',
       hint = 'Contoh layanan: dashboard data administrasi bisnis untuk distributor retail.',
       tautan = 'https://pamong-c6vh82w25x7.qoder.website/',
       hanya_admin = false
 where key = 'taut:administrasi';

update public.site_menus
   set label = 'Deconstruction Store',
       hint = 'Contoh layanan: toko daring streetwear dengan konsep deconstruction.',
       tautan = 'https://deconstruction-store-c6vh82w25x7.qoder.website/',
       hanya_admin = false
 where key = 'taut:toko';

update public.site_menus
   set label = 'G-Harvest-Days',
       hint = 'Contoh layanan: game kasual tanam dan panen yang berjalan realtime.',
       tautan = 'https://harvest-days-c6vh82w25x7.qoder.website/',
       hanya_admin = false
 where key = 'taut:game';
