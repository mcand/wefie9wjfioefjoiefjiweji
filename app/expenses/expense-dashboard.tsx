"use client";

import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import {
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  ListOrdered,
  PlusCircle,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  buildSpendingSummary,
  dailyTotalsLastNDaysLocal,
  totalAmount,
} from "@/lib/expenses/stats";
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
} from "@/lib/expenses/types";
import {
  type ExpenseFieldErrors,
  validateExpenseEntry,
} from "@/lib/expenses/validate-entry";
import {
  bulkInsertExpensesViaApi,
  createExpenseViaApi,
  deleteExpenseViaApi,
  fetchExpensesFromApi,
} from "@/lib/expenses/web-api";
import {
  isSupabaseConfigured,
  setSupabaseRuntimeConfig,
} from "@/lib/supabase/config";
import {
  getSupabaseTableEditorUrl,
  getSupabaseTableEditorUrlForApiUrl,
} from "@/lib/supabase/dashboard-url";
import { createClient } from "@/lib/supabase/client";
import { AuthCard } from "./auth-card";
import { ExpenseCharts } from "./expense-charts";
import { Sparkline } from "./sparkline";
import { ThemeToggle } from "./theme-toggle";

const STORAGE_KEY = "ledger-expenses-v1";

const NAV = [
  { href: "#overview", label: "Overview", icon: LayoutDashboard },
  { href: "#activity", label: "Activity", icon: ListOrdered },
  { href: "#analytics", label: "Analytics", icon: BarChart3 },
  { href: "#insights", label: "Insights", icon: Sparkles },
] as const;

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function loadFromStorage(): Expense[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is Expense =>
        !!x &&
        typeof x === "object" &&
        typeof (x as Expense).id === "string" &&
        typeof (x as Expense).amount === "number",
    );
  } catch {
    return [];
  }
}

const DEMO_EXPENSES: Expense[] = [
  {
    id: "demo-1",
    amount: 42.5,
    category: "Food",
    note: "Groceries",
    date: isoDaysAgo(0),
  },
  {
    id: "demo-2",
    amount: 18,
    category: "Transport",
    note: "Transit pass",
    date: isoDaysAgo(1),
  },
  {
    id: "demo-3",
    amount: 120,
    category: "Utilities",
    note: "Power bill",
    date: isoDaysAgo(3),
  },
  {
    id: "demo-4",
    amount: 64,
    category: "Entertainment",
    note: "Concert tickets",
    date: isoDaysAgo(5),
  },
  {
    id: "demo-5",
    amount: 28.2,
    category: "Food",
    note: "Café",
    date: isoDaysAgo(6),
  },
];

type InsightResponse = {
  source: "openai" | "heuristic";
  insights: string[];
};

function KpiStat({
  title,
  value,
  hint,
  children,
  className,
  large,
}: {
  title: string;
  value: string;
  hint?: string;
  children?: React.ReactNode;
  className?: string;
  large?: boolean;
}) {
  return (
    <div
      className={cn(
        "ledger-panel flex flex-col justify-between p-6 transition-shadow duration-200 hover:shadow-[0_4px_24px_-8px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_0_0_1px_oklch(1_0_0/0.06)]",
        large && "sm:p-8",
        className,
      )}
    >
      <div>
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <p
          className={cn(
            "ledger-stat-value mt-3 tracking-tight text-foreground",
            large ? "text-3xl font-semibold sm:text-[2.15rem]" : "text-2xl font-semibold sm:text-3xl",
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-2 max-w-[32ch] text-sm leading-snug text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
      {children ? <div className="mt-5 min-h-[2.25rem]">{children}</div> : null}
    </div>
  );
}

type ExpenseDashboardProps = {
  /** Injected from the server so Supabase works even if NEXT_PUBLIC_* was absent at build time. */
  supabaseBootstrap?: { url: string; key: string };
};

type CloudSaveVerify =
  | { kind: "row"; id: string }
  | { kind: "bulk"; count: number };

export function ExpenseDashboard({
  supabaseBootstrap,
}: ExpenseDashboardProps) {
  useLayoutEffect(() => {
    if (supabaseBootstrap?.url && supabaseBootstrap.key) {
      setSupabaseRuntimeConfig(supabaseBootstrap.url, supabaseBootstrap.key);
    }
  }, [supabaseBootstrap?.url, supabaseBootstrap?.key]);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Food");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayIsoDate);
  const [insights, setInsights] = useState<InsightResponse | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ExpenseFieldErrors>({});
  const [user, setUser] = useState<User | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudSyncLoading, setCloudSyncLoading] = useState(false);
  const [cloudSaveVerify, setCloudSaveVerify] = useState<CloudSaveVerify | null>(
    null,
  );

  const supabaseTableEditorUrl =
    getSupabaseTableEditorUrlForApiUrl(supabaseBootstrap?.url ?? "") ??
    getSupabaseTableEditorUrl();

  useEffect(() => {
    if (!cloudSaveVerify) return;
    const t = window.setTimeout(() => setCloudSaveVerify(null), 12_000);
    return () => window.clearTimeout(t);
  }, [cloudSaveVerify]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setExpenses(loadFromStorage());
      setHydrated(true);
      return;
    }

    const supabase = createClient();
    void supabase.auth.getUser().then(({ data: { user: u } }) => {
      setUser(u);
      setHydrated(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;
    if (user) return;
    setExpenses(loadFromStorage());
  }, [hydrated, user]);

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured() || !user?.id) return;

    let cancelled = false;
    setSyncError(null);
    setCloudSyncLoading(true);

    void (async () => {
      try {
        const list = await fetchExpensesFromApi();
        if (cancelled) return;
        if (!list.ok) {
          setSyncError(
            list.status === 401
              ? "Session expired or cookies missing. Sign out, sign in again, then refresh."
              : list.error,
          );
          return;
        }

        const data = list.expenses;

        if (data.length === 0) {
          const local = loadFromStorage();
          if (local.length > 0) {
            const bulk = await bulkInsertExpensesViaApi(
              local.map(({ amount, category, note, date }) => ({
                amount,
                category,
                note,
                date,
              })),
            );
            if (cancelled) return;
            if (!bulk.ok) {
              setSyncError(bulk.error);
              return;
            }
            localStorage.removeItem(STORAGE_KEY);
            if (!cancelled) setExpenses(bulk.expenses);
            return;
          }
        }

        if (!cancelled) setExpenses(data);
      } finally {
        if (!cancelled) setCloudSyncLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      setCloudSyncLoading(false);
    };
  }, [hydrated, user?.id]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    if (user && isSupabaseConfigured()) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  }, [expenses, hydrated, user]);

  const total = useMemo(() => totalAmount(expenses), [expenses]);
  const summary = useMemo(() => buildSpendingSummary(expenses), [expenses]);
  const sparkWeek = useMemo(
    () => dailyTotalsLastNDaysLocal(expenses, 7),
    [expenses],
  );

  const topCategory = useMemo(() => {
    const entries = Object.entries(summary.byCategory);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0]!;
  }, [summary.byCategory]);

  const weekDeltaPct = useMemo(() => {
    if (summary.prev7Total <= 0) return null;
    return Math.round(
      ((summary.last7Total - summary.prev7Total) / summary.prev7Total) * 100,
    );
  }, [summary.last7Total, summary.prev7Total]);

  const avgTicket =
    expenses.length > 0 ? total / expenses.length : 0;

  const headerDate = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    [],
  );

  const clearFieldError = useCallback((key: keyof ExpenseFieldErrors) => {
    setFieldErrors((prev) => {
      if (prev[key] === undefined) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const addExpense = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const result = validateExpenseEntry({
        amountRaw: amount,
        dateRaw: date,
        noteRaw: note,
        categoryRaw: category,
      });
      if (!result.ok) {
        setFieldErrors(result.errors);
        return;
      }
      setFieldErrors({});
      setSyncError(null);
      setCloudSaveVerify(null);

      if (user && isSupabaseConfigured()) {
        const created = await createExpenseViaApi(result.value);
        if (!created.ok) {
          setSyncError(created.error);
          return;
        }
        setCloudSaveVerify({ kind: "row", id: created.expense.id });
        setExpenses((prev) => [created.expense, ...prev]);
      } else {
        const entry: Expense = {
          id: crypto.randomUUID(),
          ...result.value,
        };
        setExpenses((prev) => [entry, ...prev]);
      }
      setAmount("");
      setNote("");
    },
    [amount, category, date, note, user],
  );

  const remove = useCallback(
    async (id: string) => {
      if (user && isSupabaseConfigured()) {
        setSyncError(null);
        const del = await deleteExpenseViaApi(id);
        if (!del.ok) {
          setSyncError(del.error);
          return;
        }
      }
      setExpenses((prev) => prev.filter((x) => x.id !== id));
    },
    [user],
  );

  const loadDemo = useCallback(async () => {
    if (user && isSupabaseConfigured()) {
      setSyncError(null);
      setCloudSaveVerify(null);
      const bulk = await bulkInsertExpensesViaApi(
        DEMO_EXPENSES.map(({ amount, category, note, date }) => ({
          amount,
          category,
          note,
          date,
        })),
      );
      if (!bulk.ok) {
        setSyncError(bulk.error);
        return;
      }
      setCloudSaveVerify({ kind: "bulk", count: DEMO_EXPENSES.length });
      setExpenses(bulk.expenses);
      return;
    }
    setExpenses((prev) => {
      const ids = new Set(prev.map((p) => p.id));
      const merged = [...DEMO_EXPENSES.filter((d) => !ids.has(d.id)), ...prev];
      return merged;
    });
  }, [user]);

  const refreshInsights = useCallback(async () => {
    setInsightError(null);
    setInsightLoading(true);
    try {
      const res = await fetch("/api/expense-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expenses }),
      });
      const data = (await res.json()) as InsightResponse & { error?: string };
      if (!res.ok) {
        setInsightError(data.error ?? "Could not load insights.");
        setInsights(null);
        return;
      }
      if (!Array.isArray(data.insights)) {
        setInsightError("Unexpected response.");
        setInsights(null);
        return;
      }
      setInsights({
        source: data.source === "openai" ? "openai" : "heuristic",
        insights: data.insights,
      });
    } catch {
      setInsightError("Network error while fetching insights.");
      setInsights(null);
    } finally {
      setInsightLoading(false);
    }
  }, [expenses]);

  if (!hydrated) {
    return (
      <div className="ledger-canvas relative flex min-h-screen items-center justify-center px-6">
        <div
          className="pointer-events-none absolute inset-0 ledger-atmosphere"
          aria-hidden
        />
        <div className="ledger-panel relative max-w-sm space-y-4 p-8 text-center">
          <div className="mx-auto h-1.5 w-20 animate-pulse rounded-full bg-primary/25" />
          <p className="text-sm text-muted-foreground">Loading workspace…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ledger-canvas min-h-full">
      <div
        className="pointer-events-none fixed inset-0 -z-10 ledger-atmosphere"
        aria-hidden
      />

      <div className="flex min-h-screen">
        <aside className="ledger-glass-rail sticky top-0 hidden h-screen w-[240px] shrink-0 flex flex-col border-r border-border bg-sidebar py-7 lg:flex dark:bg-transparent">
          <div className="px-6">
            <Link
              href="/"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              Ledger
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Expense control
            </p>
          </div>
          <nav
            className="mt-10 flex flex-col gap-0.5 px-3"
            aria-label="Sections"
          >
            {NAV.map(({ href, label, icon: Icon }) => (
              <a
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:hover:bg-white/[0.07] dark:hover:text-foreground"
              >
                <Icon className="size-[18px] shrink-0 stroke-[1.75]" aria-hidden />
                {label}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-4 px-3 pb-4">
            {isSupabaseConfigured() ? <AuthCard user={user} /> : null}
            <p className="px-3 text-xs leading-relaxed text-muted-foreground">
              {isSupabaseConfigured()
                ? "Signed in · Data in Supabase · Optional AI"
                : "Local data · Chart.js · Optional AI"}
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col bg-background/40 dark:bg-transparent">
          <header className="ledger-shell-header">
            <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="min-w-0 lg:hidden">
                <Link href="/" className="text-base font-semibold tracking-tight">
                  Ledger
                </Link>
              </div>
              <div className="hidden min-w-0 flex-1 lg:block">
                <p className="text-xs text-muted-foreground">Today</p>
                <p className="truncate text-sm font-semibold text-foreground">
                  {headerDate}
                </p>
              </div>
              <ThemeToggle />
            </div>

            <div className="flex gap-2 overflow-x-auto px-4 pb-3 pt-0 lg:hidden">
              {NAV.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  className="ledger-glass-chip shrink-0 rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground dark:bg-transparent dark:hover:bg-white/[0.08]"
                >
                  {label}
                </a>
              ))}
            </div>
          </header>

          {isSupabaseConfigured() ? (
            <div className="border-b border-border px-4 py-3 lg:hidden">
              <AuthCard user={user} />
            </div>
          ) : null}

          {syncError ? (
            <div
              className="border-b border-destructive/35 bg-destructive/10 px-4 py-2.5 text-center text-sm text-destructive"
              role="alert"
            >
              {syncError}
            </div>
          ) : null}

          <main className="flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <div className="mx-auto max-w-[1200px] space-y-12">
              <section
                id="overview"
                className="scroll-mt-28 space-y-8 lg:scroll-mt-24"
              >
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.65rem]">
                    Overview
                  </h1>
                  <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                    Live totals and rhythm for what you have logged—nothing
                    leaves this device until you run analysis.
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-12">
                  <KpiStat
                    className="lg:col-span-5"
                    large
                    title="Total spend"
                    value={total.toLocaleString(undefined, {
                      style: "currency",
                      currency: "USD",
                    })}
                    hint="Lifetime sum in this browser."
                  >
                    <Sparkline
                      values={sparkWeek}
                      accentClassName="text-primary"
                    />
                  </KpiStat>

                  <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                    <KpiStat
                      title="Transactions"
                      value={String(expenses.length)}
                      hint={
                        expenses.length > 0
                          ? `Average ${avgTicket.toLocaleString(undefined, {
                              style: "currency",
                              currency: "USD",
                              maximumFractionDigits: 0,
                            })} per line.`
                          : "Add entries to see averages."
                      }
                    />

                    <KpiStat
                      title="Last 7 days"
                      value={summary.last7Total.toLocaleString(undefined, {
                        style: "currency",
                        currency: "USD",
                      })}
                      hint={
                        weekDeltaPct === null
                          ? "Week-over-week needs older history."
                          : `Vs prior week.`
                      }
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {weekDeltaPct === null ? (
                          <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                            —
                          </span>
                        ) : weekDeltaPct > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-primary/12 px-2 py-1 text-xs font-semibold text-primary">
                            <TrendingUp className="size-3.5" />
                            +{weekDeltaPct}%
                          </span>
                        ) : weekDeltaPct < 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-destructive/12 px-2 py-1 text-xs font-semibold text-destructive">
                            <TrendingDown className="size-3.5" />
                            {weekDeltaPct}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                            Flat
                          </span>
                        )}
                      </div>
                    </KpiStat>

                    <KpiStat
                      className="sm:col-span-2"
                      title="Top category"
                      value={
                        topCategory
                          ? topCategory[0]
                          : expenses.length
                            ? "—"
                            : "—"
                      }
                      hint={
                        topCategory
                          ? `${topCategory[1].toLocaleString(undefined, {
                              style: "currency",
                              currency: "USD",
                            })} in that category.`
                          : "Your strongest category will surface here."
                      }
                    />
                  </div>
                </div>
              </section>

              <section
                id="activity"
                className="scroll-mt-28 space-y-8 lg:scroll-mt-24"
              >
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Activity
                  </h2>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    Log spend and scan the ledger in one pass.
                  </p>
                </div>

                <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
                  <Card className="ledger-panel border-0 shadow-none lg:col-span-2 dark:shadow-none">
                    <CardHeader className="border-b border-border px-6 pb-4 pt-6">
                      <CardTitle className="text-base font-semibold">
                        New entry
                      </CardTitle>
                      <CardDescription className="text-[13px]">
                        {user && isSupabaseConfigured()
                          ? "Saved to your Supabase account when signed in."
                          : "Saved in local storage on this device."}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 pb-6 pt-5">
                      <form
                        onSubmit={(e) => void addExpense(e)}
                        className="flex flex-col gap-5"
                        noValidate
                      >
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="grid gap-2">
                            <label
                              htmlFor="amount"
                              className="text-sm font-medium text-foreground"
                            >
                              Amount (USD)
                            </label>
                            <input
                              id="amount"
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder="0.00"
                              value={amount}
                              onChange={(ev) => {
                                setAmount(ev.target.value);
                                clearFieldError("amount");
                              }}
                              aria-invalid={fieldErrors.amount ? true : undefined}
                              aria-describedby={
                                fieldErrors.amount ? "amount-error" : undefined
                              }
                              className={cn(
                                "ledger-input",
                                fieldErrors.amount &&
                                  "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25",
                              )}
                            />
                            {fieldErrors.amount ? (
                              <p
                                id="amount-error"
                                className="text-xs text-destructive"
                                role="alert"
                              >
                                {fieldErrors.amount}
                              </p>
                            ) : null}
                          </div>
                          <div className="grid gap-2">
                            <label
                              htmlFor="date"
                              className="text-sm font-medium text-foreground"
                            >
                              Date
                            </label>
                            <input
                              id="date"
                              type="date"
                              value={date}
                              onChange={(ev) => {
                                setDate(ev.target.value);
                                clearFieldError("date");
                              }}
                              aria-invalid={fieldErrors.date ? true : undefined}
                              aria-describedby={
                                fieldErrors.date ? "date-error" : undefined
                              }
                              className={cn(
                                "ledger-input",
                                fieldErrors.date &&
                                  "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25",
                              )}
                            />
                            {fieldErrors.date ? (
                              <p
                                id="date-error"
                                className="text-xs text-destructive"
                                role="alert"
                              >
                                {fieldErrors.date}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="grid gap-2">
                          <label
                            htmlFor="category"
                            className="text-sm font-medium text-foreground"
                          >
                            Category
                          </label>
                          <select
                            id="category"
                            value={category}
                            onChange={(ev) => {
                              setCategory(ev.target.value as ExpenseCategory);
                              clearFieldError("category");
                            }}
                            aria-invalid={
                              fieldErrors.category ? true : undefined
                            }
                            aria-describedby={
                              fieldErrors.category ? "category-error" : undefined
                            }
                            className={cn(
                              "ledger-input",
                              fieldErrors.category &&
                                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25",
                            )}
                          >
                            {EXPENSE_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          {fieldErrors.category ? (
                            <p
                              id="category-error"
                              className="text-xs text-destructive"
                              role="alert"
                            >
                              {fieldErrors.category}
                            </p>
                          ) : null}
                        </div>
                        <div className="grid gap-2">
                          <label
                            htmlFor="note"
                            className="text-sm font-medium text-foreground"
                          >
                            Note{" "}
                            <span className="font-normal text-muted-foreground">
                              (optional, max 500)
                            </span>
                          </label>
                          <input
                            id="note"
                            autoComplete="off"
                            placeholder="Merchant or memo"
                            value={note}
                            onChange={(ev) => {
                              setNote(ev.target.value);
                              clearFieldError("note");
                            }}
                            aria-invalid={fieldErrors.note ? true : undefined}
                            aria-describedby={
                              fieldErrors.note ? "note-error" : undefined
                            }
                            className={cn(
                              "ledger-input",
                              fieldErrors.note &&
                                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25",
                            )}
                          />
                          {fieldErrors.note ? (
                            <p
                              id="note-error"
                              className="text-xs text-destructive"
                              role="alert"
                            >
                              {fieldErrors.note}
                            </p>
                          ) : null}
                        </div>
                        {cloudSaveVerify &&
                        user &&
                        isSupabaseConfigured() ? (
                          <div
                            className="rounded-xl border border-primary/30 bg-primary/8 px-4 py-3 text-sm dark:bg-primary/10"
                            role="status"
                            aria-live="polite"
                          >
                            <p className="font-medium text-primary">
                              {cloudSaveVerify.kind === "row"
                                ? "Stored in Supabase"
                                : `Stored ${cloudSaveVerify.count} demo rows in Supabase`}
                            </p>
                            {cloudSaveVerify.kind === "row" ? (
                              <p className="mt-1.5 break-all font-mono text-xs text-muted-foreground">
                                Row id: {cloudSaveVerify.id}
                              </p>
                            ) : null}
                            {supabaseTableEditorUrl ? (
                              <a
                                href={supabaseTableEditorUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                              >
                                Open <code className="rounded bg-muted/80 px-1 py-px text-[11px]">expenses</code> in Table Editor
                                <ExternalLink className="size-3.5" aria-hidden />
                              </a>
                            ) : (
                              <p className="mt-2 text-xs text-muted-foreground">
                                In the dashboard: Table Editor →{" "}
                                <code className="rounded bg-muted/80 px-1 py-px text-[11px]">
                                  expenses
                                </code>{" "}
                                — confirm this id appears after refresh.
                              </p>
                            )}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap gap-3 pt-1">
                          <Button
                            type="submit"
                            size="lg"
                            className="rounded-xl px-5"
                          >
                            <PlusCircle data-icon="inline-start" />
                            Add transaction
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            className="rounded-xl border-border px-5"
                            onClick={() => void loadDemo()}
                          >
                            Demo data
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>

                  <Card className="ledger-panel overflow-hidden border-0 shadow-none lg:col-span-3 dark:shadow-none">
                    <CardHeader className="border-b border-border px-6 pb-4 pt-6">
                      <CardTitle className="text-base font-semibold">
                        Ledger
                      </CardTitle>
                      <CardDescription className="text-[13px]">
                        Newest first · {expenses.length}{" "}
                        {expenses.length === 1 ? "row" : "rows"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="max-h-[min(520px,55vh)] overflow-auto p-0">
                      {expenses.length === 0 ? (
                        <p className="px-6 py-16 text-center text-sm leading-relaxed text-muted-foreground">
                          {cloudSyncLoading &&
                          isSupabaseConfigured() &&
                          user ? (
                            <>Loading your ledger from the cloud…</>
                          ) : (
                            <>
                              No transactions yet. Add one or use demo data.
                            </>
                          )}
                        </p>
                      ) : (
                        <table className="w-full min-w-[320px] text-left text-sm">
                          <thead className="ledger-table-head sticky top-0 z-10 border-b border-border bg-muted/50 backdrop-blur-sm dark:bg-transparent">
                            <tr className="text-xs font-medium text-muted-foreground">
                              <th className="px-5 py-3 font-medium">Date</th>
                              <th className="px-5 py-3 font-medium">Category</th>
                              <th className="px-5 py-3 font-medium">Note</th>
                              <th className="px-5 py-3 text-right font-medium">
                                Amount
                              </th>
                              <th className="w-11 px-2 py-3" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/70">
                            {expenses.map((row) => (
                              <tr
                                key={row.id}
                                className="transition-colors hover:bg-muted/40"
                              >
                                <td className="ledger-stat-value px-5 py-3 text-[13px] text-muted-foreground">
                                  {row.date.slice(0, 10)}
                                </td>
                                <td className="px-5 py-3 text-[13px] font-medium text-foreground">
                                  {row.category}
                                </td>
                                <td className="max-w-[220px] truncate px-5 py-3 text-[13px] text-muted-foreground">
                                  {row.note || "—"}
                                </td>
                                <td className="ledger-stat-value px-5 py-3 text-right text-[13px] font-semibold text-foreground">
                                  {row.amount.toLocaleString(undefined, {
                                    style: "currency",
                                    currency: "USD",
                                  })}
                                </td>
                                <td className="px-2 py-3">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    aria-label={`Remove expense ${row.note || row.category}`}
                                    onClick={() => void remove(row.id)}
                                  >
                                    <Trash2 />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </section>

              <section
                id="analytics"
                className="scroll-mt-28 space-y-6 lg:scroll-mt-24"
              >
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Analytics
                  </h2>
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    Distribution, cadence, and comparison—powered by Chart.js.
                  </p>
                </div>
                <ExpenseCharts expenses={expenses} />
              </section>

              <section
                id="insights"
                className="scroll-mt-28 lg:scroll-mt-24"
              >
                <Card className="ledger-panel overflow-hidden border-l-[3px] border-l-primary shadow-none dark:shadow-none">
                  <CardHeader className="flex flex-col gap-4 border-b border-border px-6 pb-4 pt-6 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <CardTitle className="text-base font-semibold">
                        Insights
                      </CardTitle>
                      <CardDescription className="mt-1 text-[13px]">
                        {insights?.source === "openai"
                          ? "Generated with your OpenAI configuration."
                          : insights?.source === "heuristic"
                            ? "Rule-based read—no model call."
                            : "Run analysis on your current ledger."}
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      className="shrink-0 rounded-xl px-4"
                      onClick={() => void refreshInsights()}
                      disabled={insightLoading || expenses.length === 0}
                    >
                      <Sparkles data-icon="inline-start" />
                      {insightLoading ? "Working…" : "Run analysis"}
                    </Button>
                  </CardHeader>
                  <CardContent className="px-6 pb-6 pt-5">
                    {insightError ? (
                      <p className="text-sm text-destructive" role="alert">
                        {insightError}
                      </p>
                    ) : null}
                    {!insights && !insightError ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        Highlights concentration and momentum. Not financial
                        advice—use as a starting point for your own review.
                      </p>
                    ) : null}
                    {insights ? (
                      <ul className="space-y-4">
                        {insights.insights.map((line, i) => (
                          <li
                            key={i}
                            className="flex gap-3 text-sm leading-relaxed text-card-foreground"
                          >
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </CardContent>
                  <CardFooter className="border-t border-border bg-muted/30 px-6 py-4 dark:bg-muted/15">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Optional LLM: set{" "}
                      <code className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground/90">
                        OPENAI_API_KEY
                      </code>{" "}
                      and restart the dev server.
                    </p>
                  </CardFooter>
                </Card>
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
