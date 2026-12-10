-- 0023 — Isi halaman /portofolio.html bisa disunting dari konsol.
--
-- Halaman karya memang sengaja berdiri sebagai HTML statis supaya mesin cari dan
-- pratinjau tautan membacanya tanpa menjalankan skrip (lihat AGENTS.md). Tabel ini
-- tidak mengambil alih peran itu: ia hanya menyimpan **suntingan** pengelola, per
-- medan, sebagai satu baris jsonb. Berkas HTML tetap sumber bawaan — medan yang
-- kosong di sini berarti "pakai apa yang tertulis di HTML", sehingga halaman tidak
-- pernah kehilangan isinya bila suatu proyek belum menjalankan migrasi ini.
--
-- Satu baris (id = 1) cukup: seluruh teks halaman adalah satu dokumen, bukan daftar.
-- Jumlah kartu karya sengaja tidak bisa ditambah/dikurangi dari konsol, karena angka
-- "enam" disebut di banyak tempat yang harus tetap benar (judul bagian, badge,
-- jawaban FAQ, numberOfItems, og:description).

create table if not exists public.portofolio (
  id         integer primary key default 1,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint portofolio_cuma_satu check (id = 1),
  constraint portofolio_data_objek check (jsonb_typeof(data) = 'object')
);

comment on table public.portofolio is
  'Suntingan teks halaman /portofolio.html sebagai satu objek jsonb; kunci medan mengikuti PORTO_GRUP di src/lib/porto.ts.';
comment on column public.portofolio.data is
  'Peta kunci → teks. Nilai kosong atau kunci yang hilang berarti halaman memakai teks bawaan dari portofolio.html.';

alter table public.portofolio enable row level security;

-- Baca: publik, karena halaman karya dibuka pengunjung tanpa akun.
drop policy if exists portofolio_read on public.portofolio;
create policy portofolio_read on public.portofolio
  for select to anon, authenticated using (true);

-- Tulis: hanya peran admin, sama seperti seluruh tabel konten lain.
drop policy if exists portofolio_admin_write on public.portofolio;
create policy portofolio_admin_write on public.portofolio
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

grant select on public.portofolio to anon, authenticated;
grant insert, update, delete on public.portofolio to authenticated;
grant all on public.portofolio to service_role;

insert into public.portofolio (id, data) values (1, '{}'::jsonb)
  on conflict (id) do nothing;
