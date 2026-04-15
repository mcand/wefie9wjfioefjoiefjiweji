"use client";

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { useMemo } from "react";
import { totalByCategory } from "@/lib/expenses/stats";
import type { Expense } from "@/lib/expenses/types";
import { useChartTheme } from "./use-chart-theme";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Filler,
);

type Props = {
  expenses: Expense[];
};

function PanelHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-5">
      <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
        {title}
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
    </div>
  );
}

export function ExpenseCharts({ expenses }: Props) {
  const theme = useChartTheme();

  const categoryData = useMemo(() => {
    const totals = totalByCategory(expenses);
    const labels = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
    const data = labels.map((k) => totals[k]);
    const backgroundColor = labels.map(
      (_, i) => theme.chart[i % theme.chart.length],
    );
    return { labels, data, backgroundColor };
  }, [expenses, theme.chart]);

  const trendData = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of expenses) {
      const day = e.date.slice(0, 10);
      m.set(day, (m.get(day) ?? 0) + e.amount);
    }
    const labels = [...m.keys()].sort((a, b) => a.localeCompare(b)).slice(-14);
    const data = labels.map((d) => m.get(d) ?? 0);
    return { labels, data };
  }, [expenses]);

  const baseOptions: ChartOptions<"doughnut"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "64%",
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: theme.muted,
            boxWidth: 8,
            boxHeight: 8,
            padding: 16,
            usePointStyle: true,
            pointStyle: "circle",
            font: { size: 11, family: "inherit" },
          },
        },
        tooltip: {
          backgroundColor: "oklch(0.22 0.02 260 / 0.94)",
          titleColor: "oklch(0.97 0.01 85)",
          bodyColor: "oklch(0.93 0.01 85)",
          cornerRadius: 10,
          padding: 12,
          callbacks: {
            label(ctx) {
              const v = ctx.parsed;
              const n = typeof v === "number" ? v : 0;
              return `${ctx.label}: ${n.toFixed(2)}`;
            },
          },
        },
      },
    }),
    [theme.muted],
  );

  const lineOptions: ChartOptions<"line"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: "index" },
      scales: {
        x: {
          ticks: { color: theme.muted, maxRotation: 0, font: { size: 10 } },
          grid: { color: theme.border, drawBorder: false },
          border: { display: false },
        },
        y: {
          ticks: { color: theme.muted, font: { size: 10 } },
          grid: { color: theme.border },
          beginAtZero: true,
          border: { display: false },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "oklch(0.22 0.02 260 / 0.94)",
          cornerRadius: 10,
          padding: 12,
          callbacks: {
            label(ctx) {
              const n = ctx.parsed.y;
              return `Total: ${typeof n === "number" ? n.toFixed(2) : n}`;
            },
          },
        },
      },
    }),
    [theme.border, theme.muted],
  );

  const barOptions: ChartOptions<"bar"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      scales: {
        x: {
          ticks: { color: theme.muted, font: { size: 10 } },
          grid: { color: theme.border, drawBorder: false },
          beginAtZero: true,
          border: { display: false },
        },
        y: {
          ticks: { color: theme.muted, font: { size: 10 } },
          grid: { display: false },
          border: { display: false },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "oklch(0.22 0.02 260 / 0.94)",
          cornerRadius: 10,
          padding: 12,
          callbacks: {
            label(ctx) {
              const n = ctx.parsed.x;
              return `${typeof n === "number" ? n.toFixed(2) : n}`;
            },
          },
        },
      },
    }),
    [theme.border, theme.muted],
  );

  if (expenses.length === 0) {
    return (
      <div className="ledger-panel flex min-h-[260px] flex-col items-center justify-center px-8 py-12 text-center">
        <p className="text-[15px] font-semibold text-foreground">
          Charts unlock with data
        </p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Add transactions to see category mix, daily cadence, and ranked
          totals.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="ledger-panel p-6">
        <PanelHeader
          title="Category mix"
          subtitle="Share of spend by category"
        />
        <div className="h-[248px]">
          <Doughnut
            data={{
              labels: categoryData.labels,
              datasets: [
                {
                  data: categoryData.data,
                  backgroundColor: categoryData.backgroundColor,
                  borderWidth: 0,
                  hoverOffset: 5,
                },
              ],
            }}
            options={baseOptions}
          />
        </div>
      </div>

      <div className="ledger-panel p-6">
        <PanelHeader
          title="Daily cadence"
          subtitle="Last 14 days of recorded spend"
        />
        <div className="h-[248px]">
          <Line
            data={{
              labels: trendData.labels,
              datasets: [
                {
                  label: "Spend",
                  data: trendData.data,
                  borderColor: theme.chart[0],
                  backgroundColor: `${theme.chart[0]}26`,
                  tension: 0.4,
                  fill: true,
                  pointRadius: 0,
                  pointHoverRadius: 5,
                  borderWidth: 2,
                },
              ],
            }}
            options={lineOptions}
          />
        </div>
      </div>

      <div className="ledger-panel p-6 lg:col-span-2">
        <PanelHeader
          title="Category ranking"
          subtitle="Horizontal comparison of totals"
        />
        <div className="h-[min(320px,52vh)]">
          <Bar
            data={{
              labels: categoryData.labels,
              datasets: [
                {
                  label: "Amount",
                  data: categoryData.data,
                  backgroundColor: categoryData.backgroundColor,
                  borderRadius: 8,
                  borderSkipped: false,
                },
              ],
            }}
            options={barOptions}
          />
        </div>
      </div>
    </div>
  );
}
