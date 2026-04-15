import { getSupabaseUrl } from "./config";

/** Extract project ref from `https://<ref>.supabase.co`. */
export function getSupabaseProjectRefFromUrl(url: string): string | null {
  try {
    const host = new URL(url).hostname;
    const m = /^([a-z0-9-]+)\.supabase\.co$/i.exec(host);
    return m?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Table Editor URL from a project API URL (`https://<ref>.supabase.co`). */
export function getSupabaseTableEditorUrlForApiUrl(apiUrl: string): string | null {
  const trimmed = apiUrl.trim();
  if (!trimmed) return null;
  const ref = getSupabaseProjectRefFromUrl(trimmed);
  if (!ref) return null;
  return `https://supabase.com/dashboard/project/${ref}/editor`;
}

/** Best-effort dashboard link using configured env / runtime URL. */
export function getSupabaseTableEditorUrl(): string | null {
  const url = getSupabaseUrl();
  if (!url) return null;
  return getSupabaseTableEditorUrlForApiUrl(url);
}
