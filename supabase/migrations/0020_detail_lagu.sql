-- 0020 — Setiap lagu punya catatan detail yang terbaca pengelola.
--
-- Tabel songs hanya menyimpan judul, berkas, dan urutan, jadi panel "Musik latar"
-- cuma bisa menampilkan nama file. Empat kolom di bawah memuat hal yang paling
-- dibutuhkan pengelola galeri: berapa lama lagu diputar, seberapa besar berkasnya,
-- siapa penciptanya (penting untuk kredit musik), dan apakah lagu itu ikut diputar
-- atau disimpan dulu tanpa dihapus.
--
-- Idempoten: boleh dijalankan ulang. Semua kolom punya nilai aman sehingga baris
-- lama tetap terbaca; durasi dan ukuran diisi kemudian oleh konsol saat lagu diukur.

alter table public.songs add column if not exists duration_ms integer
  check (duration_ms is null or duration_ms between 0 and 86400000);
alter table public.songs add column if not exists file_size     bigint
  check (file_size is null or file_size between 0 and 26214400);
alter table public.songs add column if not exists artist        text not null default '';
alter table public.songs add column if not exists enabled       boolean not null default true;

comment on column public.songs.duration_ms is
  'Panjang lagu dalam milidetik, diukur peramban saat unggah; null berarti belum terukur.';
comment on column public.songs.file_size is
  'Ukuran berkas audio dalam byte, maksimal mengikuti batas unggah 25 MB.';
comment on column public.songs.artist is
  'Pencipta atau penyanyi, tampil sebagai kredit di konsol; kosong berarti tidak dikreditkan.';
comment on column public.songs.enabled is
  'Bila false, lagu disalin ke daftar pustaka tetapi tidak diputar ke pengunjung.';

-- Urutan putar pengunjung hanya mengambil baris yang dinyalakan; indeks ini menjaga
-- kueri itu tetap murah walau daftar lagu bertambah.
create index if not exists songs_enabled_position
  on public.songs (enabled, position, created_at);
