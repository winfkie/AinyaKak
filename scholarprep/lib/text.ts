export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function paragraphsOf(text: string): string[] {
  const blocks = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t]+/g, " ").trim())
    .filter((p) => p.length > 0);

  if (blocks.length > 1) return blocks;

  const lines = text
    .split(/\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return lines.length > 0 ? lines : [];
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trimEnd()}…`;
}

export function round(n: number): number {
  return Math.round(n);
}

export function countMatches(text: string, re: RegExp): number {
  const matches = text.match(re);
  return matches ? matches.length : 0;
}

export function titleCase(text: string): string {
  return text
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function nowIso(): string {
  return new Date().toISOString();
}
