import { NextResponse } from "next/server";
import {
  fetchExpensesForUser,
  insertExpenseForUser,
} from "@/lib/expenses/supabase-expenses";
import { validateExpenseEntry } from "@/lib/expenses/validate-entry";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseAndUserForDatabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "private, no-store" } as const;

export async function GET() {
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

  const { data, error } = await fetchExpensesForUser(auth.supabase);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expenses: data }, { headers: noStore });
}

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

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const o = body as Record<string, unknown>;
  const result = validateExpenseEntry({
    amountRaw: String(o.amount ?? ""),
    dateRaw: String(o.date ?? ""),
    noteRaw: String(o.note ?? ""),
    categoryRaw: String(o.category ?? ""),
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Validation failed", details: result.errors },
      { status: 422 },
    );
  }

  const { expense, error } = await insertExpenseForUser(
    auth.supabase,
    auth.user.id,
    result.value,
  );

  if (error || !expense) {
    return NextResponse.json(
      { error: error?.message ?? "Insert failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ expense }, { headers: noStore });
}
