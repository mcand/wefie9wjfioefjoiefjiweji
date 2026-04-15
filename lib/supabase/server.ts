import {
  createClient as createSupabaseJsClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import {
  getSupabaseAnonKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "./config";

export async function createClient() {
  if (!isSupabaseConfigured()) {
    throw new Error("Missing Supabase environment variables.");
  }

  const cookieStore = await cookies();

  return createServerClient(getSupabaseUrl()!, getSupabaseAnonKey()!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, headers) {
        void headers; /* response headers only apply in middleware / route handlers */
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          /* Server Component — cannot always set cookies; middleware refreshes session */
        }
      },
    },
  });
}

/**
 * SSR auth client + a PostgREST client that always sends the user's access token.
 * Fixes RLS insert/select failures when the cookie-backed client does not attach JWT to `.from()` calls.
 */
export async function getSupabaseAndUserForDatabase(): Promise<
  | { ok: true; supabase: SupabaseClient; user: User }
  | { ok: false; message: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const ssr = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await ssr.auth.getUser();

  if (userErr || !user) {
    return { ok: false, message: "Unauthorized" };
  }

  const {
    data: { session },
  } = await ssr.auth.getSession();

  if (!session?.access_token) {
    return {
      ok: false,
      message: "No access token in session. Sign out and sign in again.",
    };
  }

  const supabase = createSupabaseJsClient(
    getSupabaseUrl()!,
    getSupabaseAnonKey()!,
    {
      global: {
        headers: { Authorization: `Bearer ${session.access_token}` },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );

  return { ok: true, supabase, user };
}
