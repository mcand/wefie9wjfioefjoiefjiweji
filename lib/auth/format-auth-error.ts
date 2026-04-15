/** Map common Supabase Auth errors to clearer copy for the UI. */
export function formatAuthErrorMessage(raw: string): string {
  const lower = raw.toLowerCase();
  if (
    lower.includes("rate limit") ||
    lower.includes("email rate") ||
    lower.includes("too many requests") ||
    raw.includes("over_email_send_rate_limit")
  ) {
    return [
      "Supabase is temporarily blocking auth emails for this project (built-in mailer has a small hourly limit).",
      "Options: wait up to an hour; in the dashboard turn off Authentication → Providers → Email → “Confirm email” while you develop; or add Custom SMTP (e.g. Resend) under Authentication → SMTP Settings.",
    ].join(" ");
  }
  return raw;
}
