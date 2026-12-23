/**
 * The score of the hero. The entrance runs on seconds, the rest on scroll progress 0..1; both
 * are pure functions, so the scene and the words over it always agree. Metres and degrees.
 * sx, sy shift the lens, as on a view camera: the subject moves aside, the verticals stay true.
 */
export type Shot = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number; focus: number; aperture: number; exposure: number; crown: number; door: number; reveal: number; wind: number; sx: number; sy: number };
type Key = [at: number, shot: Partial<Shot>];
type Vec3 = readonly [number, number, number];

const REST = {
  wide: { x: 0.1, y: 1.62, z: -7.2, yaw: 3.4, pitch: 7.6, roll: 0, fov: 38, focus: 15, aperture: 0.05, exposure: 0.46, crown: 1, door: 1, reveal: 1, wind: 0.5, sx: 0, sy: 0 },
  tall: { x: 0.5, y: 1.6, z: -6.4, yaw: 10.5, pitch: 9.6, roll: 0, fov: 50, focus: 16, aperture: 0.05, exposure: 0.46, crown: 1, door: 1, reveal: 1, wind: 0.5, sx: 0, sy: 0 },
} satisfies Record<string, Shot>;

/** Under the crown, the felt slides off, the head comes down, the doors part, out into the wind. */
const INTRO = (tall: boolean): Key[] => {
  const sx = tall ? 0 : 0.42, sy = tall ? -0.62 : -0.06;
  return [
    [0, { x: 0.05, y: 1.0, z: 0.5, yaw: -16, pitch: 84, roll: 0, fov: 54, focus: 2.2, aperture: 0.05, exposure: 0.95, crown: 0.06, door: 0, reveal: 0.2, wind: 0.12, sx, sy }],
    [1.9, { x: 0.02, y: 1.1, z: 0.62, yaw: -9, pitch: 76, roll: 4, fov: 53, crown: 0.92, door: 0, sx, sy, exposure: 0.8 }],
    [2.9, { x: 0, y: 1.25, z: 0.95, yaw: -3, pitch: 38, roll: 2, fov: 50, crown: 1, door: 0.05, focus: 3.4, sx, sy }],
    [3.9, { x: 0, y: 1.36, z: 0.7, yaw: 0, pitch: 6, roll: 0, fov: 46, door: 0.75, focus: 5, exposure: 0.85, reveal: 0.24, sx: tall ? 0 : 0.38, sy: tall ? -0.42 : -0.05 }],
    [5.3, { x: 0, y: 1.36, z: -1.7, yaw: 1, pitch: 2.5, fov: 43, door: 1, focus: 9, aperture: 0.05, exposure: 0.6, reveal: 0.285, sx: tall ? 0 : 0.34, sy: tall ? -0.24 : -0.08, wind: 0.25 }],
    [6.5, { x: 0.05, y: 1.4, z: -3.9, yaw: 2, pitch: 3.2, fov: 41, focus: 15, exposure: 0.5, reveal: 0.36, wind: 1, sx: tall ? 0 : 0.12, sy: tall ? -0.1 : 0 }],
    [8, { reveal: 0.6, wind: 0.95 }],
    [9.2, {}],
  ];
};
export const INTRO_SECONDS = 9.2;

/* ------------------------------------------------------- the ground, at true size */

export const isNarrow = (w: number, h: number) => w < 768 || w / h < 0.95;
/** Phone on its side, small landscape tablet: figures sit beside the probe. */
export const isLow = (w: number, h: number) => !isNarrow(w, h) && (w < 1000 || h < 520);

/** The planted view. ppu: pixels per 10 cm on the plane of the cut; cx, gy, hz: probe axis, ground line and horizon as shares of the screen. */
export function groundState(w: number, h: number) {
  if (isLow(w, h)) return { ppu: Math.min(0.6 * h, 0.27 * w), cx: 0.25, gy: 0.44, hz: 0.33 };
  return isNarrow(w, h) ? { ppu: Math.min(0.59 * w, 0.34 * h), cx: 0.41, gy: 0.36, hz: 0.24 } : { ppu: Math.min(0.49 * h, 0.305 * w), cx: 0.5, gy: 0.4, hz: 0.29 };
}
/** How far the picture rises at the very end, as a share of the screen height. */
export const SINK = 0.2;

/** Where the sensors sit in the ground, in units of 10 cm from the foot of the probe (from the CAD model). */
export const SENSORS = { tds: { x: 0.32, y: -0.05 }, ph: { x: 0.82, y: -0.34 }, temp: { x: -0.32, y: -0.44 }, moist: { x: 0, y: -0.6 } } as const;
/** Scroll progress at which each reading lights up: salts, pH, temperature, moisture. */
export const LIT_AT = [0.55, 0.62, 0.69, 0.76] as const;

const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** What the probe and the ground are doing at scroll progress p. `hang` is the height the probe hangs at. */
export function deed(p: number, hang: number) {
  const fall = inOut(span(p, 0.21, 0.4)), bite = smooth(span(p, 0.42, 0.46)), push = smooth(span(p, 0.48, 0.53)), free = smooth(span(p, 0.17, 0.24));
  // two pushes of the hand: the blade bites, pauses, then goes in to the skirt
  const lift = hang + (0.074 - hang) * fall + 0.007 * Math.sin(free * Math.PI) - 0.034 * bite - 0.04 * push;
  return {
    free,
    lift,
    square: smooth(span(p, 0.19, 0.34)),
    open: span(p, 0.27, 0.43),
    electrode: span(p, 0.42, 0.59),
    roots: span(p, 0.36, 0.62),
    burst: span(p, 0.415, 0.62),
    lit: LIT_AT.map((a) => smooth(span(p, a, a + 0.07))) as [number, number, number, number],
    sink: smooth(span(p, 0.87, 1)),
  };
}

const SCROLL = (w: number, h: number, foot: Vec3): Key[] => {
  const tall = isNarrow(w, h), g = groundState(w, h), fov = 18, [px, py, pz] = foot;
  const unit = 0.1 / g.ppu; // metres per pixel on the cut
  const near: Partial<Shot> = { x: px + (0.5 - g.cx) * w * unit, y: py + (g.gy - g.hz) * h * unit, z: pz + (h * unit) / (2 * Math.tan((fov * Math.PI) / 360)), yaw: 0, pitch: 0, fov, focus: (h * unit) / (2 * Math.tan((fov * Math.PI) / 360)), aperture: 0.42, exposure: 0.6, sy: 1 - 2 * g.hz, wind: 0.42 };
  return [
    [0, {}],
    [0.14, { x: tall ? 1.25 : 1.0, y: 0.98, z: -10.1, yaw: tall ? 8 : 7, pitch: tall ? 0 : -2, fov: tall ? 42 : 34, focus: 3.1, aperture: 0.2, exposure: 0.45 }],
    [0.28, { x: px + 0.04, y: py + 0.4, z: pz + (tall ? 1.3 : 1.2), yaw: 0, pitch: 0, fov: tall ? 36 : 32, focus: 1.2, aperture: 0.4, exposure: 0.5, sy: 0.04 }],
    [0.44, near],
    [0.87, near],
    [1, { y: (near.y ?? 0) - SINK * h * unit }],
  ];
};

function curve(keys: Key[], rest: Shot, settle: boolean) {
  const names = Object.keys(rest) as (keyof Shot)[];
  // A channel left out of a key passes through it on its own curve; the ends rest, nothing overshoots.
  const tracks = names.map((n) => {
    const pts = keys.map(([t, s], i) => [t, s[n] ?? (i === 0 || (settle && i === keys.length - 1) ? rest[n] : undefined)] as [number, number | undefined]).filter((p): p is [number, number] => p[1] !== undefined);
    const m = pts.map((p, i) => {
      if (i === 0 || i === pts.length - 1) return 0;
      const a = (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]);
      const b = (pts[i + 1][1] - p[1]) / (pts[i + 1][0] - p[0]);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
    return { pts, m };
  });
  return (t: number, out: Shot) => {
    for (let n = 0; n < names.length; n++) {
      const { pts, m } = tracks[n];
      let i = 0;
      while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
      if (pts.length < 2 || t <= pts[0][0]) { out[names[n]] = pts[0][1]; continue; }
      const [a, b] = [pts[i], pts[i + 1]];
      const h = b[0] - a[0], s = Math.min(1, (t - a[0]) / h), s2 = s * s, s3 = s2 * s;
      out[names[n]] = (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * b[1] + (s3 - s2) * h * m[i + 1];
    }
    return out;
  };
}

export function makePath(w: number, h: number, foot: Vec3) {
  const rest: Shot = isNarrow(w, h) ? REST.tall : REST.wide;
  return { rest, intro: curve(INTRO(isNarrow(w, h)), rest, true), scroll: curve(SCROLL(w, h, foot), rest, false) };
}
