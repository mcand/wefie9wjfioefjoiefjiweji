"use client";

import type { User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAuthErrorMessage } from "@/lib/auth/format-auth-error";
import { normalizeAuthEmail } from "@/lib/auth/normalize-email";
import { createClient } from "@/lib/supabase/client";

type Props = {
  user: User | null;
  /** After password sign-in (and router refresh). */
  afterSignInRedirect?: string;
  /** `next` passed to `/auth/callback` after email confirmation. */
  authCallbackNext?: string;
};

export function AuthCard({
  user,
  afterSignInRedirect = "/dashboard",
  authCallbackNext = "/dashboard",
}: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const signIn = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setMessage(null);
      setBusy(true);
      try {
        const supabase = createClient();
        const normalizedEmail = normalizeAuthEmail(email);
        const { error: err } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (err) {
          setError(formatAuthErrorMessage(err.message));
          return;
        }
        setPassword("");
        router.push(afterSignInRedirect);
        router.refresh();
      } finally {
        setBusy(false);
      }
    },
    [afterSignInRedirect, email, password, router],
  );

  const signUp = useCallback(async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const next = encodeURIComponent(authCallbackNext);
      const normalizedEmail = normalizeAuthEmail(email);
      const { error: err } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=${next}`,
        },
      });
      if (err) {
        setError(formatAuthErrorMessage(err.message));
        return;
      }
      setMessage(
        "Check your email to confirm your account, then sign in here.",
      );
    } finally {
      setBusy(false);
    }
  }, [authCallbackNext, email, password]);

  const signOut = useCallback(async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }, [router]);

  if (user) {
    return (
      <Card className="ledger-panel border-0 shadow-none dark:shadow-none">
        <CardHeader className="border-b border-border px-4 py-3 sm:px-5">
          <CardTitle className="text-sm font-semibold">Account</CardTitle>
          <CardDescription className="text-xs">
            Signed in as {user.email}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 py-3 sm:px-5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            disabled={busy}
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="ledger-panel border-0 shadow-none dark:shadow-none">
      <CardHeader className="border-b border-border px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">Sign in</CardTitle>
        <CardDescription className="text-xs">
          Use the email and password for your Ledger account. Password must be
          at least 6 characters.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-4 py-3 sm:px-5">
        <form onSubmit={(e) => void signIn(e)} className="space-y-3">
          <div className="grid gap-1.5">
            <label htmlFor="auth-email" className="text-xs font-medium">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              className="ledger-input h-10 text-sm"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="auth-password" className="text-xs font-medium">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              className="ledger-input h-10 text-sm"
              required
              minLength={6}
            />
          </div>
          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="text-xs text-muted-foreground" role="status">
              {message}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              className="rounded-lg"
              disabled={busy}
            >
              Sign in
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={busy}
              onClick={() => void signUp()}
            >
              Create account
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
