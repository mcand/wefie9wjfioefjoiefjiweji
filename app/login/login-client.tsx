"use client";

import { useLayoutEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { AuthCard } from "@/app/expenses/auth-card";
import { setSupabaseRuntimeConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

type Props = {
  supabaseBootstrap?: { url: string; key: string };
  nextPath?: string;
  authError?: boolean;
};

function safeNext(raw: string | undefined): string {
  const n = raw?.trim() || "/dashboard";
  if (!n.startsWith("/") || n.startsWith("//")) return "/dashboard";
  return n;
}

export function LoginClient({
  supabaseBootstrap,
  nextPath,
  authError,
}: Props) {
  useLayoutEffect(() => {
    if (supabaseBootstrap?.url && supabaseBootstrap.key) {
      setSupabaseRuntimeConfig(supabaseBootstrap.url, supabaseBootstrap.key);
    }
  }, [supabaseBootstrap?.url, supabaseBootstrap?.key]);

  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data: { user: u } }) => {
      setUser(u);
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const next = safeNext(nextPath);

  if (!ready) {
    return (
      <div className="ledger-panel rounded-2xl border-0 p-8 text-center dark:shadow-none">
        <div className="mx-auto h-1.5 w-16 animate-pulse rounded-full bg-primary/25" />
        <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {authError ? (
        <p
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-center text-sm text-destructive"
          role="alert"
        >
          Email link expired or was invalid. Try signing in again.
        </p>
      ) : null}
      <AuthCard
        user={user}
        afterSignInRedirect={next}
        authCallbackNext={next}
      />
    </div>
  );
}
