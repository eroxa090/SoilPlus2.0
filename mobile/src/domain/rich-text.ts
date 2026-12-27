export type Part = { text: string; bold: boolean };
export type Line = { mark: string | null; parts: Part[] };

/** The little markdown a model puts into its answers: bold, lists, headings. The rest is taken as it is. */
export function richLines(source: string): Line[] {
  return source
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !/^([-*_])\1{2,}$/.test(l))
    .map((l) => {
      const heading = /^#{1,6}\s+(.*)$/.exec(l);
      if (heading) return { mark: null, parts: [{ text: plain(heading[1]).replace(/\*\*/g, ""), bold: true }] };
      const item = /^(?:[-*•]|(\d{1,2})[.)])\s+(.*)$/.exec(l);
      return { mark: item ? (item[1] ? `${item[1]}.` : "•") : null, parts: bold(item ? item[2] : l) };
    });
}

/** Drops the asterisks of *emphasis* but not those of 2 * 3. */
const plain = (s: string) => s.replace(/(^|[\s(«])\*(?![\s*])([^*]+?)\*(?=$|[\s.,;:!?)»])/g, "$1$2");

const bold = (s: string): Part[] =>
  s
    .split(/\*\*(.+?)\*\*/)
    .map((text, i) => ({ text: i % 2 ? text : plain(text), bold: i % 2 === 1 }))
    .filter((p) => p.text);
