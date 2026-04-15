import "server-only";

import { buildSpendingSummary } from "./stats";
import type { Expense } from "./types";

function openAiChatCompletionsUrl(): string {
  const raw = (
    process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  return `${raw}/chat/completions`;
}

type OpenAiInsightPayload = { insights?: unknown };

function parseInsightsJson(text: string): string[] | null {
  const trimmed = text.trim();
  let obj: OpenAiInsightPayload;
  try {
    obj = JSON.parse(trimmed) as OpenAiInsightPayload;
  } catch {
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    if (!fence) return null;
    try {
      obj = JSON.parse(fence[1].trim()) as OpenAiInsightPayload;
    } catch {
      return null;
    }
  }
  if (!Array.isArray(obj.insights)) return null;
  return obj.insights
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((s) => s.trim())
    .slice(0, 8);
}

/**
 * Uses OpenAI when `OPENAI_API_KEY` is set. Returns null when unset or on failure.
 */
export async function fetchOpenAiExpenseInsights(
  expenses: Expense[],
): Promise<string[] | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const capped = expenses.slice(-120);
  const summary = buildSpendingSummary(capped);
  const payload = {
    totalsOnly: {
      total: summary.total,
      count: summary.count,
      byCategory: summary.byCategory,
      last7Total: summary.last7Total,
      prev7Total: summary.prev7Total,
      largest: summary.largest,
    },
  };

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const system =
    "You help people understand personal spending from aggregate statistics only. " +
    "Do not invent transactions. Be concise and actionable. Respond with JSON only.";

  const user = `From this spending summary (no raw line items), return ONLY valid JSON: {"insights": string[]}
with 4-6 short bullets. Focus on patterns, one follow-up question, and one practical next step. No markdown.

SUMMARY:
${JSON.stringify(payload)}`;

  const res = await fetch(openAiChatCompletionsUrl(), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_completion_tokens: 600,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!res.ok) return null;

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) return null;

  return parseInsightsJson(text);
}
