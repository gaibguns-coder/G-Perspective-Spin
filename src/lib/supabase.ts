import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && anonKey);

export const NOT_CONFIGURED_MESSAGE = isConfigured
  ? ''
  : 'Backend G-Perspective-Spin belum disambungkan. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di berkas .env, lalu jalankan ulang dev server.';

/**
 * Alamat + kunci anonim sebagai teks biasa. Dipakai penangkap kunjungan
 * (`src/lib/jejak.ts`, `fetch` telanjang) supaya modul itu tidak perlu mengimpor
 * klien ini. Saat konfigurasi belum ada, keduanya kosong dan penangkap diam.
 */
export const SUPABASE_URL = isConfigured ? (url ?? '') : '';
export const SUPABASE_ANON_KEY = isConfigured ? (anonKey ?? '') : '';

export const supabase: SupabaseClient = createClient(
  url ?? 'http://localhost:54321',
  anonKey ?? 'g-perspective-spin-unconfigured',
  { auth: { persistSession: true, autoRefreshToken: true } },
);
