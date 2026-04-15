/**
 * Normalize email for Supabase Auth (trim, Unicode NFKC, strip invisible chars).
 * GoTrue rejects some visually valid addresses if they contain odd whitespace or Unicode.
 */
export function normalizeAuthEmail(raw: string): string {
  return raw
    .trim()
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim()
    .toLowerCase();
}
