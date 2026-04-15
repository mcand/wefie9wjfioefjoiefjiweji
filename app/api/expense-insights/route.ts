import { NextResponse } from "next/server";
import { buildSpendingSummary } from "@/lib/expenses/stats";
import { getHeuristicInsights } from "@/lib/expenses/heuristic-insights";
import { fetchOpenAiExpenseInsights } from "@/lib/expenses/openai-insights";
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
} from "@/lib/expenses/types";

export const runtime = "nodejs";

type Body = { expenses?: unknown };

function normalizeCategory(raw: string): ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(raw)
    ? (raw as ExpenseCategory)
    : "Other";
}

function normalizeExpenses(raw: unknown): Expense[] | null {
  if (!Array.isArray(raw)) return null;
  const out: Expense[] = [];
  for (const item of raw.slice(0, 500)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id.trim() : "";
    const amount =
      typeof o.amount === "number" ? o.amount : Number.parseFloat(String(o.amount));
    const note =
      typeof o.note === "string" ? o.note.slice(0, 500) : String(o.note ?? "").slice(0, 500);
    const dateRaw =
      typeof o.date === "string" ? o.date.trim() : String(o.date ?? "").trim();
    const catRaw =
      typeof o.category === "string" ? o.category.trim() : "Other";

    if (!id || !Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}/.test(dateRaw)) continue;

    out.push({
      id,
      amount,
      category: normalizeCategory(catRaw),
      note,
      date: dateRaw,
    });
  }
  return out;
}

/**
 * POST /api/expense-insights
 * Body: `{ "expenses": Expense[] }` (browser-local entries; capped server-side).
 * Returns `{ "source": "openai" | "heuristic", "insights": string[] }`.
 * OpenAI runs when `OPENAI_API_KEY` is set; otherwise heuristic insights only.
 */
export async function POST(request: Request) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const expenses = normalizeExpenses(body.expenses);
  if (!expenses) {
    return NextResponse.json(
      { error: "Expected an array `expenses`." },
      { status: 400 },
    );
  }

  const summary = buildSpendingSummary(expenses);
  const heuristic = getHeuristicInsights(summary);

  let openai: string[] | null = null;
  try {
    openai = await fetchOpenAiExpenseInsights(expenses);
  } catch {
    openai = null;
  }

  if (openai && openai.length > 0) {
    return NextResponse.json({ source: "openai" as const, insights: openai });
  }

  return NextResponse.json({
    source: "heuristic" as const,
    insights: heuristic,
  });
}
