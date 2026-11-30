-- G-Perspective-Spin — judul kartu galeri boleh ditautkan ke situs aslinya.
-- Jalankan sekali di Supabase SQL Editor setelah 0010_tautan_portofolio.sql.
-- Idempoten: boleh dijalankan ulang, dan dua UPDATE di bawah hanya mengisi baris yang
-- kolomnya masih kosong, jadi suntingan pengelola tidak pernah ditimpa.
--
-- Selama ini satu baris gallery_items hanya punya gambar, judul, dan cerita. Nama karya
-- di viewer karenanya cuma teks: pengunjung yang ingin melihat situs aslinya harus menyalin
-- alamatnya dari daftar `taut:` di konsol. Kolom ini memindahkan alamat itu ke kartunya
-- sendiri, sehingga judul "Deconstruction Store" benar-benar membuka toko tersebut.
--
-- CHECK menyalin bentuk site_menus_tautan_check apa adanya (kosong, atau ≤500 karakter
-- berawalan https://, satu garis miring, atau #; tanpa //, spasi, kutip, sudut, backslash).
-- Itu pagar anti-injeksi terakhir karena nilainya masuk ke atribut href, dan di UI sudah
-- disaring lebih dulu lewat tautanAman() di src/lib/settings.ts — jangan menambah
-- normalizer kedua di komponen.

alter table public.gallery_items drop constraint if exists gallery_items_link_url_check;
alter table public.gallery_items add column if not exists link_url text;
alter table public.gallery_items add constraint gallery_items_link_url_check check (
  link_url is null
  or link_url = ''
  or (
    length(link_url) <= 500
    and link_url !~ '[[:space:]"''<>\\]'
    and (link_url ~ '^(https://|/|#)')
    and link_url !~ '^//'
  )
);

comment on column public.gallery_items.link_url is
  'Alamat situs yang dibuka saat judul kartu di viewer diklik: https://penuh, /relatif, atau #hash. Kosong = judul hanya teks.';

-- Dua baris berfoto yang memang karya tayang ditautkan langsung; keduanya diukur menjawab
-- HTTP 200 pada 2026-11-30. Bingkai contoh (tanpa gambar) sengaja tidak ditautkan: judulnya
-- bikinan src/lib/contoh.ts, jadi tidak boleh menunjuk ke mana pun. Pencocokan memakai
-- image_url, bukan judul, agar tetap benar setelah judul diedit di konsol.
update public.gallery_items
   set link_url = 'https://deconstruction-store-c6vh82w25x7.qoder.website/'
 where coalesce(link_url, '') = ''
   and coalesce(image_url, '') ~* 'deconstruction';

update public.gallery_items
   set link_url = 'https://harvest-days-c6vh82w25x7.qoder.website/'
 where coalesce(link_url, '') = ''
   and coalesce(image_url, '') ~* 'harvest';
