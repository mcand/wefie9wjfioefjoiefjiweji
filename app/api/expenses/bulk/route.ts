import { NextResponse } from "next/server";
import {
  fetchExpensesForUser,
  insertExpensesBulk,
} from "@/lib/expenses/supabase-expenses";
import type { Expense } from "@/lib/expenses/types";
import { validateExpenseEntry } from "@/lib/expenses/validate-entry";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseAndUserForDatabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_BULK = 200;

const noStore = { "Cache-Control": "private, no-store" } as const;

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );
  }

  const auth = await getSupabaseAndUserForDatabase();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || !("rows" in body)) {
    return NextResponse.json(
      { error: "Expected { rows: [...] }" },
      { status: 400 },
    );
  }

  const rawRows = (body as { rows: unknown }).rows;
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return NextResponse.json(
      { error: "rows must be a non-empty array" },
      { status: 400 },
    );
  }

  if (rawRows.length > MAX_BULK) {
    return NextResponse.json(
      { error: `At most ${MAX_BULK} rows per request` },
      { status: 400 },
    );
  }

  const drafts: Omit<Expense, "id">[] = [];

  for (const row of rawRows) {
    if (!row || typeof row !== "object") {
      return NextResponse.json({ error: "Invalid row" }, { status: 400 });
    }
    const r = row as Record<string, unknown>;
    const v = validateExpenseEntry({
      amountRaw: String(r.amount ?? ""),
      dateRaw: String(r.date ?? ""),
      noteRaw: String(r.note ?? ""),
      categoryRaw: String(r.category ?? ""),
    });
    if (!v.ok) {
      return NextResponse.json(
        { error: "Validation failed", details: v.errors },
        { status: 422 },
      );
    }
    drafts.push(v.value);
  }

  const items: Expense[] = drafts.map((d) => ({
    id: crypto.randomUUID(),
    ...d,
  }));

  const { error: insErr } = await insertExpensesBulk(
    auth.supabase,
    auth.user.id,
    items,
  );
  if (insErr) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  const { data, error: fetchErr } = await fetchExpensesForUser(auth.supabase);
  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 500 });
  }

  return NextResponse.json({ expenses: data }, { headers: noStore });
}
