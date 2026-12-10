-- 0022 — Titik kedip di garis kaki bisa dimatikan dari konsol.
--
-- Kaki galeri memasang titik bernapas di depan nama merek. Fungsinya hanya hiasan:
-- di bilah atas titik yang sama sudah menjadi tuas (0021), dan pengunjung yang
-- meminta halaman bersih tidak punya cara melepas yang di kaki. Bawaannya mati
-- supaya merek tampil tanpa titik, sesuai permintaan pemilik situs.

alter table public.site_motion add column if not exists footer_dot boolean not null default false;

comment on column public.site_motion.footer_dot is
  'Bila true, titik kedip tampil di depan nama merek pada garis kaki galeri.';
