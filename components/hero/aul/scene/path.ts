/** The one camera move. Every channel is a keyed curve; angles in degrees, distances in metres.
    sx, sy shift the lens, as on a view camera: the subject moves aside for the words, the verticals stay true. */
export type Shot = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number; focus: number; aperture: number; exposure: number; crown: number; door: number; reveal: number; wind: number; sx: number; sy: number };
type Key = [at: number, shot: Partial<Shot>];

const REST = {
  wide: { x: 0.1, y: 1.62, z: -7.2, yaw: 3.4, pitch: 7.6, roll: 0, fov: 38, focus: 15, aperture: 0.05, exposure: 0.46, crown: 1, door: 1, reveal: 1, wind: 0.5, sx: 0, sy: 0 },
  tall: { x: 0.5, y: 1.6, z: -6.4, yaw: 10.5, pitch: 9.6, roll: 0, fov: 50, focus: 16, aperture: 0.05, exposure: 0.46, crown: 1, door: 1, reveal: 1, wind: 0.5, sx: 0, sy: 0 },
} satisfies Record<string, Shot>;

/** Seconds. Under the crown, the felt slides off, the head comes down, the doors part, out into the wind. */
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

/** 0..1 of the pinned scroll: down into the grass, over it, and up to the probe. */
const SCROLL = (tall: boolean): Key[] => [
  [0, {}],
  [0.42, { x: tall ? 0.7 : 0.35, y: 0.7, z: -10.1, yaw: tall ? 12 : 5, pitch: tall ? 6 : 1.5, fov: tall ? 48 : 36, focus: 3.6, aperture: 0.22, exposure: 0.44 }],
  [0.8, tall ? { x: 1.14, y: 0.42, z: -12.02, yaw: 19, pitch: 2, fov: 40, focus: 1.2, aperture: 0.5, exposure: 0.46 } : { x: 1.2, y: 0.36, z: -12.1, yaw: 11, pitch: -5.5, fov: 30, focus: 1.12, aperture: 0.5, exposure: 0.46 }],
  [1, tall ? { x: 1.15, y: 0.4, z: -12.06, yaw: 19, pitch: -2, fov: 39 } : { x: 1.21, y: 0.35, z: -12.13, yaw: 11.4, pitch: -7, fov: 30 }],
];

function curve(keys: Key[], rest: Shot, settle: boolean) {
  const names = Object.keys(rest) as (keyof Shot)[];
  // Fill gaps by holding the nearest neighbours on a straight line, then ease through them without overshoot.
  const tracks = names.map((n) => {
    const pts = keys.map(([t, s], i) => [t, s[n] ?? (i === 0 ? rest[n] : i === keys.length - 1 && keys[i][1][n] === undefined ? (settle ? rest[n] : undefined) : undefined)] as [number, number | undefined]).filter((p): p is [number, number] => p[1] !== undefined);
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
      const h = b[0] - a[0];
      const s = Math.min(1, (t - a[0]) / h);
      const s2 = s * s, s3 = s2 * s;
      out[names[n]] = (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * b[1] + (s3 - s2) * h * m[i + 1];
    }
    return out;
  };
}

export function makePath(aspect: number) {
  const tall = aspect < 0.85;
  const rest: Shot = tall ? REST.tall : REST.wide;
  return { rest, intro: curve(INTRO(tall), rest, true), scroll: curve(SCROLL(tall), rest, false) };
}
