/**
 * Russian and Kazakh write numbers the same way: 12 500,5. Done by hand because
 * the phone's JavaScript engine does not carry locale data on every Android.
 */
export function formatNumber(n: number, digits = 0, fixed = false): string {
  const [whole, part = ""] = Math.abs(n).toFixed(digits).split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+$)/g, "\u00a0") : whole;
  const tail = fixed ? part : part.replace(/0+$/, "");
  const zero = !/[1-9]/.test(whole + tail);
  return (n < 0 && !zero ? "−" : "") + grouped + (tail ? `,${tail}` : "");
}

const two = (n: number) => String(n).padStart(2, "0");
export function formatDate(at: number): string {
  const d = new Date(at);
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** 1 литр, 2 литра, 5 литров; for a fraction the form is the same as for 2. */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  if (!Number.isInteger(n)) return few;
  const tens = Math.abs(n) % 100;
  const last = tens % 10;
  if (tens > 10 && tens < 20) return many;
  return last === 1 ? one : last > 1 && last < 5 ? few : many;
}
