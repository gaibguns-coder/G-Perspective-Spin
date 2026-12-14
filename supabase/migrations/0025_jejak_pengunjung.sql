-- 0025 — Catatan pengunjung: siapa yang membuka situs, memakai apa, dan melihat apa.
--
-- Bentuknya mengikuti cara proyek G-Harvest-Days membaca pengunjungnya: satu tabel fakta
-- per sesi, ditulis dan dibaca hanya lewat fungsi definer, dan seluruh angka panel datang
-- dari satu panggilan. Tiga keputusan sengaja berbeda dan karena itu dicatat di sini:
--
--   1. ALAMAT IP TIDAK PERNAH DISIMPAN. Harvest Days menyimpannya karena di sana ada
--      pembayaran dan batas perangkat per akun yang harus ditegakkan. Situs ini galeri
--      portofolio: "dari mana" diambil dari zona waktu dan bahasa yang dilaporkan peramban.
--      Kolom untuk IP tidak dibuat sama sekali supaya tidak ada jalan untuk mulai
--      mengumpulkannya diam-diam.
--   2. Satu baris per sesi, bukan per kejadian. Halaman ini satu layar kincin, jadi
--      tindakan pengunjung (buka karya, putar lagu, klik kontak) ditalliy sebagai angka
--      pada kolom `aksi`. Tabel tumbuh satu baris per kunjungan dan setiap detak hanya
--      memperbarui barisnya sendiri — idempoten tanpa antrean.
--   3. Nol policy. Tabel dikunci total (revoke dari anon dan authenticated): menulis hanya
--      lewat catat_kunjung(), membaca hanya lewat laporan_pengunjung() yang memeriksa
--      peran admin di dalam dirinya sendiri.
--
-- Sakelar perekaman dan masa simpan hidup di site_info supaya pengelola dapat mematikan
-- penangkap dari konsol. Penyapian baris tua dijalankan di jalur tulis dengan peluang
-- kecil: proyek ini tidak punya penjadwal, jadi umur baris didekati, bukan dijanjikan.
--
-- Semua bagian di bawah sudah dijalankan pada proyek aondbvxnuqljvtatkjqa dan diuji dengan
-- percobaan nyata: detak baru, detak penggabungan, Origin asing, sakelar mati, batas
-- 12 sesi per perangkat per hari, penolakan kunci aksi asing, dan keempat mode pembaca.

begin;

-- ─── 1. Sakelar perekaman ───────────────────────────────────────────────────
alter table public.site_info add column if not exists jejak boolean not null default true;
alter table public.site_info
  add column if not exists jejak_hari integer not null default 180
  constraint site_info_jejak_hari_bound check (jejak_hari between 7 and 730);

comment on column public.site_info.jejak is
  'Tuas perekaman kunjungan. false = catat_kunjung() menolak tanpa menulis satu baris pun.';
comment on column public.site_info.jejak_hari is
  'Masa simpan baris kunjungan dalam hari; disapu secara peluang pada jalur tulis.';

-- ─── 2. Fakta kunjungan: satu baris per sesi ────────────────────────────────
create table if not exists public.visitor_visits (
  id           bigint generated always as identity primary key,
  sesi_id      text        not null unique,
  sidik        text        not null,
  hari         date        not null default (timezone('Asia/Jakarta', now()))::date,
  mulai_at     timestamptz not null default now(),
  akhir_at     timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  -- datang dari mana
  situs        text        not null default 'galeri'
               constraint visitor_visits_situs_pilihan check (situs in ('galeri', 'karya')),
  masuk_dari   text,
  jalan        text,
  asal         text,
  kanal        text,

  -- melihat apa
  halaman      jsonb       not null default '[]'::jsonb,
  views        integer     not null default 0 constraint visitor_visits_views_cap check (views between 0 and 5000),
  detik        integer     not null default 0 constraint visitor_visits_detik_cap check (detik between 0 and 86400),
  gulir        smallint    not null default 0 constraint visitor_visits_gulir_bound check (gulir between 0 and 100),
  aksi         jsonb       not null default '{}'::jsonb,

  -- memakai apa
  platform     text,
  os           text,
  os_ver       text,
  peramban     text,
  peramban_ver text,
  merek        text,
  model        text,
  arsitektur   text,
  layar        text,
  viewport     text,
  dpr          numeric     constraint visitor_visits_dpr_bound check (dpr is null or dpr between 0.5 and 5),
  inti         integer     constraint visitor_visits_inti_bound check (inti is null or inti between 0 and 256),
  memori       numeric     constraint visitor_visits_memori_bound check (memori is null or memori between 0 and 256),
  jaringan     text,
  rtt          integer     constraint visitor_visits_rtt_bound check (rtt is null or rtt between 0 and 60000),
  downlink     numeric     constraint visitor_visits_downlink_bound check (downlink is null or downlink between 0 and 100000),
  sentuh       smallint    constraint visitor_visits_flag_sentuh check (sentuh is null or sentuh in (0, 1)),
  gelap        smallint    constraint visitor_visits_flag_gelap check (gelap is null or gelap in (0, 1)),
  bahasa       text,
  zona         text,
  offset_menit integer     constraint visitor_visits_offset_bound check (offset_menit is null or offset_menit between -720 and 900),
  akun         smallint    not null default 0 constraint visitor_visits_flag_akun check (akun in (0, 1)),

  constraint visitor_visits_sesi_shape check (sesi_id ~ '^[A-Za-z0-9_-]{8,40}$'),
  constraint visitor_visits_sidik_shape check (sidik ~ '^[A-Za-z0-9_-]{8,64}$'),
  constraint visitor_visits_halaman_daftar check (jsonb_typeof(halaman) = 'array'),
  constraint visitor_visits_aksi_objek check (jsonb_typeof(aksi) = 'object'),
  constraint visitor_visits_akhir_setelah_mulai check (akhir_at >= mulai_at)
);

comment on table public.visitor_visits is
  'Satu baris per sesi kunjungan: perangkat, jalan masuk, halaman yang dibuka, lama baca, dan talli aksi. Tanpa alamat IP.';
comment on column public.visitor_visits.sidik is
  'SHA-256 sidik peramban, bukan uuid acak: perangkat yang sama tetap dikenali setelah storage dibersihkan.';
comment on column public.visitor_visits.halaman is
  'Jejak halaman hasil penggabungan berurutan, maksimal 12 kemunculan pertama per sesi.';
comment on column public.visitor_visits.aksi is
  'Talli tindakan pengunjung, mis. {"buka_karya":4,"musik":1}. Kuncinya dari JEJAK_AKSI di src/lib/jejak.ts.';
comment on column public.visitor_visits.akun is
  '1 = peramban itu memegang sesi login saat berkunjung. Tidak ada identitas akun yang disimpan.';

create index if not exists visitor_visits_akhir_idx on public.visitor_visits (akhir_at desc);
create index if not exists visitor_visits_hari_idx on public.visitor_visits (hari desc);
create index if not exists visitor_visits_sidik_idx on public.visitor_visits (sidik, hari desc);
create index if not exists visitor_visits_situs_idx on public.visitor_visits (situs, hari desc);

-- Tidak ada policy: tabelnya tidak bisa dibaca atau ditulis langsung oleh peran apa pun.
-- Terbukti: select sebagai anon gagal 42501 meskipun RLS sudah aktif.
alter table public.visitor_visits enable row level security;
revoke all on table public.visitor_visits from anon;
revoke all on table public.visitor_visits from authenticated;
grant all on table public.visitor_visits to service_role;

-- ─── 3. Pembaca sakelar, penjaga cast, dan penerjemah zona ──────────────────
create or replace function public._jejak_izin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce((select jejak from public.site_info where id = 1), true);
$$;

create or replace function public._jejak_simpan()
returns integer
language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce((select jejak_hari from public.site_info where id = 1), 180);
$$;

-- Peramban mengirim apa pun yang ditulis skrip, jadi angka tidak boleh langsung di-cast:
-- 'abc' akan menggagalkan seluruh detak. Penjaga ini memulihkan null dan merentangkan nilai.
create or replace function public._jejak_int(_t text, _min integer default null, _max integer default null)
returns integer
language sql immutable
set search_path = ''
as $$
  select case
    when nullif(btrim(coalesce(_t, '')), '') ~ '^-?[0-9]{1,9}$' then
      case
        when _min is not null and _t::integer < _min then _min
        when _max is not null and _t::integer > _max then _max
        else _t::integer
      end
  end;
$$;

create or replace function public._jejak_num(_t text, _min numeric default null, _max numeric default null)
returns numeric
language sql immutable
set search_path = ''
as $$
  select case
    when nullif(btrim(coalesce(_t, '')), '') ~ '^-?[0-9]{1,9}(\.[0-9]{1,4})?$' then
      case
        when _min is not null and _t::numeric < _min then _min
        when _max is not null and _t::numeric > _max then _max
        else _t::numeric
      end
  end;
$$;

-- Negara dugaan dari nama zona waktu. Hanya pemetaan yang pasti; selain itu null supaya
-- panel boleh menulis "tidak terbaca" daripada mengarang bendera.
create or replace function public._jejak_negara(_zona text)
returns text
language sql immutable
set search_path = public, pg_temp
as $$
  select case _zona
    when 'Asia/Jakarta' then 'ID'      when 'Asia/Makassar' then 'ID'   when 'Asia/Pontianak' then 'ID'
    when 'Asia/Jayapura' then 'ID'     when 'Asia/Singapore' then 'SG'
    when 'Asia/Kuala_Lumpur' then 'MY' when 'Asia/Brunei' then 'BN'     when 'Asia/Manila' then 'PH'
    when 'Asia/Bangkok' then 'TH'      when 'Asia/Ho_Chi_Minh' then 'VN'
    when 'Asia/Phnom_Penh' then 'KH'   when 'Asia/Yangon' then 'MM'     when 'Asia/Seoul' then 'KR'
    when 'Asia/Pyongyang' then 'KP'    when 'Asia/Tokyo' then 'JP'
    when 'Asia/Taipei' then 'TW'       when 'Asia/Hong_Kong' then 'HK'  when 'Asia/Shanghai' then 'CN'
    when 'Asia/Urumqi' then 'CN'       when 'Asia/Kolkata' then 'IN'    when 'Asia/Calcutta' then 'IN'
    when 'Asia/Karachi' then 'PK'      when 'Asia/Dhaka' then 'BD'      when 'Asia/Kathmandu' then 'NP'
    when 'Asia/Colombo' then 'LK'      when 'Asia/Dubai' then 'AE'      when 'Asia/Riyadh' then 'SA'
    when 'Asia/Tehran' then 'IR'       when 'Asia/Istanbul' then 'TR'   when 'Europe/Istanbul' then 'TR'
    when 'Europe/Moscow' then 'RU'     when 'Europe/London' then 'GB'   when 'Europe/Dublin' then 'IE'
    when 'Europe/Amsterdam' then 'NL'  when 'Europe/Berlin' then 'DE'   when 'Europe/Paris' then 'FR'
    when 'Europe/Madrid' then 'ES'     when 'Europe/Rome' then 'IT'     when 'Europe/Lisbon' then 'PT'
    when 'Europe/Zurich' then 'CH'     when 'Europe/Vienna' then 'AT'   when 'Europe/Stockholm' then 'SE'
    when 'Europe/Oslo' then 'NO'       when 'Europe/Copenhagen' then 'DK' when 'Europe/Helsinki' then 'FI'
    when 'Europe/Warsaw' then 'PL'     when 'Europe/Prague' then 'CZ'   when 'Europe/Athens' then 'GR'
    when 'Europe/Kyiv' then 'UA'       when 'America/New_York' then 'US' when 'America/Chicago' then 'US'
    when 'America/Denver' then 'US'    when 'America/Phoenix' then 'US' when 'America/Los_Angeles' then 'US'
    when 'America/Toronto' then 'CA'   when 'America/Vancouver' then 'CA' when 'America/Mexico_City' then 'MX'
    when 'America/Bogota' then 'CO'    when 'America/Lima' then 'PE'    when 'America/Santiago' then 'CL'
    when 'America/Sao_Paulo' then 'BR' when 'America/Buenos_Aires' then 'AR' when 'America/Guatemala' then 'GT'
    when 'America/Panama' then 'PA'    when 'Australia/Sydney' then 'AU' when 'Australia/Melbourne' then 'AU'
    when 'Australia/Brisbane' then 'AU' when 'Australia/Perth' then 'AU' when 'Australia/Adelaide' then 'AU'
    when 'Pacific/Auckland' then 'NZ'  when 'Africa/Cairo' then 'EG'    when 'Africa/Lagos' then 'NG'
    when 'Africa/Johannesburg' then 'ZA' when 'Africa/Nairobi' then 'KE' when 'Africa/Algiers' then 'DZ'
    when 'Africa/Casablanca' then 'MA'
    else null
  end;
$$;

revoke all on function public._jejak_izin() from public, anon, authenticated;
revoke all on function public._jejak_simpan() from public, anon, authenticated;
revoke all on function public._jejak_int(text, integer, integer) from public, anon, authenticated;
revoke all on function public._jejak_num(text, numeric, numeric) from public, anon, authenticated;
revoke all on function public._jejak_negara(text) from public, anon, authenticated;

-- ─── 4. Penulis: satu-satunya jalan masuk bagi peramban pengunjung ──────────
--
-- Dipanggil dengan kunci anonim, jadi semua pagar hidup di dalam fungsi ini: bentuk id,
-- asal permintaan, sakelar perekaman, batas sesi baru per perangkat per hari, dan panjang
-- setiap teks. Nilai yang tidak sah dibuang, bukan disimpan apa adanya.
--
-- Awas `found`: setiap SELECT berikutnya menimpanya, jadi keberadaan baris lama ditangkap
-- ke v_ada sebelum agregat penggabung dijalankan. Tanpa itu detak pertama malah masuk
-- sebagai UPDATE yang tidak mengenai satu baris pun — `ok: true` tanpa tulisan.
create or replace function public.catat_kunjung(
  _sesi text,
  _sidik text,
  _situs text,
  _jejal jsonb,
  _views integer,
  _detik integer,
  _mulai timestamptz,
  _perangkat jsonb,
  _asal jsonb,
  _aksi jsonb
)
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  v_now   timestamptz := now();
  v_hdr   jsonb;
  v_asal  text;
  v_lama  public.visitor_visits%rowtype;
  v_ada   boolean;
  v_jejal jsonb := '[]'::jsonb;
  v_aksi  jsonb := '{}'::jsonb;
  v_baru  integer;
  v_dev   jsonb := case when jsonb_typeof(_perangkat) = 'object' then _perangkat else '{}'::jsonb end;
  v_ref   jsonb := case when jsonb_typeof(_asal) = 'object' then _asal else '{}'::jsonb end;
begin
  if coalesce(_sesi, '') !~ '^[A-Za-z0-9_-]{8,40}$'
     or coalesce(_sidik, '') !~ '^[A-Za-z0-9_-]{8,64}$' then
    return jsonb_build_object('ok', false, 'alasan', 'bentuk');
  end if;

  -- Peramban selalu mengirim Origin pada POST lintas asal, jadi alamat asing ketahuan.
  -- Panggilan tanpa header (SQL Editor, uji manual) tidak punya apa pun untuk dibandingkan.
  begin
    v_hdr := current_setting('request.headers', true)::jsonb;
  exception when others then
    v_hdr := null;
  end;
  v_asal := lower(btrim(coalesce(v_hdr ->> 'origin', '')));
  if nullif(v_asal, '') is not null and v_asal not in (
    'https://g-perspective-spin-c6vh82w25x7.qoder.website',
    'http://localhost:5173', 'http://localhost:5175', 'http://localhost:4173', 'http://localhost:4179',
    'http://127.0.0.1:5173', 'http://127.0.0.1:5175', 'http://127.0.0.1:4173', 'http://127.0.0.1:4179'
  ) then
    return jsonb_build_object('ok', false, 'alasan', 'asal');
  end if;

  if not public._jejak_izin() then
    return jsonb_build_object('ok', false, 'alasan', 'mati');
  end if;

  select * into v_lama from public.visitor_visits where sesi_id = _sesi for update;
  v_ada := found;

  -- Batas sesi baru per perangkat per hari: baris yang sudah ada selalu boleh
  -- memperbarui dirinya, jadi peniru tidak dapat menumbuhkan tabel.
  if not v_ada then
    select count(*) into v_baru from public.visitor_visits
     where sidik = _sidik and hari = (timezone('Asia/Jakarta', v_now))::date;
    if v_baru >= 12 then
      return jsonb_build_object('ok', false, 'alasan', 'sesi');
    end if;
  end if;

  -- Jejak halaman: kemunculan pertama yang menentukan urutan, dipotong 12 butiran. Hanya
  -- alamat relatif dan jangkar yang lolos; '..' ditolak supaya jejak karangan tidak bisa
  -- menyerupai alamat keluar dari akar situs.
  select coalesce(jsonb_agg(t.val order by t.rn), '[]'::jsonb) into v_jejal
    from (
      select r.val, row_number() over (order by r.ord) as rn
        from (
          select u.val, min(u.ord) as ord
            from (
              select left(b.e #>> '{}', 180) as val, b.o as ord
                from jsonb_array_elements(coalesce(v_lama.halaman, '[]'::jsonb)) with ordinality as b(e, o)
               where jsonb_typeof(b.e) = 'string'
              union all
              select left(b.e #>> '{}', 180) as val, b.o + 100000 as ord
                from jsonb_array_elements(case when jsonb_typeof(_jejal) = 'array' then _jejal else '[]'::jsonb end)
                     with ordinality as b(e, o)
               where jsonb_typeof(b.e) = 'string'
            ) u
           where u.val ~ '^[/#][A-Za-z0-9 ._?=&%/#+-]{0,179}$' and u.val not like '%..%'
           group by u.val
        ) r
    ) t
   where t.rn <= 12;

  -- Talli aksi: bilangan bulat non-negatif per kunci sah, maksimal 40 kunci. Nilai lama
  -- tetap ada (detak hanya membawa tally kumulatif), dan yang terbesar yang menang.
  select coalesce(jsonb_object_agg(g.k, least(greatest(0, floor(g.n)::int), 100000)), '{}'::jsonb) into v_aksi
    from (
      select u.k, max(u.n) as n
        from (
          select e.key as k, case when e.value ~ '^[0-9]{1,7}$' then e.value::numeric end as n
            from jsonb_each_text(coalesce(v_lama.aksi, '{}'::jsonb)) as e(key, value)
          union all
          select e.key, case when e.value ~ '^[0-9]{1,7}$' then e.value::numeric end
            from jsonb_each_text(case when jsonb_typeof(_aksi) = 'object' then _aksi else '{}'::jsonb end) as e(key, value)
        ) u
       where u.k ~ '^[a-z][a-z0-9_]{1,28}$' and u.n is not null
       group by u.k
       order by max(u.n) desc, u.k
       limit 40
    ) g;

  if v_ada then
    update public.visitor_visits set
      -- waktu: mulai paling awal, akhir paling terakhir
      mulai_at   = least(v_lama.mulai_at, coalesce(_mulai, v_lama.mulai_at, v_now)),
      akhir_at   = greatest(v_lama.akhir_at, v_now),
      hari       = (timezone('Asia/Jakarta', greatest(v_lama.akhir_at, v_now)))::date,
      -- bacaan: detak mengirim nilai kumulatif per tab, jadi yang terbesar yang menang
      views      = greatest(v_lama.views, least(greatest(coalesce(_views, 0), 0), 5000)),
      detik      = greatest(v_lama.detik, least(greatest(coalesce(_detik, 0), 0), 86400)),
      gulir      = greatest(v_lama.gulir, coalesce(public._jejak_int(v_dev ->> 'gulir', 0, 100), 0))::smallint,
      halaman    = v_jejal,
      aksi       = v_aksi,
      -- asal: yang pertama kali tertulis yang menang
      masuk_dari = coalesce(v_lama.masuk_dari, nullif(v_jejal ->> 0, '')),
      jalan      = coalesce(v_lama.jalan, left(nullif(btrim(coalesce(v_ref ->> 'jalan', '')), ''), 60)),
      asal       = coalesce(v_lama.asal, left(nullif(btrim(coalesce(v_ref ->> 'asal', '')), ''), 180)),
      kanal      = coalesce(v_lama.kanal, left(nullif(btrim(coalesce(v_ref ->> 'kanal', '')), ''), 120)),
      -- sifat perangkat ditulis sekali; ukuran yang berubah-ubah ikut detak terakhir
      platform     = coalesce(v_lama.platform, left(nullif(v_dev ->> 'platform', ''), 24)),
      os           = coalesce(v_lama.os, left(nullif(v_dev ->> 'os', ''), 40)),
      os_ver       = coalesce(v_lama.os_ver, left(nullif(v_dev ->> 'os_ver', ''), 24)),
      peramban     = coalesce(v_lama.peramban, left(nullif(v_dev ->> 'peramban', ''), 40)),
      peramban_ver = coalesce(v_lama.peramban_ver, left(nullif(v_dev ->> 'peramban_ver', ''), 24)),
      merek        = coalesce(v_lama.merek, left(nullif(v_dev ->> 'merek', ''), 40)),
      model        = coalesce(v_lama.model, left(nullif(v_dev ->> 'model', ''), 60)),
      arsitektur   = coalesce(v_lama.arsitektur, left(nullif(v_dev ->> 'arsitektur', ''), 24)),
      layar        = coalesce(v_lama.layar, left(nullif(v_dev ->> 'layar', ''), 24)),
      bahasa       = coalesce(v_lama.bahasa, left(nullif(v_dev ->> 'bahasa', ''), 24)),
      zona         = coalesce(v_lama.zona, left(nullif(v_dev ->> 'zona', ''), 64)),
      offset_menit = coalesce(v_lama.offset_menit, public._jejak_int(v_dev ->> 'off', -1440, 900)),
      inti         = coalesce(v_lama.inti, public._jejak_int(v_dev ->> 'inti', 0, 256)),
      memori       = coalesce(v_lama.memori, public._jejak_num(v_dev ->> 'memori', 0, 256)),
      sentuh       = coalesce(v_lama.sentuh, public._jejak_int(v_dev ->> 'sentuh', 0, 1)::smallint),
      gelap        = coalesce(v_lama.gelap, public._jejak_int(v_dev ->> 'gelap', 0, 1)::smallint),
      viewport     = coalesce(nullif(left(v_dev ->> 'viewport', 24), ''), v_lama.viewport),
      dpr          = coalesce(public._jejak_num(v_dev ->> 'dpr', 0.5, 5), v_lama.dpr),
      jaringan     = coalesce(nullif(left(v_dev ->> 'jaringan', 12), ''), v_lama.jaringan),
      rtt          = coalesce(public._jejak_int(v_dev ->> 'rtt', 0, 60000), v_lama.rtt),
      downlink     = coalesce(public._jejak_num(v_dev ->> 'downlink', 0, 100000), v_lama.downlink),
      akun         = greatest(v_lama.akun, coalesce(public._jejak_int(v_dev ->> 'akun', 0, 1), 0))::smallint,
      updated_at   = v_now
    where sesi_id = _sesi;
  else
    insert into public.visitor_visits (
      sesi_id, sidik, hari, mulai_at, akhir_at, updated_at,
      situs, masuk_dari, jalan, asal, kanal,
      halaman, views, detik, gulir, aksi,
      platform, os, os_ver, peramban, peramban_ver, merek, model, arsitektur,
      layar, viewport, dpr, inti, memori, jaringan, rtt, downlink,
      sentuh, gelap, bahasa, zona, offset_menit, akun
    ) values (
      _sesi, _sidik, (timezone('Asia/Jakarta', v_now))::date,
      least(v_now, coalesce(_mulai, v_now)), v_now, v_now,
      case when _situs = 'karya' then 'karya' else 'galeri' end,
      nullif(v_jejal ->> 0, ''),
      left(nullif(btrim(coalesce(v_ref ->> 'jalan', '')), ''), 60),
      left(nullif(btrim(coalesce(v_ref ->> 'asal', '')), ''), 180),
      left(nullif(btrim(coalesce(v_ref ->> 'kanal', '')), ''), 120),
      v_jejal,
      least(greatest(coalesce(_views, 0), 0), 5000),
      least(greatest(coalesce(_detik, 0), 0), 86400),
      coalesce(public._jejak_int(v_dev ->> 'gulir', 0, 100), 0)::smallint,
      v_aksi,
      left(nullif(v_dev ->> 'platform', ''), 24),
      left(nullif(v_dev ->> 'os', ''), 40),
      left(nullif(v_dev ->> 'os_ver', ''), 24),
      left(nullif(v_dev ->> 'peramban', ''), 40),
      left(nullif(v_dev ->> 'peramban_ver', ''), 24),
      left(nullif(v_dev ->> 'merek', ''), 40),
      left(nullif(v_dev ->> 'model', ''), 60),
      left(nullif(v_dev ->> 'arsitektur', ''), 24),
      left(nullif(v_dev ->> 'layar', ''), 24),
      left(nullif(v_dev ->> 'viewport', ''), 24),
      public._jejak_num(v_dev ->> 'dpr', 0.5, 5),
      public._jejak_int(v_dev ->> 'inti', 0, 256),
      public._jejak_num(v_dev ->> 'memori', 0, 256),
      left(nullif(v_dev ->> 'jaringan', ''), 12),
      public._jejak_int(v_dev ->> 'rtt', 0, 60000),
      public._jejak_num(v_dev ->> 'downlink', 0, 100000),
      public._jejak_int(v_dev ->> 'sentuh', 0, 1)::smallint,
      public._jejak_int(v_dev ->> 'gelap', 0, 1)::smallint,
      left(nullif(v_dev ->> 'bahasa', ''), 24),
      left(nullif(v_dev ->> 'zona', ''), 64),
      public._jejak_int(v_dev ->> 'off', -1440, 900),
      coalesce(public._jejak_int(v_dev ->> 'akun', 0, 1), 0)::smallint
    );
  end if;

  -- Retensi dijalankan di jalur tulis dengan peluang kecil. Situs sepi bisa menyimpan
  -- baris tua sedikit lebih lama dari angkanya — itu konsekuensi tanpa penjadwal.
  if random() < 0.02 then
    delete from public.visitor_visits
     where akhir_at < v_now - make_interval(days => public._jejak_simpan());
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

comment on function public.catat_kunjung(text, text, text, jsonb, integer, integer, timestamptz, jsonb, jsonb, jsonb) is
  'Penulis tunggal kunjungan: menggabungkan detak per sesi dan menolak asal asing, sakelar mati, atau perangkat yang menuangkan sesi.';

revoke all on function public.catat_kunjung(text, text, text, jsonb, integer, integer, timestamptz, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.catat_kunjung(text, text, text, jsonb, integer, integer, timestamptz, jsonb, jsonb, jsonb)
  to anon, authenticated;

-- ─── 5. Pembaca: satu panggilan untuk seluruh panel ────────────────────────
--
-- Semua angka dihitung di database supaya konsol tidak pernah mengunduh seluruh baris.
-- Deret waktu diisi nol pada periode yang kosong (bukan kehilangan titik), dan tiap
-- dimensi dipotong SETELAH pembaginya dihitung — persentase tidak pernah diambil dari
-- daftar yang sudah dipotong. Peran admin diperiksa di dalam fungsi, jadi kunci anonim
-- tidak pernah bisa membaca apa pun: tanpa JWT jawabannya selalu {"alasan":"peran"}.
create or replace function public.laporan_pengunjung(
  _mode text default 'hari',
  _rentang integer default 14,
  _baris integer default 15
)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_mode    text := case when coalesce(_mode, 'hari') in ('jam', 'hari', 'minggu', 'bulan') then _mode else 'hari' end;
  v_potong  text := case v_mode when 'jam' then 'hour' when 'minggu' then 'week' when 'bulan' then 'month' else 'day' end;
  v_langkah interval := case v_mode
    when 'jam' then interval '1 hour' when 'minggu' then interval '1 week'
    when 'bulan' then interval '1 month' else interval '1 day' end;
  v_perioda integer := case v_mode
    when 'jam' then least(greatest(coalesce(_rentang, 24), 6), 72)
    when 'minggu' then least(greatest(coalesce(_rentang, 13), 2), 52)
    when 'bulan' then least(greatest(coalesce(_rentang, 12), 2), 36)
    else least(greatest(coalesce(_rentang, 14), 2), 60) end;
  v_wib_akhir timestamp;
  v_wib_awal  timestamp;
  v_awal      timestamptz;
  v_m         integer := least(greatest(coalesce(_baris, 15), 5), 40);
  v_label     text := case v_mode when 'bulan' then 'Mon YYYY' when 'jam' then 'HH24' else 'DD/MM' end;
  v_seri      jsonb;
  v_jam       jsonb;
  v_dim       jsonb;
  v_kun       jsonb;
  v_baru      integer;
  v_total     bigint;
  v_orang     bigint;
  v_detak     timestamptz;
begin
  if not public.has_role(auth.uid(), 'admin') then
    return jsonb_build_object('ok', false, 'alasan', 'peran');
  end if;

  v_wib_akhir := date_trunc(v_potong, timezone('Asia/Jakarta', now()));
  v_wib_awal := v_wib_akhir - (v_perioda - 1) * v_langkah;
  v_awal := v_wib_awal at time zone 'Asia/Jakarta';

  -- ── deret waktu, nol pada periode yang kosong ──
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'label', to_char(g.t, v_label),
               'awal', g.t,
               'sesi', coalesce(s.sesi, 0),
               'orang', coalesce(s.orang, 0),
               'views', coalesce(s.views, 0),
               'detik', coalesce(s.detik, 0)
             ) order by g.t
           ),
           '[]'::jsonb
         )
    into v_seri
    from (select generate_series(v_wib_awal, v_wib_akhir, v_langkah) as t) g
    left join lateral (
      select count(*)::int as sesi,
             count(distinct x.sidik)::int as orang,
             coalesce(sum(x.views), 0)::int as views,
             coalesce(sum(x.detik), 0)::int as detik
        from public.visitor_visits x
       where date_trunc(v_potong, timezone('Asia/Jakarta', x.akhir_at)) = g.t
    ) s on true;

  -- ── peta jam (0–23 WIB) ──
  select coalesce(jsonb_agg(jsonb_build_object('jam', h.j, 'sesi', coalesce(c.n, 0)) order by h.j), '[]'::jsonb)
    into v_jam
    from (select generate_series(0, 23) as j) h
    left join lateral (
      select count(*)::int as n
        from public.visitor_visits x
       where x.akhir_at >= v_awal
         and (extract(hour from timezone('Asia/Jakarta', x.akhir_at)))::int = h.j
    ) c on true;

  -- ── enam belas dimensi, dipotong setelah pembaginya dihitung ──
  -- 'bobot' = 1 untuk setiap baris, kecuali 'aksi' yang membawa berapa kali tindakan itu
  -- dilakukan; karena itu jumlah kunjungan dan jumlah kejadian dapat dibedakan.
  with d as materialized (
          select 'situs'::text as jenis, x.situs as kunci, x.sidik, x.sesi_id, x.views, 1 as bobot
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'halaman', h.e, x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x, lateral jsonb_array_elements_text(x.halaman) as h(e)
           where x.akhir_at >= v_awal
    union all select 'masuk', coalesce(x.masuk_dari, '(tanpa halaman)'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'jalan', coalesce(x.jalan, 'tanpa keterangan'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'asal', coalesce(x.asal, '(tanpa rujukan)'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'kanal', coalesce(x.kanal, '(tanpa kampanye)'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'negara', coalesce(public._jejak_negara(x.zona), 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'zona', coalesce(x.zona, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'bahasa', coalesce(x.bahasa, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'platform', coalesce(x.platform, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'os', coalesce(x.os, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'peramban', coalesce(x.peramban, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'perangkat', coalesce(nullif(btrim(coalesce(x.merek, '') || ' ' || coalesce(x.model, '')), ''), 'tidak terbaca'),
            x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'layar', coalesce(x.layar, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'jaringan', coalesce(x.jaringan, 'tidak terbaca'), x.sidik, x.sesi_id, x.views, 1
            from public.visitor_visits x where x.akhir_at >= v_awal
    union all select 'aksi', a.k, x.sidik, x.sesi_id, x.views, a.n
            from public.visitor_visits x,
                 lateral (select e.key as k, (e.value)::int as n
                            from jsonb_each_text(x.aksi) as e(key, value)
                           where e.value ~ '^[0-9]{1,7}$') a
           where x.akhir_at >= v_awal
  ),
  g as (
    select d.jenis, d.kunci,
           count(*)::int as sesi,
           count(distinct d.sidik)::int as orang,
           coalesce(sum(d.views), 0)::int as views,
           coalesce(sum(d.bobot), 0)::int as jumlah
      from d group by d.jenis, d.kunci
  ),
  r as (
    select g.jenis, g.kunci, g.sesi, g.orang, g.views, g.jumlah,
           row_number() over (partition by g.jenis order by g.orang desc, g.sesi desc, g.kunci) as rn,
           sum(g.sesi) over (partition by g.jenis)::int as seluruh
      from g
  )
  select coalesce(jsonb_object_agg(j.jenis, j.arr), '{}'::jsonb) into v_dim
    from (
      select r.jenis,
             coalesce(
               jsonb_agg(
                 jsonb_build_object(
                   'kunci', r.kunci, 'sesi', r.sesi, 'orang', r.orang, 'views', r.views,
                   'jumlah', r.jumlah,
                   'bagian', round(100.0 * r.sesi / nullif(r.seluruh, 0), 1)
                 ) order by r.rn
               ),
               '[]'::jsonb
             ) as arr
        from r where r.rn <= v_m group by r.jenis
    ) j;

  -- ── daftar kunjungan: bahan kartu rinci per pengunjung ──
  -- 'sidik' utuh ikut dikirim karena tombol hapus butuh kunci persis; kartu hanya
  -- menampilkan 12 karakter pertamanya.
  select coalesce(jsonb_agg(t.o order by t.urut desc), '[]'::jsonb) into v_kun
    from (
      select jsonb_build_object(
               'sesi', k.sesi_id,
               'sidik', k.sidik,
               'ke', k.ke,
               'perdana', k.perdana,
               'mulai', to_char(timezone('Asia/Jakarta', k.mulai_at), 'YYYY-MM-DD HH24:MI'),
               'akhir', to_char(timezone('Asia/Jakarta', k.akhir_at), 'YYYY-MM-DD HH24:MI'),
               'situs', k.situs,
               'views', k.views,
               'detik', k.detik,
               'gulir', k.gulir,
               'halaman', k.halaman,
               'aksi', k.aksi,
               'jalan', coalesce(k.jalan, 'tanpa keterangan'),
               'asal', coalesce(k.asal, '(tanpa rujukan)'),
               'kanal', coalesce(k.kanal, '(tanpa kampanye)'),
               'negara', coalesce(public._jejak_negara(k.zona), 'tidak terbaca'),
               'zona', coalesce(k.zona, 'tidak terbaca'),
               'off', k.offset_menit,
               'bahasa', coalesce(k.bahasa, 'tidak terbaca'),
               'platform', coalesce(k.platform, 'tidak terbaca'),
               'os', coalesce(nullif(btrim(coalesce(k.os, '') || ' ' || coalesce(k.os_ver, '')), ''), 'tidak terbaca'),
               'peramban', coalesce(nullif(btrim(coalesce(k.peramban, '') || ' ' || coalesce(k.peramban_ver, '')), ''), 'tidak terbaca'),
               'merek', coalesce(k.merek, 'tidak terbaca'),
               'model', coalesce(k.model, 'tidak terbaca'),
               'arsitektur', coalesce(k.arsitektur, 'tidak terbaca'),
               'layar', coalesce(k.layar, 'tidak terbaca'),
               'viewport', coalesce(k.viewport, 'tidak terbaca'),
               'dpr', k.dpr,
               'inti', k.inti,
               'memori', k.memori,
               'jaringan', coalesce(k.jaringan, 'tidak terbaca'),
               'rtt', k.rtt,
               'downlink', k.downlink,
               'sentuh', k.sentuh,
               'gelap', k.gelap,
               'akun', k.akun
             ) as o,
             k.akhir_at as urut
        from (
          select x.*,
                 row_number() over (partition by x.sidik order by x.mulai_at) as ke,
                 not exists (
                   select 1 from public.visitor_visits o
                    where o.sidik = x.sidik and o.mulai_at < x.mulai_at
                 ) as perdana
            from public.visitor_visits x
           where x.akhir_at >= v_awal
        ) k
       order by k.akhir_at desc
       limit v_m
    ) t;

  -- ── angka ringkas ──
  select count(*)::int into v_baru
    from (select sidik, min(mulai_at) as pertama from public.visitor_visits group by sidik) z
   where z.pertama >= v_awal;

  select count(*), coalesce(count(distinct sidik), 0) into v_total, v_orang from public.visitor_visits;
  select max(updated_at) into v_detak from public.visitor_visits;

  return jsonb_build_object(
    'ok', true,
    'penanda', 'spin-jejak-1',
    'mode', v_mode,
    'periode', v_perioda,
    'zona', 'Asia/Jakarta',
    'awal', to_char(v_wib_awal, 'YYYY-MM-DD HH24:MI'),
    'akhir', to_char(v_wib_akhir, 'YYYY-MM-DD HH24:MI'),
    'mati', not public._jejak_izin(),
    'simpan', public._jejak_simpan(),
    'seri', v_seri,
    'jam', v_jam,
    'dimensi', v_dim,
    'kunjungan', v_kun,
    'ringkas', (
      select jsonb_build_object(
               'pengunjung', coalesce(count(distinct sidik), 0),
               'kunjungan', count(*),
               'views', coalesce(sum(views), 0),
               'detik', coalesce(sum(detik), 0),
               'akun', count(*) filter (where akun = 1),
               'hariAktif', count(distinct hari),
               'periode', v_perioda
             )
        from public.visitor_visits
       where akhir_at >= v_awal
    ),
    'mutu', (
      select jsonb_build_object(
               'seluruh', count(*),
               'os', count(*) filter (where os is not null),
               'peramban', count(*) filter (where peramban is not null),
               'zona', count(*) filter (where zona is not null),
               'bahasa', count(*) filter (where bahasa is not null),
               'layar', count(*) filter (where layar is not null),
               'jaringan', count(*) filter (where jaringan is not null),
               'rujukan', count(*) filter (where asal is not null),
               'aksi', count(*) filter (where aksi <> '{}'::jsonb),
               'banyakHalaman', count(*) filter (where jsonb_array_length(halaman) > 1)
             )
        from public.visitor_visits
       where akhir_at >= v_awal
    ),
    'puncakJam', (
      select lpad(h::text, 2, '0') || ':00'
        from (select (extract(hour from timezone('Asia/Jakarta', x.akhir_at)))::int as h
                from public.visitor_visits x
               where x.akhir_at >= v_awal
               group by h order by count(*) desc, h limit 1) z
    ),
    'baris', v_total,
    'sidik', v_orang,
    'perangkatBaru', v_baru,
    'detak', v_detak
  );
end;
$$;

comment on function public.laporan_pengunjung(text, integer, integer) is
  'Seluruh angka panel Pengunjung dalam satu panggilan: deret waktu, peta jam, 16 dimensi, daftar kunjungan, mutu data, dan sakelar.';

revoke all on function public.laporan_pengunjung(text, integer, integer) from public, anon, authenticated;
grant execute on function public.laporan_pengunjung(text, integer, integer) to authenticated;

-- ─── 6. Penghapusan per perangkat (hak untuk melupakannya) ─────────────────
create or replace function public.buang_pengunjung(_sidik text)
returns jsonb
language plpgsql volatile security definer
set search_path = public, pg_temp
as $$
declare
  v_n integer;
begin
  if not public.has_role(auth.uid(), 'admin') then
    return jsonb_build_object('ok', false, 'alasan', 'peran');
  end if;
  if coalesce(_sidik, '') !~ '^[A-Za-z0-9_-]{8,64}$' then
    return jsonb_build_object('ok', false, 'alasan', 'bentuk');
  end if;
  delete from public.visitor_visits where sidik = _sidik;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'hapus', v_n);
end;
$$;

comment on function public.buang_pengunjung(text) is
  'Menghapus seluruh baris kunjungan satu perangkat. Hanya peran admin, dan tanpa riwayat.';

revoke all on function public.buang_pengunjung(text) from public, anon, authenticated;
grant execute on function public.buang_pengunjung(text) to authenticated;

commit;
