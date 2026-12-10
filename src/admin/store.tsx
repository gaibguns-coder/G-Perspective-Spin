import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { checkAdminAccess, signIn as masukSupabase, signOut } from '@/lib/gallery';
import { NOT_CONFIGURED_MESSAGE, supabase } from '@/lib/supabase';
import {
  kontenBawaan,
  kunciHal,
  kunciIsi,
  kunciJudul,
  kunciTaut,
  loadContent,
  saveContent,
  slugTautUnik,
  slugUnik,
  type BlockKey,
  type MenuKey,
  type MenuSetting,
  type SiteContent,
  type TextSetting,
} from '@/lib/settings';
import { tautanAman } from '@/lib/tautan';

/**
 * Satu draf untuk seluruh panel konten: setiap panel mengubah bagian yang sama,
 * jadi satu tombol Simpan menulis ke semua tabel sekaligus dan mengumpulkan
 * kegagalannya alih-alih berhenti di baris pertama.
 */
export interface AdminDraft {
  draft: SiteContent;
  /** Isi database pada Simpan terakhir; dasar pratinjau perbedaan sebelum menulis. */
  awalan: SiteContent;
  muat: boolean;
  simpanSedang: boolean;
  galat: string;
  sukses: string;
  kotor: boolean;
  teksBaru: (key: string, ubah: Partial<TextSetting>) => void;
  menuBaru: (key: string, ubah: Partial<MenuSetting>) => void;
  gerakBaru: (ubah: Partial<SiteContent['motion']>) => void;
  blokBaru: (key: BlockKey, ubah: Partial<SiteContent['blocks'][BlockKey]>) => void;
  tampilanBaru: (ubah: Partial<SiteContent['appearance']>) => void;
  infoBaru: (ubah: Partial<SiteContent['info']>) => void;
  urutkan: (key: 'menus' | 'blocks', index: number, arah: -1 | 1) => void;
  /** Membuat satu halaman kustom (baris menu + dua baris teks); mengembalikan slug-nya. */
  tambahHalaman: (nama: string) => string;
  hapusHalaman: (slug: string) => void;
  /** Membuat satu baris `taut:`; alamatnya hanya dibaca di daftar konsol. Mengembalikan kunci barisnya. */
  tambahTautan: (nama: string, link: string) => string;
  hapusTautan: (key: string) => void;
  setSemua: (next: SiteContent) => void;
  simpan: () => Promise<void>;
  keBawaan: () => void;
}

const Konteks = createContext<AdminDraft | null>(null);

export function useAdmin() {
  const ctx = useContext(Konteks);
  if (!ctx) throw new Error('useAdmin dipakai di luar Konteks Admin');
  return ctx;
}

export type Gerbang = 'memeriksa' | 'belum-masuk' | 'bukan-admin' | 'siap' | 'tanpa-backend';

export interface Sesi {
  gerbang: Gerbang;
  email: string;
  keluar: () => Promise<void>;
  masuk: (email: string, password: string) => Promise<string>;
}

const SesiKonteks = createContext<Sesi | null>(null);

export function useSesi() {
  const ctx = useContext(SesiKonteks);
  if (!ctx) throw new Error('useSesi dipakai di luar Konteks Admin');
  return ctx;
}

function tukar<T>(daftar: T[], dari: number, ke: number): T[] {
  if (ke < 0 || ke >= daftar.length) return daftar;
  const next = [...daftar];
  const [baris] = next.splice(dari, 1);
  next.splice(ke, 0, baris);
  return next;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [gerbang, setGerbang] = useState<Gerbang>('memeriksa');
  const [email, setEmail] = useState('');
  const [draft, setDraft] = useState<SiteContent>(() => kontenBawaan());
  const [awal, setAwal] = useState(() => JSON.stringify(kontenBawaan()));
  const [muat, setMuat] = useState(true);
  const [simpanSedang, setSimpanSedang] = useState(false);
  const [galat, setGalat] = useState('');
  const [sukses, setSukses] = useState('');

  useEffect(() => {
    let aktif = true;
    async function periksa() {
      if (NOT_CONFIGURED_MESSAGE) {
        if (aktif) setGerbang('tanpa-backend');
        return;
      }
      try {
        // Tanpa sesi, pengunjung biasa harus disuguhi formulir — bukan pesan "bukan admin".
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user) {
          if (aktif) setGerbang('belum-masuk');
          return;
        }
        if (aktif) setEmail(session.user.email ?? '');
        if (aktif) setGerbang((await checkAdminAccess()) ? 'siap' : 'bukan-admin');
      } catch {
        if (aktif) setGerbang('belum-masuk');
      }
    }
    void periksa();
    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    if (gerbang !== 'siap') return;
    let aktif = true;
    void loadContent()
      .then(next => {
        if (!aktif) return;
        setDraft(next);
        setAwal(JSON.stringify(next));
      })
      .catch(() => {
        if (aktif) setGalat('Konten gagal dimuat. Nilai di bawah masih bawaan aplikasi.');
      })
      .finally(() => {
        if (aktif) setMuat(false);
      });
    return () => {
      aktif = false;
    };
  }, [gerbang]);

  const sunting = useCallback((ubah: (sebelum: SiteContent) => SiteContent) => {
    setDraft(prev => ubah(prev));
    setGalat('');
    setSukses('');
  }, []);

  /* Baseline disimpan sebagai string (dipakai `kotor`), objeknya diturunkan di sini
     supaya dialog pratinjau bisa membandingkan kolom satu per satu. */
  const awalan = useMemo<SiteContent>(() => {
    try {
      return JSON.parse(awal) as SiteContent;
    } catch {
      return kontenBawaan();
    }
  }, [awal]);

  const nilai = useMemo<AdminDraft>(
    () => ({
      draft,
      awalan,
      muat,
      simpanSedang,
      galat,
      sukses,
      kotor: JSON.stringify(draft) !== awal,
      teksBaru: (key, ubah) => sunting(p => ({ ...p, texts: { ...p.texts, [key]: { ...p.texts[key], ...ubah } } })),
      menuBaru: (key, ubah) => sunting(p => ({ ...p, menus: { ...p.menus, [key]: { ...p.menus[key], ...ubah } } })),
      gerakBaru: ubah => sunting(p => ({ ...p, motion: { ...p.motion, ...ubah } })),
      blokBaru: (key, ubah) => sunting(p => ({ ...p, blocks: { ...p.blocks, [key]: { ...p.blocks[key], ...ubah } } })),
      tampilanBaru: ubah => sunting(p => ({ ...p, appearance: { ...p.appearance, ...ubah } })),
      infoBaru: ubah => sunting(p => ({ ...p, info: { ...p.info, ...ubah } })),
      urutkan: (kelompok, index, arah) =>
        sunting(p => {
          const kunci = Object.keys(p[kelompok]) as string[];
          const tersusun = tukar(kunci, index, index + arah);
          if (kelompok === 'menus') {
            const menus = {} as SiteContent['menus'];
            for (const k of tersusun) menus[k as MenuKey] = p.menus[k as MenuKey];
            return { ...p, menus };
          }
          const blocks = {} as SiteContent['blocks'];
          for (const k of tersusun) blocks[k as BlockKey] = p.blocks[k as BlockKey];
          return { ...p, blocks };
        }),
      setSemua: next => sunting(() => next),
      tambahHalaman: nama => {
        const slug = slugUnik(draft, nama);
        sunting(p => ({
          ...p,
          menus: { ...p.menus, [kunciHal(slug)]: { label: nama.trim() || 'Halaman baru', en: '', hint: `Halaman /hal/${slug}`, on: true, link: '', adminOnly: false } },
          texts: {
            ...p.texts,
            [kunciJudul(slug)]: { label: `Judul ${nama}`, text: nama.trim() || 'Halaman baru', en: '', color: '', font: 'Space Grotesk', visible: true },
            [kunciIsi(slug)]: { label: `Isi ${nama}`, text: '', en: '', color: '', font: '', visible: true },
          },
        }));
        return slug;
      },
      hapusHalaman: slug =>
        sunting(p => {
          const menus = Object.fromEntries(Object.entries(p.menus).filter(([k]) => k !== kunciHal(slug)));
          const texts = Object.fromEntries(Object.entries(p.texts).filter(([k]) => k !== kunciJudul(slug) && k !== kunciIsi(slug)));
          return { ...p, menus, texts };
        }),
      tambahTautan: (nama, link) => {
        const key = kunciTaut(slugTautUnik(draft, nama));
        const bersih = nama.trim() || 'Tautan baru';
        sunting(p => ({
          ...p,
          menus: { ...p.menus, [key]: { label: bersih, en: '', hint: 'Alamat luar, hanya dibaca di daftar ini.', on: true, link: tautanAman(link), adminOnly: false } },
        }));
        return key;
      },
      hapusTautan: key =>
        sunting(p => ({ ...p, menus: Object.fromEntries(Object.entries(p.menus).filter(([k]) => k !== key)) })),
      keBawaan: () => sunting(() => kontenBawaan()),      simpan: async () => {
        setSimpanSedang(true);
        try {
          await saveContent(draft);
          setAwal(JSON.stringify(draft));
          setSukses('Tersimpan. Semua pengunjung melihatnya pada muat berikutnya.');
        } catch (err) {
          setGalat(err instanceof Error ? err.message : 'Pengaturan gagal disimpan.');
          // Sebagian tabel bisa sudah tertulis sementara sisanya gagal. Bila baseline tidak
          // diambil ulang, baris yang lolos tadi menjadi hantu: draf terlihat bersih sehingga
          // tombol Simpan mati dan tidak ada jalan lagi untuk menyapu baris itu.
          try {
            setAwal(JSON.stringify(await loadContent()));
          } catch {
            /* baseline lama dipertahankan; draf tetap dianggap kotor dan Simpan bisa diulang */
          }
        } finally {
          setSimpanSedang(false);
        }
      },
    }),
    [draft, awal, awalan, muat, simpanSedang, galat, sukses, sunting],
  );

  const sesi = useMemo<Sesi>(
    () => ({
      gerbang,
      email,
      keluar: async () => {
        await signOut();
        setGerbang('belum-masuk');
        setEmail('');
      },
      masuk: async (alamat, kataSandi) => {
        try {
          await masukSupabase(alamat, kataSandi);
          const boleh = await checkAdminAccess();
          setGerbang(boleh ? 'siap' : 'bukan-admin');
          setEmail(alamat.trim());
          return boleh
            ? ''
            : `Masuk sebagai ${alamat.trim()}, tetapi baris peran "admin" tidak ada di project Supabase situs ini.`;
        } catch (err) {
          return err instanceof Error ? err.message : 'Login gagal tanpa pesan dari server.';
        }
      },
    }),
    [gerbang, email],
  );

  return (
    <SesiKonteks.Provider value={sesi}>
      <Konteks.Provider value={nilai}>{children}</Konteks.Provider>
    </SesiKonteks.Provider>
  );
}
