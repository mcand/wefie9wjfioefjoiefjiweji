"use client";

import { useId } from "react";

type Props = {
  values: number[];
  className?: string;
  /** Stroke uses currentColor; set text-* on parent. */
  accentClassName?: string;
};

/**
 * Lightweight SVG sparkline for KPI cards (no chart library).
 */
export function Sparkline({ values, className, accentClassName }: Props) {
  const gradId = useId().replace(/:/g, "");
  const w = 120;
  const h = 36;
  const pad = 2;

  if (values.length < 2) {
    return (
      <div
        className={`flex h-9 w-full items-end justify-between gap-0.5 opacity-25 ${className ?? ""}`}
        aria-hidden
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="w-full max-w-[10px] flex-1 rounded-sm bg-current"
            style={{ height: `${20 + (i % 3) * 12}%` }}
          />
        ))}
      </div>
    );
  }

  const max = Math.max(...values, 1e-6);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  const linePointStrs = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * innerW;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const polylinePoints = linePointStrs.join(" ");
  const polygonPoints = `${pad},${h - pad} ${polylinePoints} ${w - pad},${h - pad}`;

  const lastY =
    pad +
    innerH -
    ((values[values.length - 1]! - min) / range) * innerH;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`h-9 w-full overflow-visible ${accentClassName ?? "text-primary"} ${className ?? ""}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon fill={`url(#${gradId})`} points={polygonPoints} opacity={0.95} />
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylinePoints}
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={w - pad}
        cy={lastY}
        r={3.5}
        className="fill-background stroke-current"
        strokeWidth={2}
      />
    </svg>
  );
}
