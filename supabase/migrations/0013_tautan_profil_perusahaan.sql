-- 0013 — Kartu profil perusahaan mendapat tautan aslinya.
--
-- `saung-wangun-c6vh82w25x7.qoder.website` sudah tayang dan publik: pemeriksaan
-- `curl -o /dev/null -w '%{http_code}'` mengembalikan 200 tanpa sesi, jadi judul
-- kartunya boleh menaut. Gambar kartu di posisi 6 ikut diganti dengan bidikan
-- situs yang tayang, bukan lagi salinan dari folder dist lokal.

update public.gallery_items set
  link_url = 'https://saung-wangun-c6vh82w25x7.qoder.website/'
where position = 6;
