-- 0024 — Titik pemisah di kanan garis kaki bisa dimatikan dari konsol.
--
-- Kanan garis kaki menampilkan dua angka (jumlah karya dan jumlah halaman) yang
-- dipisahkan satu titik kecil. Titik itu masuk grup "Titik kedip" di panel Carousel,
-- tetapi bawaannya tetap menyala: pemisah ini sudah ada sejak halaman dibuat, jadi
-- tuasnya hanya memberi pilihan melepas, bukan mengubah tampilan yang dikenal
-- pengunjung. Bawaan true menjaga garis kaki tayang persis seperti sebelumnya.

alter table public.site_motion add column if not exists footer_sep boolean not null default true;

comment on column public.site_motion.footer_sep is
  'Bila true, titik kecil memisahkan jumlah karya dan jumlah halaman di kanan garis kaki galeri.';
