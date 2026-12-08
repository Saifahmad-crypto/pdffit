/**
 * Parse a human page-range string like "1-3, 5, 8" into sorted, unique 1-based
 * page numbers. Returns `null` when the input is empty or invalid for the
 * given page count.
 */
export function parsePageRange(input: string, total: number): number[] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const pages = new Set<number>();
  for (const part of trimmed.split(',')) {
    const chunk = part.trim();
    if (!chunk) continue;
    const match = chunk.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) return null;
    const from = Number(match[1]);
    const to = match[2] ? Number(match[2]) : from;
    if (from < 1 || to > total || from > to) return null;
    for (let page = from; page <= to; page++) pages.add(page);
  }
  return pages.size ? [...pages].sort((a, b) => a - b) : null;
}

/** Compact display form for a page list, e.g. [1,2,3,5] -> "1-3, 5". */
export function formatPageRange(pages: number[]): string {
  if (!pages.length) return '';
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (const page of sorted.slice(1)) {
    if (page === prev + 1) {
      prev = page;
      continue;
    }
    parts.push(start === prev ? String(start) : `${start}-${prev}`);
    start = prev = page;
  }
  parts.push(start === prev ? String(start) : `${start}-${prev}`);
  return parts.join(', ');
}
