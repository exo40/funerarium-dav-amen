import { SUPABASE_URL, SUPABASE_KEY } from './env';
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    SUPABASE_URL,
    SUPABASE_KEY,
  );
}
