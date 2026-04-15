import type { Metadata } from "next";
import {
  getSupabaseAnonKey,
  getSupabaseUrl,
} from "@/lib/supabase/config";
import { ExpenseDashboard } from "../expenses/expense-dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your expense ledger, KPIs, and charts.",
};

export default function DashboardPage() {
  const url = getSupabaseUrl() ?? "";
  const key = getSupabaseAnonKey() ?? "";

  return (
    <ExpenseDashboard
      supabaseBootstrap={url && key ? { url, key } : undefined}
    />
  );
}
