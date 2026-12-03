import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { bacaFx, bacaPerangkat, pasangFx, tingkatFx } from '@/lib/perangkat';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const baca = (jalur: string) => readFileSync(join(AKAR, jalur), 'utf8');

describe('tangga kualitas render', () => {
  it('mesin yang tidak melaporkan apa pun tetap memakai tangga penuh', () => {
    /* Safari dan Firefox menutupi `deviceMemory`; menebak "lemah" dari ketiadaan sinyal
       akan merampas tampilan dari desktop terbaru. */
    expect(tingkatFx({})).toBe('penuh');
    expect(tingkatFx({ memori: undefined, inti: undefined, jaringan: undefined })).toBe('penuh');
    expect(tingkatFx({ memori: 0, inti: 0 })).toBe('penuh');
    expect(tingkatFx({ memori: Number.NaN, inti: -4 })).toBe('penuh');
  });

  it('satu sinyal lemah saja sudah menjatuhkan tangga', () => {
    expect(tingkatFx({ memori: 4 })).toBe('hemat');
    expect(tingkatFx({ jaringan: '3g' })).toBe('hemat');
    expect(tingkatFx({ gerakDiredam: true })).toBe('hemat');
    expect(tingkatFx({ memori: 2 })).toBe('minimal');
    expect(tingkatFx({ inti: 2 })).toBe('minimal');
    expect(tingkatFx({ jaringan: '2g' })).toBe('minimal');
    expect(tingkatFx({ jaringan: 'slow-2g' })).toBe('minimal');
  });

  it('empat inti laptop modern tidak ikut dihukum', () => {
    /* `hardwareConcurrency` 4 itu umum di mesin yang sangat sanggup; yang dijatuhi
       tangga hanyalah mesin dua inti, dan RAM tetap lewat `deviceMemory`. */
    expect(tingkatFx({ inti: 4, memori: 8, jaringan: '4g' })).toBe('penuh');
    expect(tingkatFx({ inti: 3, memori: 8 })).toBe('penuh');
    expect(tingkatFx({ inti: 8 })).toBe('penuh');
  });

  it('tangga paling lemah menang, bukan yang terakhir diperiksa', () => {
    expect(tingkatFx({ memori: 16, inti: 2, jaringan: '4g' })).toBe('minimal');
    expect(tingkatFx({ memori: 1, inti: 16, jaringan: '4g', gerakDiredam: true })).toBe('minimal');
    expect(tingkatFx({ memori: 8, inti: 8, jaringan: '2g' })).toBe('minimal');
  });

  it('nama jaringan dibaca tanpa peduli huruf besarnya', () => {
    expect(tingkatFx({ jaringan: 'Slow-2G' })).toBe('minimal');
    expect(tingkatFx({ jaringan: '3G' })).toBe('hemat');
    /* Nilai asing (peramban yang mengarang labelnya sendiri) tidak boleh menjatuhkan tangga. */
    expect(tingkatFx({ jaringan: '5g' })).toBe('penuh');
  });

  it('di luar peramban hanya sinyal yang benar-benar ada yang dibaca', () => {
    /* Vitest berjalan di lingkungan node: tanpa guard, `window.matchMedia` dan
       penulisan `dataset` di bawah ini akan melempar saat modul hanya diimpor. */
    expect(typeof document).toBe('undefined');
    const sinyal = bacaPerangkat();
    expect(sinyal.memori, 'node tidak melaporkan deviceMemory').toBeUndefined();
    expect(sinyal.jaringan, 'node tidak punya Network Information API').toBeUndefined();
    expect(sinyal.gerakDiredam, 'tanpa matchMedia gerakan dianggap utuh').toBe(false);
    expect(['penuh', 'hemat', 'minimal']).toContain(pasangFx());
    expect(bacaFx()).toBe('penuh');
  });

  it('ketiga lembar gaya memilih atribut yang sama dan hanya melepas hiasan', () => {
    for (const jalur of ['src/styles.css', 'src/portofolio.css', 'src/admin/shell.css']) {
      const css = baca(jalur);
      expect(css, jalur).toContain("[data-fx='hemat']");
      expect(css, jalur).toContain("[data-fx='minimal']");
      expect(css, jalur).toContain('backdrop-filter: none');
    }
  });

  it('kanvas koridor berhenti total pada tangga paling lemah', () => {
    const koridor = baca('src/components/PerspectiveCorridor.tsx');
    expect(koridor).toContain("import { bacaFx } from '@/lib/perangkat'");
    expect(koridor).toContain("const sekaliSaja = tingkat === 'minimal'");
    /* Jalur diam harus keluar sebelum loop apa pun dipasang. */
    expect(koridor.indexOf('if (sekaliSaja)')).toBeLessThan(koridor.indexOf('observer.observe(canvas)'));
    expect(koridor).toContain('const bayangan = ketat ? 0');
  });

  it('titik masuk memasangnya sebelum render pertama', () => {
    const utama = baca('src/main.tsx');
    expect(utama.indexOf('pasangFx()')).toBeGreaterThan(-1);
    expect(utama.indexOf('pasangFx()')).toBeLessThan(utama.indexOf('ruteKonsol(location.pathname)'));
    const portofolio = baca('src/portofolio.ts');
    expect(portofolio).toContain('pasangFx()');
  });

  it('modul tidak menyentuh berkas rahasia atau membaca daya baterai', () => {
    const sumber = baca('src/lib/perangkat.ts');
    expect(sumber).not.toMatch(/\.env/i);
    expect(sumber).not.toContain('getBattery');
    expect(sumber).not.toMatch(/import\.meta\.env/);
  });
});
