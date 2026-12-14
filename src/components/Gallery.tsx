import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Circle,
  Expand,
  ExternalLink,
  ImageIcon,
  Images,
  Languages,
  Move3d,
  Pause,
  Play,
  Settings,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Slider } from './ui/Slider';
import { MusicPlayer } from './MusicPlayer';
import { PerspectiveCorridor } from './PerspectiveCorridor';
import { SidePanel } from './SidePanel';
import { TampilanHalaman } from './HalamanKustom';
import { colorThemes, paletteColors, type ColorThemeKey } from '@/lib/theme';
import { pakaiJebakanFokus } from '@/lib/fokus';
import { bagiKarya } from '@/lib/bagi';
import { ogKarya, ogSitus, terapkanOg } from '@/lib/og';
import { LABEL_BAHASA, pakaiBahasa, t, terjemahInfo, terjemahTeks } from '@/lib/bahasa';
import {
  bacaPreferensi,
  blokOf,
  daftarHalaman,
  DEFAULT_INFO,
  DEFAULT_SETTINGS,
  fontStackOf,
  gayaBlok,
  kontenBawaan,
  loadContent,
  menuOn,
  posisiKarya,
  ruteHal,
  ruteKarya,
  simpanPreferensi,
  slugDariAlamat,
  tautanKarya,
  terapkanMeta,
  textOf,
  type BlockKey,
  type MenuKey,
  type SiteContent,
  type TextKey,
} from '@/lib/settings';
import { checkAdminAccess, daftarGambar, demoSlots, gambarWebp, KARYA_LEBAR, KARYA_TINGGI, listGallery, tautanJudul, type GalleryItem } from '@/lib/gallery';
import { contohSlot, contohTeks } from '@/lib/contoh';
import { NOT_CONFIGURED_MESSAGE, SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from '@/lib/supabase';
import { jejakAksi, mulaiJejak } from '@/lib/jejak';
import { PERSPECTIVE_DASAR, advanceRotation, easeFaktor, radiusRing, tileOpacity } from '@/lib/motion';

const awal = bacaPreferensi();

/**
 * Gambar karya dengan WebP di depan dan PNG di belakang. `<picture>` memilih
 * berdasarkan berkas yang benar-benar ada di server: bila `tools/webp.cjs` belum
 * dijalankan, sumber WebP 404 dan peramban memakai `src` PNG tanpa satu pun
 * gambar rusak. Dimensi intrinsik tetap pada `<img>` supaya tata letak tidak
 * melompat sebelum gambar tiba.
 */
function Karya({
  src,
  alt,
  buram,
  prioritas,
}: {
  src: string;
  alt: string;
  buram?: boolean;
  prioritas?: 'high' | 'auto';
}) {
  const webp = gambarWebp(src);
  return (
    <picture>
      {webp && <source type="image/webp" srcSet={webp} />}
      <img
        src={src}
        alt={alt}
        width={KARYA_LEBAR}
        height={KARYA_TINGGI}
        loading={buram ? 'lazy' : undefined}
        decoding="async"
        fetchPriority={prioritas}
      />
    </picture>
  );
}

export function Gallery() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loadError, setLoadError] = useState(false);
  /* Bahasa aktif: berlangganan di sini agar seluruh pohon ikut ter-render ulang
     saat pengunjung menekan ID/EN; komponen anak cukup membaca `t()` saat render. */
  const [bahasa, pilihBahasa] = pakaiBahasa();
  const [theme, setTheme] = useState<'dark' | 'light'>(awal.theme ?? 'dark');
  const [colorTheme, setColorTheme] = useState<ColorThemeKey>(awal.colorTheme ?? 'cyan');
  const [panelOpen, setPanelOpen] = useState(false);
  const [direction, setDirection] = useState<'left' | 'right'>(awal.direction ?? 'left');
  const [speed, setSpeed] = useState(awal.speed ?? 1);
  /* Bawaan kincin berputar sendiri sejak 2 Desember 2026; tombol Jeda menyimpan pilihan itu
     per perangkat, jadi `prefers-reduced-motion` tidak lagi memutus keputusannya. */
  const [playing, setPlaying] = useState(awal.autoplay ?? true);
  /* Bilah kontrol sisi: pilihan per perangkat, sama seperti arah dan kecepatan. */
  const [kontrolBuka, setKontrolBuka] = useState(awal.kontrolSisi ?? true);
  const [hovering, setHovering] = useState(false);
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  /** 0 = gambar utama, 1.. = kolom detail_urls; selalu direset saat kartu lain dibuka. */
  const [detailAktif, setDetailAktif] = useState(0);
  const [adminAllowed, setAdminAllowed] = useState(false);
  const [contentKey, setContentKey] = useState(0);
  const [content, setContent] = useState<SiteContent>(() => kontenBawaan());
  /** Halaman kustom dipakai lewat #/hal/<slug> supaya host tidak mengembalikan 404. */
  const [hal, setHal] = useState<string | null>(() => slugDariAlamat());
  /** Wadah layar penuh: sasaran jebakan fokus, dan elemen yang diberi nama transisi. */
  const layar = useRef<HTMLElement>(null);
  /** Wadah halaman: sejak bilah atas/bawah menempel, inilah elemen yang menggulir. */
  const ruang = useRef<HTMLElement>(null);
  /** Dibacakan penggabungan fokus dan ditampilkan sebaris di kepala layar penuh. */
  const [statusBagi, setStatusBagi] = useState('');

  useEffect(() => {
    const onHash = () => {
      setHal(slugDariAlamat());
      /* Halaman kustom dimulai dari atas. Yang bergerak sekarang adalah wadah halaman,
         bukan dokumen, jadi gulirnya dipulihkan di sana juga. */
      if (ruang.current) ruang.current.scrollTop = 0;
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const ring = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const faktor = useRef(1);
  const slotRef = useRef(content.motion.slotCount);
  slotRef.current = content.motion.slotCount;
  const m = content.motion;
  const count = items.length;
  const radius = radiusRing(count, m.radiusPct);
  /** Putaran vertical memakai sumbu X: kincin telentang, kartu naik-turun. */
  const tegak = m.orientation === 'vertical';
  const sumbu = tegak ? 'rotateX' : 'rotateY';
  const tertutup = selected !== null;
  const mainKursor = hovering && m.pauseOnHover;

  // Angka admin masuk ke variabel CSS, bukan ke properti transform langsung, supaya
  // skala bawaan per lebar layar di styles.css tetap berlaku sebagai dasar.
  const gayaPanggung = { '--tilik': `${-m.viewAngle}deg`, '--panggung': String(m.stagePct / 100) } as CSSProperties;
  const gayaScene = {
    '--perspektif': String(m.perspective / PERSPECTIVE_DASAR),
    '--lama-sorot': `${m.hoverMs}ms`,
  } as CSSProperties;
  const letak = (key: BlockKey) => gayaBlok(blokOf(content, key));

  /** Panggung yang benar-benar terlihat, dipakai untuk menimbang besar ring. */
  const panggung = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = panggung.current;
    if (!el || hal !== null) return;
    /* "Satu layar" membuat tinggi panggung berbeda dari tinggi rancangan, dan CSS
       tidak bisa mengubah panjang menjadi angka tanpa satuan untuk scale(). Jadi
       diukur di sini dan ditulis langsung ke elemen: mengubah jendela tidak boleh
       memicu render ulang kincin. */
    const ukur = () => {
      const rancangan = parseFloat(getComputedStyle(el).getPropertyValue('--tinggi-rancangan')) || 560;
      const skala = el.clientHeight / rancangan;
      if (Number.isFinite(skala) && skala > 0) {
        el.style.setProperty('--skala-tinggi', String(Math.min(1.35, Math.max(0.55, skala))));
      }
    };
    ukur();
    const pengamat = new ResizeObserver(ukur);
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, [hal]);

  const reload = useCallback(async () => {
    if (NOT_CONFIGURED_MESSAGE) {
      setItems(demoSlots(slotRef.current));
      return;
    }
    try {
      setItems(await listGallery());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Setiap kelompok data dibaca dari tabelnya dan diulang setiap admin menyimpan,
  // supaya perubahan berlaku untuk semua pengunjung, bukan hanya perangkat admin.
  // Pengunjung yang pernah memilih sendiri tidak ditimpa oleh nilai server.
  useEffect(() => {
    let aktif = true;
    void loadContent()
      .then(next => {
        if (!aktif) return;
        setContent(next);
        /* Metadata mengikuti bahasa: mode Inggris memakai judul/deskripsi bawaan EN
           selama admin belum menulis versinya sendiri di site_info. */
        terapkanMeta(terjemahInfo(next.info, DEFAULT_INFO));
        /* Pengukur baru boleh hidup sesudah site_info dibaca: tuas `jejak` adalah
           mati-hidupnya, dan menyalakannya sebelum itu berarti mengirim detak yang
           baru saja dimatikan pengelola. `mulaiJejak` hanya efektif sekali per muatan. */
        if (next.info.jejak) mulaiJejak({ url: SUPABASE_URL, kunci: SUPABASE_ANON_KEY, situs: 'galeri' });
        const pref = bacaPreferensi();
        if (!pref.theme) setTheme(next.appearance.theme);
        if (!pref.colorTheme) setColorTheme(next.appearance.colorTheme);
        if (!pref.direction) setDirection(next.motion.direction);
        if (pref.speed === undefined) setSpeed(next.motion.speed);
        if (pref.autoplay === undefined) setPlaying(next.motion.autoplay);
        if (!pref.theme && next.appearance.theme === 'light' && colorThemes[next.appearance.colorTheme]?.gelapSaja) {
          setColorTheme('cyan');
        }
        if (NOT_CONFIGURED_MESSAGE) setItems(demoSlots(next.motion.slotCount));
      })
      .catch(() => {
        if (aktif) setContent(kontenBawaan());
      });
    return () => {
      aktif = false;
    };
  }, [contentKey]);

  useEffect(() => {
    // Gerbang "kelola" hanya soal kenyamanan: tulis-menulis tetap dijaga RLS lewat has_role.
    const periksa = () => {
      void checkAdminAccess()
        .then(setAdminAllowed)
        .catch(() => setAdminAllowed(false));
    };
    periksa();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(event => {
      if (!['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) return;
      if (event === 'SIGNED_OUT') setAdminAllowed(false);
      else periksa();
      void reload();
    });
    return () => subscription.unsubscribe();
  }, [reload]);

  // Admin menyimpan dari halaman /ceopusat, jadi saat tab ini kembali dilihat,
  // konten dan daftar lagu dibaca ulang tanpa pengunjung perlu memuat ulang halaman.
  useEffect(() => {
    const onRuangLihat = () => {
      if (!document.hidden) setContentKey(k => k + 1);
    };
    document.addEventListener('visibilitychange', onRuangLihat);
    return () => document.removeEventListener('visibilitychange', onRuangLihat);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Palet aktif ditulis ke variabel CSS agar tombol, glow, border, dan slider ikut berubah.
  // Tema terang memakai varian gelap palet supaya garis dan glow tetap terbaca di atas putih.
  useEffect(() => {
    const dark = theme === 'dark';
    const { line, glow } = paletteColors(colorTheme, dark);
    const root = document.documentElement;
    root.style.setProperty('--primary', line);
    root.style.setProperty('--primary-foreground', colorTheme === 'monochrome' ? '#09090b' : '#ffffff');
    root.style.setProperty('--card-glow', dark ? glow : `color-mix(in srgb, ${glow} 45%, transparent)`);
  }, [colorTheme, theme]);

  useEffect(() => {
    let id = 0;
    let last = 0;
    // Gambar penutup menghentikan putaran, kursor hanya memperlambatkannya sampai
    // persen yang dipilih admin di panel Gerak.
    const sasaran = tertutup ? 0 : mainKursor ? m.hoverPct / 100 : 1;

    function frame(time: number) {
      const dt = last ? (time - last) / 1000 : 0;
      if (dt > 0) faktor.current = easeFaktor(faktor.current, playing ? sasaran : 0, dt, m.easeRate);
      last = time;

      if (dt > 0 && faktor.current > 0.001) {
        angle.current = advanceRotation(angle.current, dt, speed, direction, faktor.current, m.degPerSec);
      }

      if (ring.current) {
        ring.current.style.transform = `${sumbu}(${angle.current}deg)`;
        const tiles = ring.current.children;
        for (let i = 0; i < tiles.length; i++) {
          const tileAngle = (i * 360) / Math.max(count, 1) + angle.current;
          const pelat = tiles[i] as HTMLElement;
          const kartu = pelat.firstElementChild as HTMLElement | null;
          /* Sisi jauh tidak lagi dihilangkan: kartu dibalik menjadi pelat gelap supaya
             lingkaran terbaca utuh, dan `.is-belakang::after` menutupi teks cermin.
             Pelat ikut dikunci (`inert`) supaya tidak bisa disentuh atau ditab. */
          const hadap = Math.cos((tileAngle * Math.PI) / 180);
          const gelap = hadap < 0;
          if (kartu && kartu.classList.contains('is-belakang') !== gelap) {
            kartu.classList.toggle('is-belakang', gelap);
            kartu.toggleAttribute('inert', gelap);
          }
          /* Redup tambahan khusus pelat, nol tepat di 90° supaya kartu tidak melompat
             saat berpindah sisi; barisan depan tetap seterang pengaturan Gerak.
             Konstanta 0.75 = lantai kecerahan pelat 25% di titik terjauh. */
          pelat.style.opacity = (
            Math.min(1, tileOpacity(tileAngle, m.fadePct)) * (1 - 0.75 * Math.max(0, -hadap))
          ).toFixed(2);
        }
      }
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, tertutup, mainKursor, speed, direction, count, sumbu, m.hoverPct, m.easeRate, m.degPerSec, m.fadePct]);

  /** Menutup layar penuh sekalian membersihkan alamat kartunya dari bilah alamat. */
  function tutupLayar() {
    jejakAksi('tutup_karya');
    setSelected(null);
    setHovering(false);
    if (posisiKarya(window.location.hash)) window.location.hash = '/';
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setPanelOpen(false);
      if (selected) tutupLayar();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  /* Alamat menjadi jalan masuk: `#/karya/3` membuka kartu ketiga, dan alamat apa pun
     yang tidak menunjuk kartu (tautan menu, tombol kembali) menutupnya lagi. Kartu
     contoh tanpa foto tetap punya posisi, jadi alamatnya tidak pernah menggantung.
     `idTerbuka` diisi saat render supaya klik kartu dan hashchange tidak bertabrakan. */
  const idTerbuka = useRef<string | null>(null);
  idTerbuka.current = selected?.id ?? null;
  const altAwal = useRef<string | undefined>(undefined);

  useEffect(() => {
    function selaraskan() {
      const posisi = posisiKarya(window.location.hash);
      if (!posisi) {
        if (idTerbuka.current) {
          setSelected(null);
          setHovering(false);
        }
        return;
      }
      const item = items[posisi - 1];
      if (!item || idTerbuka.current === item.id) return;
      idTerbuka.current = item.id;
      setSelected(item);
      setDetailAktif(0);
    }
    selaraskan();
    window.addEventListener('hashchange', selaraskan);
    return () => window.removeEventListener('hashchange', selaraskan);
  }, [items]);

  /* Mesin pratinjau tautan yang menjalankan skrip membaca `og:` dari dokumen, jadi
     alamat kartu ikut mengganti judul, cerita, gambar, dan alamat yang dibagikan.
     Posisi dibaca dari hash, bukan dari indeks `items`, supaya tautan yang dibagikan
     dan nilai yang ditulis selalu merujuk kartu yang sama. Bingkai contoh hanya punya
     data-URI, jadi `ogKarya()` meninggalkan gambar bawaan untuk mereka. */
  useEffect(() => {
    const asal = window.location.origin;
    const infoTampil = bahasa === 'en' ? terjemahInfo(content.info, DEFAULT_INFO) : content.info;
    const bawaan = {
      judul: infoTampil.ogTitle,
      deskripsi: infoTampil.ogDescription,
      gambar: infoTampil.ogImage,
      /* Keterangan gambar dibaca sekali, sebelum kartu pertama menulis: tag statis di
         `index.html` adalah satu-satunya tempat kalimat itu ditulis oleh manusia. */
      alt: (altAwal.current ??=
        document.querySelector('meta[property="og:image:alt"]')?.getAttribute('content') ?? ''),
    };
    const posisi = selected ? posisiKarya(window.location.hash) : null;
    const item = posisi ? items[posisi - 1] : undefined;
    terapkanOg(posisi && item ? ogKarya(item, posisi, bawaan, asal) : ogSitus(bawaan, asal));
  }, [selected, items, content, bahasa]);

  /* Tab, Shift+Tab, dan fokus awal tetap di dalam layar penuh; saat ditutup fokus
     kembali ke kartu yang tadi dibuka, bukan ke bagian atas dokumen. */
  pakaiJebakanFokus(selected !== null, layar);

  /* Panah kiri/kanan hanya hidup di layar penuh: kincin tidak pernah punya navigasi keyboard,
     jadi tidak ada tombol yang dirampas dari panggung. */
  useEffect(() => {
    const jumlah = selected ? daftarGambar(selected).length : 0;
    if (jumlah < 2) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      setDetailAktif(i => (i + (e.key === 'ArrowRight' ? 1 : -1) + jumlah) % jumlah);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  /* Layar penuh mengganti gambarnya sendiri selama kartunya punya lebih dari satu
     gambar dan sakelar "Ganti gambar otomatis" di panel Gerak menyala. `detailAktif`
     ikut menjadi dependensi: setiap kali pengunjung memindah gambar sendiri, hitungan
     detiknya dimulai dari nol lagi, bukan langsung melompati gambar setelahnya. */
  useEffect(() => {
    const jumlah = selected ? daftarGambar(selected).length : 0;
    if (jumlah < 2 || !m.detailAuto) return;
    const id = window.setTimeout(() => setDetailAktif(i => (i + 1) % jumlah), m.detailSec * 1000);
    return () => window.clearTimeout(id);
  }, [selected, detailAktif, m.detailAuto, m.detailSec]);

  useEffect(() => {
    document.body.style.overflow = tertutup ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [tertutup]);

  const rotating = playing && !tertutup;
  const statusKey: TextKey = rotating ? 'statusRunning' : 'statusPaused';

  const teks = (key: TextKey) => textOf(content, key);
  /** Warna dan font hanya ditimpa bila admin mengisi nilainya; kosong berarti ikut tema. */
  const gaya = (key: TextKey): CSSProperties => {
    const { color, font } = teks(key);
    return {
      ...(color ? { color } : {}),
      ...(fontStackOf(font) ? { fontFamily: fontStackOf(font) } : {}),
    };
  };
  const tampil = (key: MenuKey) => menuOn(content, key);
  const ada = (key: TextKey) => teks(key).visible;
  /** Isi satu baris teks pada bahasa aktif: isian `en` admin, kamus untuk teks yang
      masih bawaan, selainnya teks Indonesia apa adanya. */
  const isi = (key: TextKey) => {
    const setelan = teks(key);
    return bahasa === 'en'
      ? setelan.en.trim() || terjemahTeks(key, setelan.text, DEFAULT_SETTINGS.texts[key].text)
      : setelan.text;
  };

  /* Tinggi kaki diukur, bukan ditulis tangan: dasar bilah kontrol harus jatuh tepat
     pada garis bercahayanya walaupun admin mengubah teks atau ukuran huruf kaki. */
  const kaki = useRef<HTMLElement>(null);
  const kakiTerlihat = tampil('footer');
  useEffect(() => {
    const wadah = ruang.current;
    if (!wadah) return;
    const el = kaki.current;
    if (!el) {
      wadah.style.setProperty('--tinggi-kaki', '0px');
      return;
    }
    const ukur = () => wadah.style.setProperty('--tinggi-kaki', `${el.offsetHeight}px`);
    ukur();
    const pengamat = new ResizeObserver(ukur);
    pengamat.observe(el);
    return () => pengamat.disconnect();
  }, [kakiTerlihat]);

  /** Nomor bingkai untuk gambar contoh, supaya coraknya tetap sama saat kartu dibuka. */
  const nomorContoh = (item: GalleryItem) => Math.max(1, items.findIndex(s => s.id === item.id) + 1);
  /** Bingkai tanpa foto ikut menampilkan judul dan cerita contoh, bukan "Gambar 06". */
  const judulKartu = (item: GalleryItem) => {
    if (!item.image_url) return contohTeks(nomorContoh(item)).judul;
    return bahasa === 'en' ? item.title_en.trim() || item.title : item.title;
  };
  const ceritaKartu = (item: GalleryItem) => {
    if (!item.image_url) return contohTeks(nomorContoh(item)).deskripsi;
    return bahasa === 'en' ? item.description_en.trim() || item.description : item.description;
  };
  const ceritaTerpilih = selected ? ceritaKartu(selected) : '';
  /* Alamat judul dibaca lewat tautanJudul(): bingkai contoh tidak pernah menautkan namanya. */
  const tautanTerpilih = selected ? tautanJudul(selected) : '';
  /* Gambar yang bisa dilihat saat kartu dibuka: utama lalu detailnya; kosong = bingkai contoh. */
  const gambarTerpilih = selected ? daftarGambar(selected) : [];
  const aktifGambar = gambarTerpilih.length ? Math.min(detailAktif, gambarTerpilih.length - 1) : 0;
  const geserGambar = (langkah: number) =>
    setDetailAktif(i => (i + langkah + gambarTerpilih.length) % Math.max(gambarTerpilih.length, 1));

  /** Menu bilah atas: hanya halaman yang menyala, urutannya mengikuti posisi baris.
      Baris `taut:` sengaja tidak dirender di sini — alamatnya hanya dikelola di konsol.
      Nama menu mengikuti bahasa: kolom `en` bila diisi, selainnya nama Indonesia. */
  const semuaHal = daftarHalaman(content);
  const daftarHal = semuaHal
    .filter(h => h.menu.on)
    .map(h => ({ slug: h.slug, nama: bahasa === 'en' ? h.menu.en.trim() || h.menu.label : h.menu.label }));
  const halamanAktif = hal === null ? null : semuaHal.find(h => h.slug === hal) ?? null;
  const namaHalAktif = hal === null ? '' : daftarHal.find(h => h.slug === hal)?.nama ?? '';
  const membuka = hal !== null;
  /* Isi bilah atas: nama halaman kustom, atau teks status putaran di galeri. Titik
     kedip tidak pernah berdiri sendiri — tanpa teks, seluruh rentang tidak dirender. */
  const teksBilah = membuka ? namaHalAktif : ada(statusKey) ? isi(statusKey) : '';

  function pilihTheme(next: 'dark' | 'light') {
    jejakAksi('tema');
    setTheme(next);
    simpanPreferensi({ theme: next });
    if (next === 'light') {
      setColorTheme(k => {
        const jatuh = colorThemes[k].gelapSaja ? 'cyan' : k;
        simpanPreferensi({ colorTheme: jatuh });
        return jatuh;
      });
    }
  }

  function pilihPalet(next: ColorThemeKey) {
    jejakAksi('palet');
    setColorTheme(next);
    simpanPreferensi({ colorTheme: next });
  }

  function pilihArah(next: 'left' | 'right') {
    jejakAksi('arah');
    setDirection(next);
    simpanPreferensi({ direction: next });
  }

  function pilihKecepatan(next: number) {
    jejakAksi('kecepatan');
    setSpeed(next);
    simpanPreferensi({ speed: next });
  }

  function ubahPutar(aktif: boolean) {
    setPlaying(aktif);
    simpanPreferensi({ autoplay: aktif });
  }

  function ubahKontrol(aktif: boolean) {
    setKontrolBuka(aktif);
    simpanPreferensi({ kontrolSisi: aktif });
  }

  /** Membuka layar penuh sekalian menulis `#/karya/<posisi>` supaya alamatnya bisa dibagikan. */
  function bukaKarya(item: GalleryItem, posisi: number) {
    /* Panel pengaturan menutupi panggung; kalau keduanya terbuka, dua jebakan fokus
       akan berebut satu tombol Tab, jadi yang di belakang ditutup lebih dulu. */
    setPanelOpen(false);
    jejakAksi('buka_karya');
    setSelected(item);
    setDetailAktif(0);
    if (posisiKarya(window.location.hash) !== posisi) window.location.hash = ruteKarya(posisi);
  }

  /** Sheet berbagi di ponsel, papan klip di desktop; keduanya boleh dibatalkan. */
  async function bagikan(item: GalleryItem) {
    const alamat = `${window.location.origin}${tautanKarya(nomorContoh(item))}`;
    setStatusBagi(t('siapkanTautan'));
    const hasil = await bagiKarya(alamat, judulKartu(item));
    if (hasil.batal) {
      setStatusBagi('');
      return;
    }
    /* Hanya yang benar-benar terjadi: sheet yang dibatalkan atau klip yang ditolak bukan "bagikan". */
    if (hasil.berhasil) jejakAksi(hasil.metode === 'share' ? 'bagikan' : 'salin');
    setStatusBagi(
      !hasil.berhasil
        ? t('salinGagal')
        : hasil.metode === 'share'
          ? t('tautanDibagikan')
          : t('tautanTersalin'),
    );
  }

  return (
    <main ref={ruang} className="gallery-app" data-hud={tampil('hud') ? 'nyala' : 'mati'} data-viewer={tertutup ? 'nyala' : 'mati'} data-kontrol={kontrolBuka ? 'buka' : 'tutup'}>
      {/* Rel merek di tepi kiri; sudut, mistar, dan garis kecil lain sengaja tidak
          lagi digambar karena latar sekarang polos dan panggung harus bersih. */}
      <div className="gallery-bingkai" aria-hidden="true">
        {ada('brand') && <span className="bingkai-merek">{isi('brand')}</span>}
      </div>
      {tampil('header') && (
        <header className="gallery-header" style={letak('header')}>
          <div className="brand">
            <img src="/logo.png" alt={`Logo ${isi('brand')}`} className="brand-icon size-7 rounded-md object-contain" width={512} height={512} decoding="async" />
            {ada('brand') && (
              <span style={gaya('brand')}>{isi('brand')}</span>
            )}
          </div>
          {teksBilah && (
            <span className="header-caption">
              {m.headerDot && <i className={`header-kedip${playing ? ' is-jalan' : ''}`} aria-hidden="true" />}
              {teksBilah}
            </span>
          )}
          <div className="flex items-center gap-3">
            {ada('photoLabel') && (
              <span className="header-count text-xs text-muted-foreground" style={gaya('photoLabel')}>
                <strong className="text-sm font-semibold text-foreground">{String(count).padStart(2, '0')}</strong> {isi('photoLabel')}
              </span>
            )}

            {daftarHal.length > 0 && (
              <nav className="header-nav" aria-label={t('navMenu')}>
                {daftarHal.map(h => (
                  <a key={h.slug} className="header-link" href={ruteHal(h.slug)} data-aktif={hal === h.slug || undefined}>
                    {h.nama}
                  </a>
                ))}
              </nav>
            )}

            {/* Pemilih bahasa: selalu terlihat di bilah atas supaya pengunjung baru
                menemukannya tanpa mencari; pilihan disimpan per perangkat. */}
            <div className="pilih-bahasa" role="group" aria-label={LABEL_BAHASA}>
              <Languages className="size-3.5 text-primary" aria-hidden="true" />
              <button type="button" data-aktif={bahasa === 'id'} aria-pressed={bahasa === 'id'} onClick={() => { jejakAksi('bahasa'); pilihBahasa('id'); }}>
                ID
              </button>
              <button type="button" data-aktif={bahasa === 'en'} aria-pressed={bahasa === 'en'} onClick={() => { jejakAksi('bahasa'); pilihBahasa('en'); }}>
                EN
              </button>
            </div>

            {/* Tautan halaman karya: menyalanya dari tuas "Tombol portofolio",
                tulisannya dari baris teks `portfolio`. */}
            {tampil('portfolio') && (
              <a className="header-portfolio" href="/portofolio.html" rel="noopener" onClick={() => jejakAksi('buka_portofolio')}>
                {t('portfolio')}
              </a>
            )}

            {tampil('sidePanel') && (
              <Button
                variant="ghost"
                size="icon"
                className="theme-control"
                title={t('pengaturan')}
                aria-label={t('pengaturan')}
                aria-expanded={panelOpen}
                data-active={panelOpen}
                onClick={() => setPanelOpen(v => !v)}
              >
                <SlidersHorizontal className="size-4" style={{ color: paletteColors(colorTheme, theme === 'dark').line }} />
              </Button>
            )}
          </div>
        </header>
      )}

      {membuka ? (
        <TampilanHalaman halaman={halamanAktif} />
      ) : (
        <>
      {tampil('intro') && (
        <section className="gallery-intro" style={letak('intro')}>
          <div>
            {ada('introTitle') && (
              <h1 style={gaya('introTitle')}>
                {isi('introTitle')}
              </h1>
            )}
            {ada('introSubtitle') && (
              <p className="intro-subtitle">
                <span className="wordmark-dot" style={gaya('introSubtitle')}>
                  {isi('introSubtitle')}
                </span>
              </p>
            )}
          </div>
        </section>
      )}

      {(NOT_CONFIGURED_MESSAGE || loadError) && (
        <p className="notice" role="alert">{NOT_CONFIGURED_MESSAGE ? t('belumKonfigurasi') : t('galatMuat')}</p>
      )}

      <section ref={panggung} className="scene" aria-label={t('sceneLabel')} style={{ ...letak('scene'), ...gayaScene }}>
        {tampil('corridor') && (
          <PerspectiveCorridor
            theme={theme}
            colorTheme={colorTheme}
            terang={m.corridorCorePct}
            pudar={m.corridorFadePct}
            tepi={m.corridorEdgePct}
          />
        )}
        <div className="carousel-orbit" data-sumbu={tegak ? 'vertical' : 'horizontal'} style={gayaPanggung}>
          <div ref={ring} className="carousel-ring">
            {items.map((item, index) => {
              /* Jumlah gambar ditonjolkan di kartu supaya pengunjung tahu layar penuh
                 punya halaman lain sebelum dibuka; kartu contoh tetap bersih. */
              const gambarKartu = daftarGambar(item).length;
              return (
              <div
                className={`carousel-position${gambarKartu > 1 ? ' is-ganda' : ''}`}
                key={item.id}
                style={{ transform: `${sumbu}(${(index * 360) / Math.max(count, 1)}deg) translateZ(${radius}px)` }}
              >
                <Button
                  variant="ghost"
                  className={`gallery-tile${item.image_url ? '' : ' is-contoh'}${gambarKartu > 1 ? ' is-ganda' : ''}`}
                  aria-label={`${t('lihat')} ${judulKartu(item)}${gambarKartu > 1 ? ` — ${gambarKartu} ${t('gambar')}` : ''}`}
                  style={{ '--i': index } as CSSProperties}
                  onMouseEnter={() => setHovering(true)}
                  onMouseLeave={() => setHovering(false)}
                  onFocus={() => setHovering(true)}
                  onBlur={() => setHovering(false)}
                  onClick={() => bukaKarya(item, index + 1)}
                >
                  {item.image_url ? (
                    <Karya src={item.image_url} alt={item.title} />
                  ) : (
                    <>
                      <img src={contohSlot(index + 1)} alt="" aria-hidden="true" width={KARYA_LEBAR} height={KARYA_TINGGI} decoding="async" />
                      {ada('tileEmpty') && <span className="tile-label" style={gaya('tileEmpty')}>{isi('tileEmpty')}</span>}
                    </>
                  )}
                  {/* Kartu sengaja tanpa teks: judul dan deskripsi baru dibaca setelah kartu
                      diklik, supaya panggung tetap berisi gambar seperti album cetak. */}
                  <span className="tile-number">{String(index + 1).padStart(2, '0')}</span>
                  {gambarKartu > 1 && (
                    <span className="tile-jumlah" aria-hidden="true">
                      <Images />
                      {gambarKartu}
                    </span>
                  )}
                  <Expand className="tile-corner" />
                </Button>
              </div>
              );
            })}
          </div>
        </div>

        {count === 0 && !NOT_CONFIGURED_MESSAGE && ada('emptyGallery') && (
          <div className="scene-kosong">
            <div className="scene-kosong-kotak" style={gaya('emptyGallery')}>
              <ImageIcon className="size-5" />
              <span>{isi('emptyGallery')}</span>
              {adminAllowed && (
                <a className="scene-kosong-tautan" href="/ceopusat" aria-label={t('manageSite')} title={t('manageSite')}>
                  <Settings className="size-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {tampil('hud') && count > 0 && ada('sceneHint') && (
          <p className="stage-petunjuk" style={gaya('sceneHint')}>
            <Move3d className="size-3" />
            <span>{isi('sceneHint')}</span>
          </p>
        )}

        {tampil('status') && (
          <div className="scene-bottom" style={letak('status')}>
            {ada(statusKey) && (
              <span>
                <Circle className="size-2 text-primary" />
                <span style={gaya(statusKey)}>{isi(statusKey)}</span>
              </span>
            )}
            <span style={gaya('brand')}>
              {isi('brand')} / {String(count).padStart(2, '0')}
            </span>
          </div>
        )}
      </section>

      {tampil('playback') && (
        <div className="kontrol" data-buka={kontrolBuka ? 'buka' : 'tutup'}>
          <Button
            className="kontrol-tutup"
            variant="ghost"
            size="icon"
            aria-expanded={kontrolBuka}
            aria-controls="kontrol-sisi"
            aria-label={kontrolBuka ? t('hidePanel') : t('showPanel')}
            title={kontrolBuka ? t('hidePanel') : t('showPanel')}
            onClick={() => ubahKontrol(!kontrolBuka)}
          >
            {kontrolBuka ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </Button>
          <section id="kontrol-sisi" className="playback" aria-label={t('controlLabel')} inert={!kontrolBuka} style={letak('playback')}>
            {tampil('direction') && (
              <div>
                <div className="control-label" style={gaya('directionLabel')}>
                  {ada('directionLabel') ? isi('directionLabel') : '\u00a0'}
                </div>
                <div className="direction-buttons">
                  <Button variant="ghost" size="icon" aria-label={t('spinLeft')} title={t('spinLeft')} data-active={direction === 'left'} onClick={() => pilihArah('left')}>
                    <ArrowLeft />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={t('spinRight')} title={t('spinRight')} data-active={direction === 'right'} onClick={() => pilihArah('right')}>
                    <ArrowRight />
                  </Button>
                </div>
              </div>
            )}
            {tampil('direction') && tampil('speed') && <div className="control-divider" />}
            {tampil('speed') && (
              <div className="speed-control">
                <div className="speed-heading">
                  <div className="control-label" style={gaya('speedLabel')}>
                    {ada('speedLabel') ? isi('speedLabel') : '\u00a0'}
                  </div>
                  <span className="speed-value">{speed.toFixed(1)}×</span>
                </div>
                <Slider aria-label={t('spinSpeed')} min={0.2} max={3} step={0.1} value={[speed]} onValueChange={v => pilihKecepatan(v[0] ?? 1)} />
              </div>
            )}
            {(tampil('direction') || tampil('speed')) && <div className="control-divider" />}
            <Button
              className="pause-control"
              size="icon"
              aria-label={playing ? t('pauseSpin') : t('resumeSpin')}
              title={playing ? t('pause') : t('resume')}
              onClick={() => ubahPutar(!playing)}
            >
              {playing ? <Pause /> : <Play />}
            </Button>
          </section>
        </div>
      )}
        </>
      )}

      {tampil('footer') && (
        <footer ref={kaki} className="gallery-footer" style={letak('footer')}>
          <span className="footer-merek">
            {m.footerDot && <i className="footer-kedip" aria-hidden="true" />}
            <span style={gaya('brand')}>{isi('brand')}</span>
            {ada('footerTag') && (
              <em className="footer-tag" style={gaya('footerTag')}>
                {isi('footerTag')}
              </em>
            )}
          </span>
          <span className="flex items-center gap-3">
            <span>{ada('photoLabel') ? `${count} ${isi('photoLabel')}` : count}</span>
            {daftarHal.length > 0 && (
              <>
                {m.footerSep && <i className="footer-titik" aria-hidden="true" />}
                <span>{ada('meterPages') ? `${daftarHal.length} ${isi('meterPages')}` : daftarHal.length}</span>
              </>
            )}
            {tampil('adminButton') && adminAllowed && (
              <a className="settings-button" href="/ceopusat" aria-label={t('manageSite')} title={t('manageSiteTitle')}>
                <Settings />
              </a>
            )}
          </span>
        </footer>
      )}

      {selected && (
        <section ref={layar} className="viewer" role="dialog" aria-modal="true" aria-label={judulKartu(selected)}>
          <div className="viewer-header">
            <div className="brand">
              <img src="/logo.png" alt={`Logo ${isi('brand')}`} className="brand-icon size-5 rounded-sm object-contain" width={512} height={512} decoding="async" />
              {ada('brand') && <span style={gaya('brand')}>{isi('brand')}</span>}
            </div>
            <span className="viewer-aksi">
              {/* Dibacakan penggabungan fokus: tautannya bisa disalin tanpa melihat bilah alamat. */}
              <span className="viewer-sirat" role="status">{statusBagi}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${t('bagikan')} ${judulKartu(selected)}`}
                title={t('salinTautanKartu')}
                onClick={() => void bagikan(selected)}
              >
                <Share2 />
              </Button>
              <Button variant="ghost" size="icon" data-fokus-awal aria-label={t('tutupGambar')} title={t('tutupEsc')} onClick={tutupLayar}>
                <X />
              </Button>
            </span>
          </div>
          <div className="viewer-image">
            {gambarTerpilih.length ? (
              <Karya
                key={gambarTerpilih[aktifGambar]}
                src={gambarTerpilih[aktifGambar]}
                alt={aktifGambar === 0 ? judulKartu(selected) : `${judulKartu(selected)} — ${t('detail')} ${aktifGambar}`}
                prioritas={aktifGambar === 0 ? 'high' : 'auto'}
              />
            ) : (
              <div className="viewer-contoh">
                <img src={contohSlot(nomorContoh(selected))} alt="" aria-hidden="true" width={KARYA_LEBAR} height={KARYA_TINGGI} decoding="async" />
                {ada('viewerEmpty') && (
                  <span className="viewer-chip" style={gaya('viewerEmpty')}>{isi('viewerEmpty')}</span>
                )}
              </div>
            )}
          </div>

          {/* Bilah bawah: satu bidang gulir tempat thumbnail, judul, dan cerita bergerak
              sementara kepala dan gambar di atasnya tetap diam. */}
          <div className="viewer-bawah">
            {/* Strip detail hanya muncul bila barisnya punya gambar kedua dan seterusnya. */}
            {gambarTerpilih.length > 1 && (
              <div className="viewer-strip">
                <div className="viewer-thumbs" role="group" aria-label={`${t('pilihGambar')} ${judulKartu(selected)}`}>
                  {gambarTerpilih.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      className="viewer-thumb"
                      aria-current={i === aktifGambar ? 'true' : undefined}
                      aria-label={i === 0 ? t('gambarUtama') : `${t('detail')} ${i}`}
                      onClick={() => setDetailAktif(i)}
                    >
                      <Karya src={src} alt="" buram />
                    </button>
                  ))}
                </div>
                <span className="viewer-nomor">
                  <Button variant="ghost" size="icon" aria-label={t('gambarSebelum')} onClick={() => geserGambar(-1)}>
                    <ArrowLeft />
                  </Button>
                  <em>{aktifGambar + 1} / {gambarTerpilih.length}</em>
                  <Button variant="ghost" size="icon" aria-label={t('gambarBerikut')} onClick={() => geserGambar(1)}>
                    <ArrowRight />
                  </Button>
                </span>
              </div>
            )}
            <div className="viewer-details">
              {tautanTerpilih ? (
                <h2>
                  {/* Tab baru: putaran galeri dan posisi kartu tidak boleh hilang karena melihat situs karya. */}
                  <a href={tautanTerpilih} target="_blank" rel="noopener noreferrer">
                    {judulKartu(selected)}
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                </h2>
              ) : (
                <h2>{judulKartu(selected)}</h2>
              )}
              {(ceritaTerpilih || ada('tileNoDesc')) && (
                <p style={ceritaTerpilih ? undefined : gaya('tileNoDesc')}>{ceritaTerpilih || isi('tileNoDesc')}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {tampil('music') && (
        <MusicPlayer
          adminAllowed={adminAllowed}
          refreshKey={contentKey}
          playlistTitle={isi('playlistHeading')}
          playlistVisible={ada('playlistHeading')}
          playlistStyle={gaya('playlistHeading')}
          letak={letak('music')}
        />
      )}

      <SidePanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        theme={theme}
        onTheme={pilihTheme}
        colorTheme={colorTheme}
        onColorTheme={pilihPalet}
        adminAllowed={adminAllowed}
      />
    </main>
  );
}
