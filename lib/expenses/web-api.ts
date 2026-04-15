import type { Expense } from "./types";

type ListResult =
  | { ok: true; expenses: Expense[] }
  | { ok: false; status: number; error: string };

type ExpenseResult =
  | { ok: true; expense: Expense }
  | { ok: false; status: number; error: string };

type OkResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const j = (await res.json()) as { error?: string };
    if (j.error) return j.error;
  } catch {
    /* ignore */
  }
  return fallback;
}

export async function fetchExpensesFromApi(): Promise<ListResult> {
  const res = await fetch("/api/expenses", {
    method: "GET",
    cache: "no-store",
    credentials: "same-origin",
  });

  if (res.status === 401) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: await readError(res, `Could not load expenses (${res.status}).`),
    };
  }

  const data = (await res.json()) as { expenses?: Expense[] };
  return { ok: true, expenses: data.expenses ?? [] };
}

export async function createExpenseViaApi(
  body: Omit<Expense, "id">,
): Promise<ExpenseResult> {
  const res = await fetch("/api/expenses", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: body.amount,
      category: body.category,
      note: body.note,
      date: body.date,
    }),
  });

  if (res.status === 401) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: await readError(res, `Could not save expense (${res.status}).`),
    };
  }

  const data = (await res.json()) as { expense?: Expense };
  if (!data.expense) {
    return { ok: false, status: 500, error: "Invalid response from server." };
  }
  return { ok: true, expense: data.expense };
}

export async function deleteExpenseViaApi(id: string): Promise<OkResult> {
  const res = await fetch(`/api/expenses/${encodeURIComponent(id)}`, {
    method: "DELETE",
    cache: "no-store",
    credentials: "same-origin",
  });

  if (res.status === 401) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: await readError(res, `Could not delete (${res.status}).`),
    };
  }

  return { ok: true };
}

export async function bulkInsertExpensesViaApi(
  rows: Omit<Expense, "id">[],
): Promise<ListResult> {
  const res = await fetch("/api/expenses/bulk", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rows: rows.map((r) => ({
        amount: r.amount,
        category: r.category,
        note: r.note,
        date: r.date,
      })),
    }),
  });

  if (res.status === 401) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: await readError(res, `Bulk save failed (${res.status}).`),
    };
  }

  const data = (await res.json()) as { expenses?: Expense[] };
  return { ok: true, expenses: data.expenses ?? [] };
}
