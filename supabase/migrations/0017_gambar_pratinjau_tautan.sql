-- 0017 — Gambar pratinjau tautan menunjuk bidikan kincin, bukan logo kotak.
--
-- Sejak 0003 kolom `og_image` dibawa berisi '/logo.png' (512×512). Itu terlalu kecil
-- untuk kartu `summary_large_image`: perayap yang menjalankan skrip mengambil logo
-- kotak sementara mesin cari membaca tag statis yang menunjuk bidikan kincin 1200×630
-- di `public/og-galeri.png`. Keduanya harus menyebut berkas yang sama.
--
-- Perubahan ini sengaja dipagar `where og_image = '/logo.png'`: suntingan pengelola
-- yang sudah menunjuk berkas lain tidak pernah ditimpa, dan menjalankannya ulang
-- tidak melakukan apa pun.

update public.site_info
   set og_image = '/og-galeri.png'
 where og_image = '/logo.png';

alter table public.site_info alter column og_image set default '/og-galeri.png';
