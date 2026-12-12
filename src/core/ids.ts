// Stable ids for every record. randomUUID needs a secure context, which both
// localhost and GitHub Pages (https) are; the fallback covers anything else.
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
