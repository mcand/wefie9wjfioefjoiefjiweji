import type { Expense } from "./types";

export function totalAmount(expenses: Expense[]): number {
  return expenses.reduce((s, e) => s + e.amount, 0);
}

/** Calendar-day keys in local time, for rolling windows shown in the UI. */
function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Spending total per day for the last `n` local calendar days (oldest → newest). */
export function dailyTotalsLastNDaysLocal(
  expenses: Expense[],
  n: number,
): number[] {
  const m = new Map<string, number>();
  for (const e of expenses) {
    const day = e.date.slice(0, 10);
    m.set(day, (m.get(day) ?? 0) + e.amount);
  }
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    out.push(m.get(localDayKey(d)) ?? 0);
  }
  return out;
}

export function totalByCategory(
  expenses: Expense[],
): Record<string, number> {
  const m: Record<string, number> = {};
  for (const e of expenses) {
    m[e.category] = (m[e.category] ?? 0) + e.amount;
  }
  return m;
}

/** ISO date yyyy-mm-dd → total for that day (sorted ascending). */
export function totalsByDay(expenses: Expense[]): { day: string; total: number }[] {
  const m = new Map<string, number>();
  for (const e of expenses) {
    const day = e.date.slice(0, 10);
    m.set(day, (m.get(day) ?? 0) + e.amount);
  }
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, total]) => ({ day, total }));
}

export type SpendingSummary = {
  total: number;
  count: number;
  byCategory: Record<string, number>;
  byDay: { day: string; total: number }[];
  largest: { amount: number; category: string; note: string; date: string } | null;
  last7Total: number;
  prev7Total: number;
};

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function buildSpendingSummary(expenses: Expense[]): SpendingSummary {
  const total = totalAmount(expenses);
  const byCategory = totalByCategory(expenses);
  const byDay = totalsByDay(expenses);

  let largest: SpendingSummary["largest"] = null;
  for (const e of expenses) {
    if (!largest || e.amount > largest.amount) {
      largest = {
        amount: e.amount,
        category: e.category,
        note: e.note,
        date: e.date,
      };
    }
  }

  const now = new Date();
  const today = startOfUtcDay(now).getTime();
  const msDay = 86_400_000;
  let last7Total = 0;
  let prev7Total = 0;

  for (const e of expenses) {
    const t = startOfUtcDay(new Date(e.date)).getTime();
    const diffDays = Math.floor((today - t) / msDay);
    if (diffDays >= 0 && diffDays < 7) last7Total += e.amount;
    if (diffDays >= 7 && diffDays < 14) prev7Total += e.amount;
  }

  return {
    total,
    count: expenses.length,
    byCategory,
    byDay,
    largest,
    last7Total,
    prev7Total,
  };
}
