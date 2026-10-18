import { createBrowserClient } from '@supabase/ssr';

/**
 * Creates a Supabase client configured for Client Components ("use client").
 * Runs in the browser and handles user authentication state, real-time listeners, etc.
 */
export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
