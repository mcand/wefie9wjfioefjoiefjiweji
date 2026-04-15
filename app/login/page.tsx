import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  getSupabaseAnonKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or create a Ledger account.",
};

type Props = {
  searchParams: Promise<{ next?: string; auth?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  if (!isSupabaseConfigured()) {
    redirect("/dashboard");
  }

  const sp = await searchParams;
  const url = getSupabaseUrl() ?? "";
  const key = getSupabaseAnonKey() ?? "";

  return (
    <div className="ledger-canvas relative min-h-screen">
      <div
        className="pointer-events-none fixed inset-0 -z-10 ledger-atmosphere"
        aria-hidden
      />

      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <p className="mb-6 text-center">
          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-foreground hover:underline"
          >
            ← Ledger
          </Link>
        </p>

        <LoginClient
          supabaseBootstrap={url && key ? { url, key } : undefined}
          nextPath={sp.next}
          authError={sp.auth === "error"}
        />
      </div>
    </div>
  );
}
