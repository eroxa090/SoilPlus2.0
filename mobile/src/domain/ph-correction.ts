/**
 * The board keeps its own calibration and can only be changed by cable. This is
 * a second one on top, kept in the phone: what the app showed in two buffers.
 */
export type PhCorrection = { shownAt7: number; shownAt4: number };

/** Buffers are 3 pH apart. If the probe sees less than half of that, it is dirty or broken, not off. */
export function isUsable({ shownAt7, shownAt4 }: PhCorrection): boolean {
  const seen = shownAt7 - shownAt4;
  return seen >= 1.5 && seen <= 4.5;
}

export function correctPh(shown: number, c: PhCorrection | null): number {
  // 0 and 14 are where a dead sensor lands. Correcting them would dress a fault up as a reading.
  if (!c || !isUsable(c) || shown <= 0 || shown >= 14) return shown;
  const ph = 7 + ((shown - c.shownAt7) * 3) / (c.shownAt7 - c.shownAt4);
  return Math.round(Math.min(14, Math.max(0, ph)) * 100) / 100;
}
