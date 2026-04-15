import { NextResponse } from "next/server";
import { deleteExpenseForUser } from "@/lib/expenses/supabase-expenses";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSupabaseAndUserForDatabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "private, no-store" } as const;

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured on the server." },
      { status: 503 },
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const auth = await getSupabaseAndUserForDatabase();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: 401 });
  }

  const { error } = await deleteExpenseForUser(auth.supabase, id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { headers: noStore });
}
