/**
 * The board keeps its own calibration and can only be changed by cable. This is
 * a second one on top, kept in the phone: what the app showed in two buffers.
 */
export type PhCorrection = { shownAt7: number; shownAt4: number };

/**
 * What is wrong with a pair of figures. Buffers are 3 pH apart: if the probe sees less than half of
 * that, it was not moved or cannot tell them apart (`same`). `off` is swapped buffers or a probe so
 * far out that a correction would only hide it.
 */
export function phProblem({ shownAt7, shownAt4 }: PhCorrection): "same" | "off" | null {
  const seen = shownAt7 - shownAt4;
  if (Math.abs(seen) < 1.5) return "same";
  return seen < 0 || seen > 4.5 || Math.abs(shownAt7 - 7) > 1.5 ? "off" : null;
}

export const isUsable = (c: PhCorrection) => phProblem(c) === null;

export function correctPh(shown: number, c: PhCorrection | null): number {
  // 0 and 14 are where a dead sensor lands. Correcting them would dress a fault up as a reading.
  if (!c || !isUsable(c) || shown <= 0 || shown >= 14) return shown;
  const ph = 7 + ((shown - c.shownAt7) * 3) / (c.shownAt7 - c.shownAt4);
  // and for the same reason a real reading must not be pushed onto them
  return Math.round(Math.min(13.99, Math.max(0.01, ph)) * 100) / 100;
}
