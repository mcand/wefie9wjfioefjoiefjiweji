"use client";

import { useEffect, useState } from "react";

export type ChartTheme = {
  foreground: string;
  muted: string;
  border: string;
  chart: [string, string, string, string, string];
};

const FALLBACK: ChartTheme = {
  foreground: "oklch(0.145 0 0)",
  muted: "oklch(0.556 0 0)",
  border: "oklch(0.922 0 0)",
  chart: [
    "oklch(0.87 0 0)",
    "oklch(0.556 0 0)",
    "oklch(0.439 0 0)",
    "oklch(0.371 0 0)",
    "oklch(0.269 0 0)",
  ],
};

function readTheme(): ChartTheme {
  if (typeof document === "undefined") return FALLBACK;
  const root = getComputedStyle(document.documentElement);
  const fg = root.getPropertyValue("--foreground").trim() || FALLBACK.foreground;
  const muted =
    root.getPropertyValue("--muted-foreground").trim() || FALLBACK.muted;
  const border = root.getPropertyValue("--border").trim() || FALLBACK.border;
  const chart = [
    root.getPropertyValue("--chart-1").trim() || FALLBACK.chart[0],
    root.getPropertyValue("--chart-2").trim() || FALLBACK.chart[1],
    root.getPropertyValue("--chart-3").trim() || FALLBACK.chart[2],
    root.getPropertyValue("--chart-4").trim() || FALLBACK.chart[3],
    root.getPropertyValue("--chart-5").trim() || FALLBACK.chart[4],
  ] as ChartTheme["chart"];
  return { foreground: fg, muted, border, chart };
}

export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(FALLBACK);

  useEffect(() => {
    const apply = () => setTheme(readTheme());
    queueMicrotask(apply);
    const obs = new MutationObserver(apply);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  return theme;
}
