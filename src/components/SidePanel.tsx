import { useRef } from 'react';
import { Check, Copy, Download, Languages, Maximize, Minimize, Moon, Palette, SlidersHorizontal, Sun, X } from 'lucide-react';
import { Button } from './ui/Button';
import { colorThemes, paletteColors, type ColorThemeKey } from '@/lib/theme';
import { pakaiJebakanFokus } from '@/lib/fokus';
import { bahasaAktif, t, ubahBahasa, LABEL_BAHASA, type Bahasa } from '@/lib/bahasa';
import { useFullscreen, usePwaInstall } from '@/lib/pwa';
import { jejakAksi } from '@/lib/jejak';

interface Props {
  open: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onTheme: (next: 'dark' | 'light') => void;
  colorTheme: ColorThemeKey;
  onColorTheme: (next: ColorThemeKey) => void;
  /** hanya benar bila akun yang masuk punya peran admin */
  adminAllowed?: boolean;
}

export function SidePanel({ open, onClose, theme, onTheme, colorTheme, onColorTheme, adminAllowed = false }: Props) {
  const install = usePwaInstall();
  const fullscreen = useFullscreen();
  const palet = colorThemes[colorTheme] ?? colorThemes.cyan;
  const { line, glow } = paletteColors(colorTheme, theme === 'dark');
  /* Rel ini selalu terpasang dan hanya `inert` saat tertutup, jadi jebakan fokusnya
     ikut `open`: tanpa latar yang ikut inert, Tab bisa lolos ke halaman di balik
     layar yang sedang tertutup backdrop. */
  const rel = useRef<HTMLElement>(null);
  pakaiJebakanFokus(open, rel);

  return (
    <>
      <div
        className={`panel-backdrop${open ? ' is-open' : ''}`}
        onClick={open ? onClose : undefined}
        aria-hidden="true"
      />
      <aside
        ref={rel}
        className={`side-panel${open ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t('pengaturan')}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="panel-heading">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-primary" />
            <h2>{t('pengaturan')}</h2>
          </div>
          <Button variant="ghost" size="icon" aria-label={t('tutupPengaturan')} onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="panel-body">
          {/* Bagian pertama supaya pengunjung baru menemukan pilihan bahasa tanpa menggulir. */}
          <section className="panel-group">
            <div className="panel-label">
              <Languages className="size-3.5" />
              {LABEL_BAHASA}
            </div>
            <div className="segmented">
              {(['id', 'en'] as Bahasa[]).map(b => (
                <button key={b} type="button" data-active={bahasaAktif() === b} onClick={() => { jejakAksi('bahasa'); ubahBahasa(b); }}>
                  {b === 'id' ? 'Bahasa Indonesia' : 'English'}
                </button>
              ))}
            </div>
          </section>

          <section className="panel-group">
            <div className="panel-label">
              <Sun className="size-3.5" />
              {t('tampilan')}
            </div>
            <div className="segmented">
              <button type="button" data-active={theme === 'light'} onClick={() => onTheme('light')}>
                <Sun className="size-4" />
                {t('terang')}
              </button>
              <button type="button" data-active={theme === 'dark'} onClick={() => onTheme('dark')}>
                <Moon className="size-4" />
                {t('gelap')}
              </button>
            </div>
          </section>

          <section className="panel-group">
            <div className="panel-label">
              <Palette className="size-3.5" />
              {t('warnaTema')}
            </div>
            <div className="palette-grid">
              {(Object.keys(colorThemes) as ColorThemeKey[]).map(key => {
                const item = colorThemes[key];
                const terkunci = Boolean(item.gelapSaja) && theme === 'light';
                const swatch = paletteColors(key, theme === 'dark');
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={terkunci}
                    title={terkunci ? t('terkunciTerang') : item.name}
                    aria-pressed={colorTheme === key}
                    onClick={() => onColorTheme(key)}
                    className={`palette-card${colorTheme === key ? ' is-active' : ''}`}
                  >
                    <span
                      className="palette-dot"
                      style={{ backgroundColor: swatch.line, boxShadow: `0 0 10px ${swatch.glow}` }}
                    />
                    <span className="palette-name">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel-group">
            <div className="panel-label">
              <Download className="size-3.5" />
              {t('aplikasi')}
            </div>
            {install.terpasang ? (
              <Button className="panel-action" variant="outline" disabled>
                <Check className="size-4" />
                {t('terpasangApp')}
              </Button>
            ) : (
              <>
                <Button
                  className="panel-action"
                  variant={install.dapatPasang ? 'default' : 'outline'}
                  disabled={!install.dapatPasang}
                  onClick={() => {
                    jejakAksi('pasang');
                    void install.pasang();
                  }}
                >
                  <Download className="size-4" />
                  {install.dapatPasang ? t('instalApp') : t('instalChrome')}
                </Button>
                <Button className="panel-action" variant="outline" onClick={() => { jejakAksi('salin'); void install.salinAlamat(); }}>
                  {install.tersalin ? <Check className="size-4" /> : <Copy className="size-4" />}
                  {install.tersalin ? t('alamatTersalin') : `${t('salinAlamat')}: ${install.alamat}`}
                </Button>
                <input
                  className="panel-address"
                  readOnly
                  value={install.alamatPenuh}
                  onFocus={e => e.currentTarget.select()}
                  aria-label={t('alamatPasang')}
                />
                {install.gagalSalin && (
                  <p className="panel-hint">
                    {t('gagalSalin')}
                  </p>
                )}
                <ol className="panel-steps">
                  {install.langkah.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ol>
                {install.webview && (
                  <p className="panel-hint">
                    {t('webviewHint')}
                  </p>
                )}
                {!install.webview && !install.dapatPasang && (
                  <p className="panel-hint">
                    {t('chromeHint')}
                  </p>
                )}
              </>
            )}
            <Button className="panel-action" variant="outline" onClick={() => { jejakAksi('layar_penuh'); void fullscreen.ubah(); }}>
              {fullscreen.aktif ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
              {fullscreen.aktif ? t('keluarPenuh') : t('layarPenuh')}
            </Button>
          </section>
        </div>

        <div className="panel-foot" style={{ borderColor: `${glow}33` }}>
          <span className="size-2 rounded-full" style={{ backgroundColor: line, boxShadow: `0 0 8px ${glow}` }} />
          {t('paletAktif')}: {palet.name}
          <a className="panel-link" href="/portofolio.html" target="_blank" rel="noopener">
            {t('portofolioKarya')}
          </a>
          {adminAllowed && (
            <a className="panel-link" href="/ceopusat" rel="noopener">
              {t('bukaKonsol')}
            </a>
          )}
        </div>
      </aside>
    </>
  );
}
