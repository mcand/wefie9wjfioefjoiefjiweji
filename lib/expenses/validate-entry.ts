import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
} from "./types";

export type ExpenseFieldErrors = Partial<{
  amount: string;
  date: string;
  note: string;
  category: string;
}>;

const MAX_AMOUNT = 99_999_999.99;
const MIN_DATE = new Date("1990-01-01T12:00:00");
const MAX_NOTE_LEN = 500;

function parseAmount(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (normalized === "") return null;
  const n = Number.parseFloat(normalized);
  if (!Number.isFinite(n)) return null;
  return n;
}

function isValidCategory(c: string): c is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(c);
}

export type ValidatedExpenseDraft = Omit<Expense, "id">;

/**
 * Client-side validation for the “new expense” form.
 */
export function validateExpenseEntry(input: {
  amountRaw: string;
  dateRaw: string;
  noteRaw: string;
  categoryRaw: string;
}):
  | { ok: true; value: ValidatedExpenseDraft }
  | { ok: false; errors: ExpenseFieldErrors } {
  const errors: ExpenseFieldErrors = {};

  const amount = parseAmount(input.amountRaw);
  if (amount === null) {
    errors.amount = "Enter a valid amount.";
  } else if (amount <= 0) {
    errors.amount = "Amount must be greater than zero.";
  } else if (amount > MAX_AMOUNT) {
    errors.amount = `Amount cannot exceed ${MAX_AMOUNT.toLocaleString(undefined, { maximumFractionDigits: 0 })}.`;
  }

  const dateStr = input.dateRaw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    errors.date = "Choose a valid date.";
  } else {
    const d = new Date(`${dateStr}T12:00:00`);
    if (Number.isNaN(d.getTime())) {
      errors.date = "Choose a valid date.";
    } else if (d < MIN_DATE) {
      errors.date = "Date cannot be before 1990.";
    } else {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      const maxAhead = new Date(today);
      maxAhead.setDate(maxAhead.getDate() + 1);
      if (d > maxAhead) {
        errors.date = "Date cannot be more than one day in the future.";
      }
    }
  }

  const note = input.noteRaw.trim();
  if (note.length > MAX_NOTE_LEN) {
    errors.note = `Note must be ${MAX_NOTE_LEN} characters or fewer.`;
  }

  if (!isValidCategory(input.categoryRaw)) {
    errors.category = "Pick a category from the list.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      amount: Math.round(amount! * 100) / 100,
      category: input.categoryRaw as ExpenseCategory,
      note: note.slice(0, MAX_NOTE_LEN),
      date: dateStr,
    },
  };
}
