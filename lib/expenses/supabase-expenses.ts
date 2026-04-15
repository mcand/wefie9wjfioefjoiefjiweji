import type { SupabaseClient } from "@supabase/supabase-js";
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
} from "./types";

export type ExpenseRow = {
  id: string;
  user_id: string;
  amount: string | number;
  category: string;
  note: string;
  expense_date: string;
  created_at?: string;
};

function normalizeCategory(raw: string): ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(raw)
    ? (raw as ExpenseCategory)
    : "Other";
}

export function rowToExpense(row: ExpenseRow): Expense {
  const amt =
    typeof row.amount === "number"
      ? row.amount
      : Number.parseFloat(String(row.amount));
  return {
    id: row.id,
    amount: Number.isFinite(amt) ? amt : 0,
    category: normalizeCategory(row.category),
    note: row.note ?? "",
    date: row.expense_date,
  };
}

export async function fetchExpensesForUser(
  supabase: SupabaseClient,
): Promise<{ data: Expense[]; error: Error | null }> {
  const { data, error } = await supabase
    .from("expenses")
    .select("id,user_id,amount,category,note,expense_date,created_at")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) return { data: [], error: new Error(error.message) };
  const expenses = (data ?? []).map((r) => rowToExpense(r as ExpenseRow));
  return { data: expenses, error: null };
}

export async function insertExpenseForUser(
  supabase: SupabaseClient,
  userId: string,
  draft: Omit<Expense, "id">,
): Promise<{ expense: Expense | null; error: Error | null }> {
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      user_id: userId,
      amount: draft.amount,
      category: draft.category,
      note: draft.note,
      expense_date: draft.date,
    })
    .select("id,user_id,amount,category,note,expense_date,created_at")
    .single();

  if (error || !data) {
    return {
      expense: null,
      error: new Error(error?.message ?? "Could not save expense."),
    };
  }
  return { expense: rowToExpense(data as ExpenseRow), error: null };
}

export async function deleteExpenseForUser(
  supabase: SupabaseClient,
  id: string,
): Promise<{ error: Error | null }> {
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: new Error(error.message) };
  return { error: null };
}

export async function insertExpensesBulk(
  supabase: SupabaseClient,
  userId: string,
  items: Expense[],
): Promise<{ error: Error | null }> {
  if (items.length === 0) return { error: null };
  const rows = items.map((e) => ({
    user_id: userId,
    amount: e.amount,
    category: e.category,
    note: e.note,
    expense_date: e.date,
  }));
  const { error } = await supabase.from("expenses").insert(rows);
  if (error) return { error: new Error(error.message) };
  return { error: null };
}
