import Link from "next/link";
import { ArrowRight, BarChart3, Lock, Shield } from "lucide-react";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ledger",
  description:
    "Expense tracking with charts and optional AI insights. Sign in to sync with Supabase.",
};

export default function LandingPage() {
  const cloud = isSupabaseConfigured();

  return (
    <div className="ledger-canvas relative min-h-screen">
      <div
        className="pointer-events-none fixed inset-0 -z-10 ledger-atmosphere"
        aria-hidden
      />

      <header className="border-b border-border/60 bg-background/40 backdrop-blur-md dark:bg-transparent">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Ledger
          </span>
          {cloud ? (
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "rounded-lg")}
            >
              Sign in
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "rounded-lg")}
            >
              Open app
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="ledger-panel max-w-2xl border-0 p-8 sm:p-10 dark:shadow-none">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Spending clarity
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Know where your money goes
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            Log expenses, see trends with Chart.js, and optionally run AI
            summaries. {cloud ? "Your data syncs to your Supabase project." : "Runs locally in your browser—add Supabase when you are ready to sync."}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {cloud ? (
              <>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "inline-flex rounded-xl px-6",
                  )}
                >
                  Sign in
                  <ArrowRight data-icon="inline-end" className="size-4" />
                </Link>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "inline-flex rounded-xl border-border px-6",
                  )}
                >
                  Create account
                </Link>
              </>
            ) : (
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "inline-flex rounded-xl px-6",
                )}
              >
                Open Ledger
                <ArrowRight data-icon="inline-end" className="size-4" />
              </Link>
            )}
          </div>

          <ul className="mt-12 grid gap-6 sm:grid-cols-3">
            <li className="flex gap-3">
              <BarChart3 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="text-sm font-medium text-foreground">Charts</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Doughnut, line, and bar views built on Chart.js.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {cloud ? "Your project" : "Local-first"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {cloud
                    ? "Row-level security keeps each user’s rows private."
                    : "Data stays on this device until you connect Supabase."}
                </p>
              </div>
            </li>
            <li className="flex gap-3 sm:col-span-1">
              <Shield className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="text-sm font-medium text-foreground">Insights</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Optional OpenAI-backed tips, with a built-in fallback.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
