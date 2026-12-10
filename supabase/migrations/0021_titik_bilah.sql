-- 0021 — Titik kedip di bilah atas bisa dimatikan dari konsol.
--
-- Bilah atas galeri memasang titik kecil di depan tulisan "Sedang berputar" /
-- "Dijeda". Titik itu menandakan kincin berjalan, tetapi pada bilah yang sudah padat
-- ia justru terlihat seperti sisa ruang kosong — terutama saat teks status disembunyikan.
-- Kolom ini menyerahkan keputusannya kepada pengelola; bawaannya mati supaya bilah
-- atas kembali bersih seperti yang diminta.

alter table public.site_motion add column if not exists header_dot boolean not null default false;

comment on column public.site_motion.header_dot is
  'Bila true, titik kedip tampil di depan teks status pada bilah atas galeri.';
