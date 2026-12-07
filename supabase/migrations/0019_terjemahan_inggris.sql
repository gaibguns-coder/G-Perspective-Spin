-- Kolom terjemahan Inggris (tambahan aman: kolom baru, tidak mengubah data lama).
-- Kosong berarti "belum diterjemahkan" — tampilan memakai teks Indonesia.
alter table site_texts     add column if not exists body_en        text not null default '';
alter table site_menus     add column if not exists label_en       text not null default '';
alter table gallery_items  add column if not exists title_en       text not null default '';
alter table gallery_items  add column if not exists description_en text not null default '';
