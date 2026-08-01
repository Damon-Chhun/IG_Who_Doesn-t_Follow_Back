/**
 * `false` covers both "unavailable" (§7.8 — no `clipboard.writeText`, e.g. HTTP
 * or an older Safari) and "denied" (a permissions prompt the user rejected).
 * Either way the caller's job is the same: fall back to a selectable textarea.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
