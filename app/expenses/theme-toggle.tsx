"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "ledger-theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const initial = stored !== "light";
    document.documentElement.classList.toggle("dark", initial);
    queueMicrotask(() => {
      setDark(initial);
      setReady(true);
    });
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    setDark(next);
    localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
  };

  if (!ready) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className="shrink-0 rounded-xl border-border bg-background dark:border-white/10 dark:bg-white/[0.06] dark:backdrop-blur-md"
        disabled
        aria-hidden
      >
        <Sun className="opacity-40" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      className="shrink-0 rounded-xl border-border bg-background transition-colors hover:bg-muted dark:border-white/10 dark:bg-white/[0.06] dark:backdrop-blur-md dark:hover:bg-white/[0.1]"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
