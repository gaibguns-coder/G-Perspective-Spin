-- 0018 — Layar penuh mengganti gambarnya sendiri.
--
-- Satu kartu bisa punya gambar utama plus beberapa gambar detail (kolom detail_urls
-- dari 0014). Sebelum ini penglihat harus menekan panah atau thumbnail untuk melihat
-- gambar berikutnya. Dua kolom di bawah membuat pergantian itu berjalan sendiri dan
-- memberi pengelola kendali atas jeda serta sakelarnya.
--
-- Idempoten: boleh dijalankan ulang dan tidak menimpa angka yang sudah disimpan.
-- Tidak ada kolom baru yang dibaca paksa oleh halaman depan, jadi situs tetap jalan
-- walau migrasi ini belum dijalankan (nilai bawaan diambil dari DEFAULT_MOTION).

alter table public.site_motion add column if not exists detail_auto boolean not null default true;
alter table public.site_motion add column if not exists detail_sec  integer not null default 4
  check (detail_sec between 1 and 30);

comment on column public.site_motion.detail_auto is
  'Bila true, gambar di layar penuh berganti sendiri mengikuti detail_sec.';
comment on column public.site_motion.detail_sec is
  'Jeda ganti gambar otomatis di layar penuh, dalam detik; 1 sampai 30.';
