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
