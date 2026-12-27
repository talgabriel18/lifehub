import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const configurat = /^https?:\/\//.test(url || '') && !!key;
export const supabase = createClient(
  configurat ? url : 'https://placeholder.supabase.co',
  key || 'placeholder'
);
