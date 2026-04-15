import type { SpendingSummary } from "./stats";

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

/**
 * Deterministic, privacy-friendly insights derived from aggregates only.
 */
export function getHeuristicInsights(summary: SpendingSummary): string[] {
  const out: string[] = [];

  if (summary.count === 0) {
    return [
      "Add expenses as you go—charts and insights will appear automatically.",
      "Tip: log small purchases too; patterns often hide in everyday spend.",
    ];
  }

  const { total, byCategory, largest, last7Total, prev7Total } = summary;

  const sortedCats = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const [topCat, topAmt] = sortedCats[0] ?? ["", 0];
  const topPct = pct(topAmt, total);
  if (topCat && topPct >= 40) {
    out.push(
      `${topCat} is ${topPct}% of your tracked spend—worth a quick budget check if that feels high.`,
    );
  }

  if (largest && largest.amount > 0 && total > 0) {
    const lp = pct(largest.amount, total);
    if (lp >= 25) {
      out.push(
        `Your largest entry (${largest.category}, ${largest.amount.toFixed(2)}) is about ${lp}% of the total—one-off or recurring?`,
      );
    }
  }

  if (prev7Total > 0) {
    const change = ((last7Total - prev7Total) / prev7Total) * 100;
    if (change > 15) {
      out.push(
        `Last 7 days are roughly ${Math.round(change)}% higher than the week before—see if a category spiked.`,
      );
    } else if (change < -15) {
      out.push(
        `Last 7 days are about ${Math.round(-change)}% lower than the prior week—nice if intentional.`,
      );
    }
  } else if (last7Total > 0 && summary.count >= 3) {
    out.push(
      "Most activity is recent—once you have two full weeks, week-over-week trends will sharpen.",
    );
  }

  if (sortedCats.length >= 4) {
    out.push(
      "Spend is spread across several categories—good signal for where to trim vs. invest.",
    );
  }

  if (out.length < 2) {
    out.push(
      "Keep logging: more entries improve category charts and trend detection.",
    );
  }

  return out.slice(0, 6);
}
