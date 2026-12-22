import { createClient } from '@supabase/supabase-js';

// Next.js fetch'i varsayılan cache'ler; Supabase sorguları her zaman taze olsun.
const noStoreFetch = (url, options = {}) => fetch(url, { ...options, cache: 'no-store' });

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { global: { fetch: noStoreFetch }, auth: { persistSession: false } }
);
