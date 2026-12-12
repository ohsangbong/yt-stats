// Korean compact numbers: 1.8억, 3,450만, 12.3만, 9,870.
export function compact(n) {
  const abs = Math.abs(n);
  if (abs >= 1e8) return `${trim(n / 1e8, abs >= 1e9 ? 0 : 1)}억`;
  if (abs >= 1e4) return `${trim(n / 1e4, abs >= 1e6 ? 0 : 1).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}만`;
  return Math.round(n).toLocaleString("ko-KR");
}
const trim = (x, d) => x.toFixed(d).replace(/\.0$/, "");

export const full = (n) => Math.round(n).toLocaleString("ko-KR");
export const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
export const signed = (n, f = compact) => `${n >= 0 ? "+" : "−"}${f(Math.abs(n))}`;
