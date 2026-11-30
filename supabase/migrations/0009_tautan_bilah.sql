-- G-Perspective-Spin — daftar tautan pada bilah atas galeri.
-- Jalankan sekali di Supabase SQL Editor setelah 0008_kontak.sql.
-- Idempoten: boleh dijalankan ulang, dan `on conflict do nothing` membuat suntingan
-- admin (nama, alamat, tuas) tidak pernah ditimpa oleh dijalankan-ulang skrip ini.
--
-- Baris biasa di site_menus selama ini hanya menyalakan/mematikan bagian halaman.
-- Dua kolom di bawah mengubahnya menjadi daftar bertaut: satu baris = satu menu di
-- bilah atas yang membuka alamatnya. Kunci berawalan `taut:` adalah baris tautan
-- (bukan bagian halaman), persis seperti `hal:` adalah baris halaman buatan admin.
--
-- CHECK bentuk alamat ditulis di sini sebagai pagar terakhir sebelum nilai masuk ke
-- atribut href: hanya boleh relatif satu garis miring (bukan //host), hash, atau https
-- penuh. `javascript:` dan `data:` tidak mungkin lolos, dan spasi/kutip/sudut tidak bisa
-- menyisipkan atribut baru di samping href.

alter table public.site_menus add column if not exists tautan text not null default ''
  check (
    tautan = ''
    or (
      length(tautan) <= 500
      and tautan !~ '[[:space:]"''<>\\]'
      and (tautan ~ '^(https://|/|#)')
      and tautan !~ '^//'
    )
  );
alter table public.site_menus add column if not exists hanya_admin boolean not null default false;

comment on column public.site_menus.tautan is 'Alamat tujuan menu pada bilah atas: /relatif, #hash, atau https://penuh. Kosong = baris ini bukan tautan.';
comment on column public.site_menus.hanya_admin is 'true = tautan hanya dirender untuk akun admin, misalnya alamat konsol.';

-- Semua alamat di bawah sudah diukur menjawab HTTP 200 pada 2026-11-30. Bentuk
-- `/ceopusat/` memakai garis miring penutup karena host hanya mem-fallback path yang
-- diakhiri garis miring; tanpa service worker, `/ceopusat` masih balas 404.
insert into public.site_menus (key, label, hint, enabled, position, tautan, hanya_admin) values
  ('taut:administrasi', 'Sistem Administrasi', 'Nexora Business OS — dashboard data administrasi bisnis.', true, 31, 'https://g-bisnis-adm-c6vh82w25x7.qoder.website', false),
  ('taut:toko',         'Deconstruction Store', 'Toko daring dengan konsep deconstruction.',             true, 32, 'https://deconstruction-store-c6vh82w25x7.qoder.website', false),
  ('taut:game',         'G-Harvest-Days',       'Game kasual tanam dan panen.',                           true, 33, 'https://harvest-days-c6vh82w25x7.qoder.website', false),
  ('taut:konsol',       'Konsol Kelola',        'Halaman pengelolaan situs — hanya terlihat oleh admin.', true, 34, '/ceopusat/', true),
  ('taut:github',       'Kode Sumber',          'Repositori G-Perspective-Spin.',                         true, 35, 'https://github.com/gaibguns-coder/G-Perspective-Spin', true)
on conflict (key) do nothing;
