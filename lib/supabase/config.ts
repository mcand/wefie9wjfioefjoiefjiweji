/**
 * Optional overrides set from the server at runtime (see app/page.tsx).
 * Fixes static pages where NEXT_PUBLIC_* was missing at build time but present when the app runs.
 */
let runtimeUrl: string | undefined;
let runtimeAnonKey: string | undefined;

export function setSupabaseRuntimeConfig(url: string, key: string): void {
  const u = url.trim();
  const k = key.trim();
  if (u && k) {
    runtimeUrl = u;
    runtimeAnonKey = k;
  }
}

/**
 * Supabase project URL (browser + server).
 */
export function getSupabaseUrl(): string | undefined {
  const v = runtimeUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  return v || undefined;
}

/**
 * Public/anonymous key for browser and RLS-backed requests.
 * Supports legacy `anon` JWT and newer dashboard publishable keys.
 */
export function getSupabaseAnonKey(): string | undefined {
  const v =
    runtimeAnonKey ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  return v || undefined;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}
