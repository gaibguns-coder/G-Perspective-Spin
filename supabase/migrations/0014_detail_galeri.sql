-- 0014 — Satu kartu boleh punya beberapa gambar detail di layar penuh.
--
-- `detail_urls` menyimpan alamat gambar tambahan yang ditampilkan sebagai strip
-- thumbnail di viewer; gambar utamanya tetap `image_url`, dan judul serta
-- deskripsi tetap satu baris. Sama seperti kolom alamat lain, hanya awalan "/"
-- atau "https://" yang boleh — `javascript:` dan `data:` akan masuk ke
-- <img src>, jadi ditolak di database, bukan hanya di UI.
--
-- CHECK tidak boleh berisi subquery, jadi pemeriksaan per elemen dipindahkan ke
-- fungsi SQL immutable dan CHECK tinggal memanggilnya.

create or replace function public.gallery_detail_urls_aman(urls text[])
returns boolean
language sql
immutable
as $$
  select coalesce(array_length(urls, 1), 0) <= 6
     and not exists (
       select 1
         from unnest(urls) as u (nilai)
        where u.nilai is null
           or length(u.nilai) = 0
           or length(u.nilai) > 600
           or u.nilai !~ '^(/[^/]|https://)'
           or u.nilai ~ '[[:space:]"''<>\\]'
     );
$$;

comment on function public.gallery_detail_urls_aman(text[]) is
  'Pagar isi gallery_items.detail_urls: maksimal enam alamat, tiap alamat diawali "/" atau "https://", tanpa spasi dan kutip.';

-- CHECK dievaluasi dengan hak peran yang menulis baris, jadi fungsinya harus bisa dijalankan semua peran.
grant execute on function public.gallery_detail_urls_aman(text[]) to anon, authenticated, service_role;

alter table public.gallery_items
  add column if not exists detail_urls text[] not null default '{}'::text[];

alter table public.gallery_items
  drop constraint if exists gallery_items_detail_urls_check;

alter table public.gallery_items
  add constraint gallery_items_detail_urls_check
  check (public.gallery_detail_urls_aman(detail_urls));

comment on column public.gallery_items.detail_urls is
  'Alamat gambar detail (awalan "/" atau "https://"), tampil sebagai thumbnail di layar penuh; kosong berarti kartu hanya punya gambar utama.';
