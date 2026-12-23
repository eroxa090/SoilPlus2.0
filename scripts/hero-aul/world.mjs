// The aul itself, in metres. Y is up, the door of the first yurt looks down -Z.
import { Mesh, add, at, clamp, cross, fbm, lerp, mul, noise, norm, range, reseed, rnd, smooth, sub } from "./kit.mjs";

const TAU = Math.PI * 2;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ------------------------------------------------------------- places */
export const YURT = { p: [4.1, 0, -22.6], door: 0.0 - 0.3 }; // the yurt we look at; door azimuth from +Z
export const HOUSE = { p: [-12.6, 0, -37], yaw: 0.42, size: [11.4, 2.55, 6.2] };
export const BARN = { p: [-23.5, 0, -31], yaw: 0.62, size: [7.6, 2.1, 4.4] };
export const BED = { p: [2.05, 0, -14.1], half: [1.75, 2.7] };
/** The probe goes in on the plane z = PROBE.p[2]; everything nearer to the camera drops away there. */
export const PROBE = { p: [1.62, 0, -13.1], hang: 0.47, arm: 0.86 };
export const HEARTH = [0.15, 0, -21.4];
const roadX = (z) => -2.9 + (z + 7) * 0.05 - 3.2 * Math.pow(Math.max(0, -z - 30) / 60, 2) + 0.35 * Math.sin(z * 0.13);

const boxDist = (x, z, o) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.p[0], dz = z - o.p[2], lx = Math.abs(dx * c - dz * s) - o.size[0] / 2, lz = Math.abs(dx * s + dz * c) - o.size[2] / 2; return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(0, Math.max(lx, lz)); };
const bedDist = (x, z) => Math.max(Math.abs(x - BED.p[0]) - BED.half[0], Math.abs(z - BED.p[2]) - BED.half[1]);
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

/** How bare the ground is, 0 grass .. 1 trodden earth. */
export function dirtAt(x, z) {
  const n = 0.5 * fbm(x * 0.9, z * 0.9, 3, 3) + 0.35 * noise(x * 2.7, z * 2.7, 8), d = Math.abs(x - roadX(z)), far = smooth(-120, -60, z);
  const ruts = Math.max(1 - smooth(0.2, 0.52, Math.abs(d - 0.78) + n * 0.18), 0.45 * (1 - smooth(0.9, 1.7, d + n * 0.5))) * far;
  const ring = (cx, cz, r) => 1 - smooth(r, r + 1.5, Math.hypot(x - cx, z - cz) + n * 1.3);
  const yard = Math.max(ring(0, 0, 3.7), ring(YURT.p[0], YURT.p[2], 3.6), 0.85 * ring(1.6, -19.0, 1.0),
    1 - smooth(0.4, 2.8, boxDist(x, z, HOUSE) + n * 1.4), 1 - smooth(0.3, 2.4, boxDist(x, z, BARN) + n * 1.4),
    1 - smooth(0.35, 0.95, segDist(x, z, [0, -2.5], [-2.2, -8]) + n * 0.3), 0.9 * (1 - smooth(0.2, 0.8, segDist(x, z, [-2.6, -17], [2.6, -19.2]) + n * 0.4)),
    1 - smooth(0.05, 0.35, bedDist(x, z) + n * 0.2));
  return clamp(Math.max(ruts, yard));
}
export function heightAt(x, z) {
  const d = Math.abs(x - roadX(z)), near = smooth(7, 40, Math.hypot(x, z + 16));
  const rut = Math.exp(-Math.pow((d - 0.78) / 0.24, 2)) * (0.085 + 0.03 * noise(z * 0.8, x > roadX(z) ? 4 : 9)) * smooth(-120, -50, z);
  const hump = 0.05 * Math.exp(-Math.pow(d / 0.34, 2)), berm = 0.045 * Math.exp(-Math.pow((d - 1.35) / 0.3, 2));
  let h = 0.05 * fbm(x * 0.35, z * 0.35, 1, 3) + 0.018 * noise(x * 1.7, z * 1.7, 2) + near * 0.55 * fbm(x * 0.035, z * 0.035, 5, 3) - rut + hump + berm;
  const flat = Math.max(1 - smooth(3.2, 5, Math.hypot(x, z)), 1 - smooth(3.4, 5, Math.hypot(x - YURT.p[0], z - YURT.p[2])), 1 - smooth(0, 2.5, boxDist(x, z, HOUSE)), 1 - smooth(0, 2.5, boxDist(x, z, BARN)), 1 - smooth(0, 1.2, bedDist(x, z)));
  h *= 1 - 0.88 * flat;
  return h - 1.6 * smooth(140, 420, Math.hypot(x, z)); // the plain falls away, so the horizon stays clean
}
const G = (x, z, dy = 0) => [x, heightAt(x, z) + dy, z];

/* ------------------------------------------------------------- meshes */
const alb = { grass: [0.3, 0.215, 0.1], dirt: [0.26, 0.19, 0.125], soil: [0.085, 0.055, 0.038], white: [0.66, 0.62, 0.55], clay: [0.36, 0.26, 0.17], wood: [0.24, 0.2, 0.16], red: [0.24, 0.085, 0.045], felt: [0.58, 0.53, 0.44], feltIn: [0.36, 0.29, 0.21], slate: [0.3, 0.3, 0.29], straw: [0.42, 0.31, 0.15], band: [0.3, 0.12, 0.08], dark: [0.02, 0.02, 0.02], blue: [0.2, 0.29, 0.36], iron: [0.05, 0.045, 0.04], rope: [0.3, 0.24, 0.17], leaf: [0.12, 0.19, 0.05] };
export function build() {
  reseed(20261);
  const m = {
    terrain: new Mesh((i, M) => (M.mask[i] > 0.5 ? alb.dirt : alb.grass)), soil: new Mesh(alb.soil), white: new Mesh(alb.white), clay: new Mesh(alb.clay), slate: new Mesh(alb.slate),
    wood: new Mesh(alb.wood), paint: new Mesh(alb.blue), felt: new Mesh(alb.felt), band: new Mesh(alb.band), carved: new Mesh(alb.red), rope: new Mesh(alb.rope), straw: new Mesh(alb.straw), dark: new Mesh(alb.dark), iron: new Mesh(alb.iron), leaf: new Mesh(alb.leaf), frontSoil: new Mesh(alb.soil), frontLeaf: new Mesh(alb.leaf), face: new Mesh(alb.soil), curtain: new Mesh([0.5, 0.48, 0.43]),
    inFelt: new Mesh(alb.feltIn, { inside: true }), inWood: new Mesh(alb.red, { inside: true }), inBand: new Mesh(alb.band, { inside: true }), inRug: new Mesh(alb.band, { inside: true }),
  };
  terrain(m); bed(m); firstYurt(m); yurt(m); house(m); barn(m);
  haystack(m, [13.5, 0, -44], 3.1, 2.7, 900); haystack(m, [17.8, 0, -47], 2.3, 2.1, 500);
  corral(m); hitch(m); hearth(m); poles(m); farHouses(m);
  return m;
}

function terrain(m) {
  // Vertices crowd where the camera walks and thin out toward the horizon.
  const wx = (u) => { const t = u * 2 - 1; return 1 + 13 * t + 420 * Math.sign(t) * Math.pow(Math.abs(t), 6); };
  const wz = (v) => 5 - 46 * v - 600 * Math.pow(v, 7);
  m.terrain.grid(180, 230, (u, v) => { const x = wx(u), z = wz(v); return [x, heightAt(x, z) - 0.09 * (1 - smooth(-0.35, -0.05, bedDist(x, z))), z]; }, { uv: (u, v, p) => [p[0], p[2]], mask: (u, v, p) => dirtAt(p[0], p[2]), skip: (u, v) => bedDist(wx(u), wz(v)) < -0.32 });
}

function bed(m) {
  const [cx, , cz] = BED.p, [hx, hz] = BED.half, [px, , pz] = PROBE.p, ridge = (x) => 0.5 - 0.5 * Math.cos((x - cx) / 0.58 * TAU);
  const rough = (x, z) => {
    const e = smooth(0.12, -0.22, bedDist(x, z) + 0.07 * noise(x * 3, z * 3, 5));
    const c = 0.03 * fbm(x * 5, z * 5, 1, 3) + 0.024 * Math.abs(noise(x * 13, z * 13, 4)) + 0.012 * noise(x * 31, z * 31, 6);
    return heightAt(x, z) - 0.03 + e * (0.03 + 0.085 * ridge(x + 0.05 * noise(z * 1.4, 3)) + c);
  };
  const base = heightAt(px, pz) + 0.055; // raked level where the probe goes in
  const h = (x, z) => { const near = 1 - smooth(0.2, 0.62, Math.hypot((x - px) * 0.8, (z - pz) * 1.1)); return lerp(rough(x, z), base + 0.006 * noise(x * 13, z * 13, 4) + 0.004 * noise(x * 41, z * 41, 9), near); };
  PROBE.p[1] = base;
  const x0 = cx - hx - 0.2, x1 = cx + hx + 0.2, z0 = cz - hz - 0.2, z1 = cz + hz + 0.2;
  // columns crowd round the probe, where the ground is seen from half a metre
  const cols = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 - 1, w = t * 0.45 + Math.sign(t) * Math.pow(Math.abs(t), 3) * 3.1; cols.push(px + w); }
  const U = cols.filter((x) => x > x0 && x < x1); U.unshift(x0); U.push(x1);
  const X = (u) => U[Math.min(U.length - 1, Math.round(u * (U.length - 1)))], opt = { flip: true, uv: (u, v, p) => [p[0], p[2]], mask: (u, v, p) => ridge(p[0]) * 0.6 };
  m.soil.grid(U.length - 1, 84, (u, v) => { const x = X(u), z = lerp(pz, z0, Math.pow(v, 1.8)); return [x, h(x, z), z]; }, { ...opt, flip: false });
  m.frontSoil.grid(U.length - 1, 74, (u, v) => { const x = X(u), z = lerp(pz, z1, Math.pow(v, 1.6)); return [x, h(x, z), z]; }, opt);
  // the cut: hangs from the very edge the front half breaks away from; uv in decimetres from the probe, as the CAD model
  m.face.grid(U.length - 1, 16, (u, v) => { const x = X(u); return [x, h(x, pz) - v * v * 0.62, pz]; }, { flip: true, uv: (u, v, p) => [(p[0] - px) * 10, (p[1] - base) * 10], mask: (u, v) => 1 - v });
  const side = (z) => (z > pz ? [m.frontSoil, m.frontLeaf] : [m.soil, m.leaf]);
  for (let i = 0; i < 420; i++) { // clods
    const near = i < 300, x = near ? px + range(-0.95, 0.95) : cx + range(-hx, hx), z = near ? pz + range(-1.2, 1.1) : cz + range(-hz, hz);
    const r = 0.007 + 0.028 * Math.pow(rnd(), 3) * (Math.hypot(x - px, z - pz) < 0.35 ? 0.4 : 1), sd = rnd() * 99;
    if (bedDist(x, z) > -0.05 || Math.hypot(x - px, z - pz) < 0.11 || Math.abs(z - pz) < r * 1.6) continue;
    const y = h(x, z) + r * 0.25;
    side(z)[0].grid(7, 5, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, d = [Math.cos(a) * Math.cos(b), Math.sin(b) * 0.75, Math.sin(a) * Math.cos(b)], k = r * (1 + 0.55 * noise(d[0] * 1.7 + sd, d[1] * 1.7, d[2] * 1.7)); return [x + d[0] * k, y + d[1] * k, z + d[2] * k]; }, { flip: true, wrapU: true, mask: 0.7 + 0.3 * rnd() });
  }
  for (let row = -2; row <= 3; row++) for (let k = 0; k < 13; k++) { // young maize on the ridges
    const x = cx + (row - 0.5) * 0.58 + range(-0.04, 0.04), z = cz - hz + 0.25 + k * 0.415 + range(-0.05, 0.05), skip = rnd() < 0.12;
    if (skip || Math.abs(x - cx) > hx - 0.1 || Math.hypot(x - px, z - pz) < 0.36 || (z > pz - 0.1 && Math.abs(x - px) < 0.5)) continue;
    maize(side(z)[1], [x, h(x, z) - 0.01, z], range(0.2, 0.36), Math.hypot(x - px, z - pz) < 0.75);
  }
  maize(m.leaf, [px - 0.142, base - 0.008, pz - 0.022], 0.16, true); maize(m.leaf, [px + 0.155, base - 0.008, pz - 0.03], 0.19, true); // their roots show in the cut
  for (let i = 0; i < 260; i++) { // a thread of dry weeds along the edge
    const x = px + range(-0.6, 0.6), z = pz - 0.004 - 0.2 * Math.pow(rnd(), 1.6), L = range(0.01, 0.045), a = rnd() * TAU, d = [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.3], y = h(x, z) - 0.003; if (Math.abs(x - px) < 0.065) continue;
    m.straw.strip([[x, y, z], add([x, y, z], mul(d, L * 0.6)), add([x, y, z], [d[0] * L * 1.5, L * 0.85, d[2] * L * 1.5])], (t) => 0.0011 * (1.1 - t), { side: [1, 0, 0.2], mask: rnd(), normal: [0, 0.5, 0.86] });
  }
  post(m, base);
}

/** бақан: the forked pole that stands by every yurt. The probe hangs from its arm on a leather strap. */
function post(m, g) {
  const [px, , pz] = PROBE.p, X = px + 0.31, Z = pz - 0.11, arm = g + PROBE.arm;
  const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([X + 0.018 * Math.sin(t * 4.2) + 0.012 * noise(t * 5, 3), g - 0.25 + t * 1.5, Z + 0.012 * noise(t * 5, 7)]); }
  m.wood.tube(p, (t) => { const k = 0.036 * (1.12 - 0.28 * t) * (1 + 0.1 * noise(t * 9, 2) + 0.16 * Math.exp(-Math.pow((t - 0.62) / 0.03, 2))); return [k, k]; }, { sides: 14, wobble: 0.13, mask: 0.62 });
  for (const s of [-1, 1]) m.wood.tube([0, 1, 2, 3, 4].map((i) => { const t = i / 4, q = p[14]; return [q[0] + s * 0.085 * Math.pow(t, 0.8), q[1] - 0.03 + t * 0.2, q[2] + 0.01 * s * t]; }), (t) => { const k = 0.026 * (1.05 - 0.35 * t); return [k, k]; }, { sides: 10, wobble: 0.14, mask: 0.62 });
  m.wood.tube([0, 1, 2, 3, 4, 5, 6].map((i) => { const t = i / 6; return [lerp(X + 0.06, px - 0.055, t), arm + 0.012 * Math.sin(t * 3) - 0.004, lerp(Z + 0.03, pz, t)]; }), (t) => { const k = 0.0165 * (1.15 - 0.25 * t); return [k, k]; }, { sides: 10, wobble: 0.12, mask: 0.5 });
  { const r = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 2.6; r.push([X + Math.cos(a) * 0.043, arm - 0.028 + i / 26 * 0.052, Z + 0.004 + Math.sin(a) * 0.043]); } m.rope.tube(r, 0.0055, { sides: 5, wobble: 0.3 }); }
  m.band.grid(26, 5, (u, v) => { const a = u * TAU; return [X + 0.006 + Math.sin(a) * 0.0415, g + 0.5 + v * 0.115 + 0.012 * Math.sin(a), Z + Math.cos(a) * 0.0415]; }, { wrapU: true, uv: (u, v) => [u * 3, v + 2], mask: 0.3 });
  for (let k = 0; k < 9; k++) { const x = X + range(-0.012, 0.03), y = g + 0.51, z = Z + 0.042; m.band.strip([[x, y, z], [x + range(-0.004, 0.004), y - 0.04, z + 0.004], [x + range(-0.01, 0.01), y - 0.085, z + 0.002]], 0.0016, { side: [1, 0, 0], mask: 0.3, normal: [0, 0, 1] }); }
}

function maize(M, p, H, fine = false) {
  const seg = fine ? 16 : 8, lean = [range(-0.1, 0.1), 0, range(-0.1, 0.1)], top = add(p, [lean[0] * H, H * 0.62, lean[2] * H]), r = fine ? 0.7 : 1;
  M.tube([p, add(p, mul(sub(top, p), 0.5)), top], (t) => [lerp(0.0075, 0.0032, t) * r, lerp(0.0075, 0.0032, t) * r], { sides: fine ? 9 : 5, mask: 0.8, cap: false });
  const n = 5 + Math.floor(rnd() * 3), a0 = rnd() * TAU;
  for (let i = 0; i <= n; i++) {
    const last = i >= n - 1, t = last ? 0.97 : (i + 0.7) / n, a = a0 + i * Math.PI + range(-0.5, 0.5), L = H * (last ? range(0.4, 0.55) : lerp(0.62, 0.85, Math.sin(t * 2.4)) * range(0.8, 1.1)), o = add(p, mul(sub(top, p), t)), d = [Math.cos(a) * (last ? 0.45 : 1), 0, Math.sin(a) * (last ? 0.45 : 1)], rise = last ? 1.7 : lerp(0.5, 1.3, t), droop = last ? 0.7 : lerp(1.5, 0.9, t), roll = range(-0.4, 0.4);
    const path = []; for (let k = 0; k <= seg; k++) { const s = k / seg; path.push(add(o, [d[0] * L * s, L * (rise * s - droop * s * s) * 0.75, d[2] * L * s])); }
    const tone = range(0, 1), w = (s) => 0.0125 * Math.pow(Math.sin(Math.PI * clamp(s * 0.9 + 0.08)), 0.75) * (0.7 + H * 1.3) * (last ? 0.62 * (0.25 + 0.75 * smooth(0, 0.4, s)) : 1) * r;
    for (const e of [-1, 1]) { // folded along the midrib, turning a little toward the tip
      const b = M.count; for (let k = 0; k <= seg; k++) { const s = k / seg, tw = roll * s, side = norm([-d[2], tw, d[0]]), sd = norm(add(mul(side, e), [0, 0.35 * (1 - s * 0.6), 0])), T = norm(sub(path[Math.min(seg, k + 1)], path[Math.max(0, k - 1)])), N = norm(cross(sd, T)); for (const f of [0, 1]) { M.pos.push(...add(path[k], mul(sd, w(s) * 2 * f))); M.nor.push(...N); M.uv.push(s, 0.5 + e * f * 0.5); M.mask.push(tone); } if (k) { const q = b + k * 2 - 2; M.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    }
  }
}

/* --------------------------------------------------- the yurts */
const R = 3.0, WALL = 1.62, CROWN_R = 0.72, CROWN_Y = 2.98;
/** Cane-bent roof poles: straight near the crown, turned down hard at the shoulder. */
export function profile(s) { // s 0 at the ground .. 1 at the wall top .. 2 at the crown
  if (s <= 1) return [R + 0.03 * Math.sin(s * Math.PI) - 0.03 * s, WALL * s];
  const t = s - 1, a = [R - 0.03, WALL], b = [R - 0.32, WALL + 0.74], c = [CROWN_R, CROWN_Y], u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
}
const polar = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; // azimuth 0 looks down +Z

function shanyrak(M, put, r = CROWN_R, y = CROWN_Y) {
  // two bent rims, and the domed cross-bars (күлдіреуіш) laid in two bundles
  for (const [rr, yy, w, h] of [[r, y, 0.05, 0.062], [r - 0.035, y + 0.105, 0.03, 0.028]]) { const ring = []; for (let i = 0; i <= 72; i++) ring.push(put(polar(i / 72 * TAU, rr + 0.004 * noise(i * 0.4, yy), yy))); M.tube(ring, [w, h], { sides: 4, hard: true, mask: 0.4, cap: false }); }
  for (const q of [0, 1]) for (const o of [-0.19, 0, 0.19]) {
    const half = Math.sqrt(r * r - o * o), path = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18 * 2 - 1, dome = 0.27 * (1 - t * t) + 0.1 + (q ? 0.034 : 0); path.push(put(q ? [t * half, y + dome, o] : [o, y + dome, t * half])); }
    M.tube(path, [0.021, 0.015], { sides: 4, hard: true, mask: 0.3 + 0.4 * rnd(), wobble: 0.06 });
  }
}

const DOOR = { w: 0.96, h: 1.56 };
function doorFrame(M, put, depth = 0.2, r = R) {
  const z = r - 0.06, hw = DOOR.w / 2;
  for (const s of [-1, 1]) M.block([0.1, DOOR.h + 0.1, depth], { place: (q) => put(add(q, [s * (hw + 0.05), (DOOR.h + 0.1) / 2, z])), r: 0.012, step: 0.2, wobble: 0.004, mask: 0.35, freq: 3 });
  M.block([DOOR.w + 0.34, 0.13, depth + 0.05], { place: (q) => put(add(q, [0, DOOR.h + 0.07, z])), r: 0.014, step: 0.2, wobble: 0.004, mask: 0.3, freq: 3 });
  M.block([DOOR.w + 0.2, 0.09, depth + 0.03], { place: (q) => put(add(q, [0, 0.045, z])), r: 0.02, step: 0.2, wobble: 0.006, mask: 0.6, freq: 3 });
}

/** The yurt the camera starts in. Only its inside, plus the shell that throws its shadow. */
function firstYurt(m) {
  const put = at([0, 0, 0], Math.PI), F = m.inFelt, gap = 0.2; // local +Z is the door
  const off = (a) => Math.abs(((a + Math.PI * 5) % TAU) - Math.PI), inDoor = (a, y) => off(a) < gap && y < DOOR.h + 0.13;
  F.grid(168, 46, (u, v) => { const a = u * TAU, s = v * 2, [r, y] = profile(s), sag = 0.022 * Math.abs(Math.sin(a * 36)) * smooth(1, 1.3, s) + 0.02 * fbm(a * 5, s * 6, 2, 3); return put(polar(a, r + 0.055 + sag, y)); },
    { wrapU: true, flip: true, uv: (u, v) => [u * TAU * R, v * 3.9], mask: (u, v) => 0.3 + 0.3 * noise(u * 40, v * 9), skip: (u, v) => inDoor(u * TAU, profile(v * 2)[1]) });
  for (const dir of [-1, 1]) for (let i = 0; i < 80; i++) { // кереге: two layers of laths, crossing
    const a0 = i / 80 * TAU + (dir > 0 ? 0.02 : 0); let run = [];
    const flush = () => { if (run.length > 1) m.inWood.tube(run, [0.013, 0.006], { sides: 4, hard: true, mask: rnd(), up: [0, 1, 0.01], cap: false }); run = []; };
    for (let k = 0; k <= 8; k++) { const t = k / 8, a = a0 + dir * t * 0.5; if (off(a) < gap - 0.02) flush(); else run.push(put(polar(a, R - (dir > 0 ? 0.012 : 0.026), t * WALL * 1.02 + 0.02))); }
    flush();
  }
  const N = 72;
  for (let i = 0; i < N; i++) { // уық: the roof poles
    const a = (i + 0.5) / N * TAU + range(-0.006, 0.006), path = [], over = off(a) < gap;
    for (let k = 0; k <= 13; k++) { const s = lerp(over ? 1.12 : 0.97, 2, k / 13), [r, y] = profile(s); path.push(put(polar(a, r - 0.028 + (k === 13 ? 0.04 : 0), y - 0.012 - (over && k === 0 ? 0.06 : 0)))); }
    m.inWood.tube(path, (t) => [lerp(0.021, 0.013, t), lerp(0.017, 0.013, t)], { sides: 5, wobble: 0.1, mask: rnd() });
  }
  shanyrak(m.inWood, put);
  F.grid(96, 3, (u, v) => put(polar(u * TAU, lerp(0.7, 0.98, v), 3.055 - 0.1 * v * v + 0.008 * noise(u * 60, v * 3))), { wrapU: true, uv: (u, v) => [u * 5, v * 0.3], mask: 0.4 }); // felt lapped over the rim
  // басқұр: the woven band that belts the shoulder, and a narrower one above
  const belt = (s0, s1, o) => m.inBand.grid(150, 3, (u, v) => { const a = gap + u * (TAU - 2 * gap), s = lerp(s0, s1, v), [r, y] = profile(s); return put(polar(a, r + o + 0.006 * noise(a * 20, v * 2), y)); }, { flip: true, uv: (u, v) => [u * (TAU - 2 * gap) * R / (s1 - s0) / 2.1, v], mask: 0.2 });
  belt(1.0, 1.13, 0.012); belt(1.38, 1.44, 0.004);
  doorFrame(m.inWood, put, 0.26);
  F.grid(40, 14, (u, v) => { const p = polar(u * TAU, 0.02 + v * (R + 0.02), 0); return put([p[0], 0.045 + 0.012 * noise(p[0] * 2.2, p[2] * 2.2, 7), p[2]]); }, { wrapU: true, flip: true, uv: (u, v) => [polar(u * TAU, v * R, 0)[0], polar(u * TAU, v * R, 0)[2]], mask: 0.7 });
  for (const s of [-1, 1]) m.inRug.grid(16, 28, (u, v) => put([s * 1.62 + (u - 0.5) * 1.25, 0.066 + 0.012 * noise(u * 5 + s, v * 7, 3), (v - 0.5) * 3.1 + 0.55]), { flip: true, uv: (u, v) => [u, v * 2.48], mask: 0.3 });
  const roll = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1; roll.push(put([t * 0.66, DOOR.h + 0.27 - 0.03 * (1 - t * t), R - 0.02])); }
  F.tube(roll, (t) => [0.075 + 0.006 * Math.sin(t * 30), 0.075], { sides: 9, wobble: 0.12, mask: 0.5 });
  m.felt.grid(72, 20, (u, v) => { const s = v * 2, [r, y] = profile(s); return put(polar(u * TAU, r + 0.12, y)); }, { wrapU: true, uv: (u, v) => [u * TAU * R, v * 3.9], mask: 0.3, skip: (u, v) => inDoor(u * TAU, profile(v * 2)[1]) });
}

function yurt(m) {
  const put = at(YURT.p, YURT.door), F = m.felt;
  const folds = (a, s) => 0.018 * fbm(a * 7, s * 3, 1, 3) + 0.006 * noise(a * 34, s * 5, 2);
  const girth = [0.52, 1.12], press = (y) => { let d = 0; for (const g of girth) d += 0.022 * Math.exp(-Math.pow((y - g) / 0.05, 2)); return d; };
  for (let q = 0; q < 4; q++) { // тұырлық: wall felts, four lengths overlapping, tied down by two hair ropes
    const a0 = q / 4 * TAU + 0.3, span = TAU / 4 + 0.12;
    F.grid(76, 26, (u, v) => {
      const a = a0 + u * span, y = v * (WALL + 0.12) - 0.01, s = y / WALL, [r] = profile(clamp(s)), foot = 0.05 * Math.pow(1 - v, 4) * (1 + 0.8 * noise(a * 8, 1)), bag = 0.03 * Math.abs(Math.sin(a * 11 + noise(a * 3, 4) * 2)) * Math.sin(clamp(y / 1.6) * Math.PI);
      return put(polar(a, r + 0.075 + 0.02 * u + foot + bag + folds(a, s) - press(y), y + (v === 0 ? 0.03 * noise(a * 9, 3) : 0)));
    }, { uv: (u, v) => [(a0 + u * span) * R, v * 1.75], mask: (u, v) => clamp(0.2 + 0.75 * Math.pow(1 - v, 3) + (u < 0.012 || u > 0.988 ? 0.25 : 0)), skip: (u, v) => Math.abs(((a0 + u * span + Math.PI * 5) % TAU) - Math.PI) < 0.165 && v < 0.93 });
  }
  for (const e of [0, 1]) { // үзік: two roof felts, hem over the wall
    const a0 = e * Math.PI - Math.PI / 2 - 0.05, span = Math.PI + 0.1;
    const surf = (u, v, off = 0) => {
      const a = a0 + u * span, hem = 0.2 + 0.035 * Math.sin(a * 5 + e) + 0.02 * noise(a * 6, 9), s = lerp(1 - hem / WALL, 1.985, v), [r, y] = profile(s);
      const ribs = 0.014 * Math.pow(Math.abs(Math.sin(a * 36)), 0.8) * smooth(1.04, 1.25, s) * smooth(2, 1.6, s), slack = 0.028 * smooth(1.05, 1.25, s) * smooth(1.9, 1.4, s) * fbm(a * 9, s * 2.6, 6, 3), drop = s < 1 ? 0.12 * (1 - s) : 0;
      const over = 0.115 + 0.02 * (e ? u : 1 - u) + drop - ribs + slack + folds(a, s) * 0.6 + off;
      return put(polar(a, r + over, y + over * 0.45 * smooth(1, 1.3, s)));
    };
    F.grid(190, 46, (u, v) => surf(u, v), { uv: (u, v) => [(a0 + u * span) * lerp(R, 1.2, v), 4 + v * 3], mask: (u, v) => clamp(0.12 + 0.35 * Math.pow(v, 6) + (v < 0.02 ? 0.4 : 0) + 0.2 * Math.max(0, noise(u * 20, v * 6))) });
    m.band.grid(190, 6, (u, v) => surf(u, lerp(0.012, 0.155, v), 0.006), { uv: (u, v) => [u * span * R / 0.44, v + 2], mask: 0.3 }); // appliqué along the hem
    for (const [u0, u1] of [[0.02, 0.3], [0.98, 0.7], [0.36, 0.12], [0.64, 0.88]]) m.band.grid(3, 60, (u, v) => { const w = 0.052 / (span * lerp(R, CROWN_R + 0.1, v)); return surf(clamp(lerp(u0, u1, v) + (u - 0.5) * 2 * w), v * 0.99, 0.016); }, { uv: (u, v) => [v * 12, u], mask: 0.35 }); // woven tapes, crown to wall
  }
  shanyrak(m.wood, put, CROWN_R, CROWN_Y + 0.07);
  F.grid(44, 44, (u, v) => { // түндік: the crown felt, folded back off half the opening
    let x = (u - 0.5) * 2.7, z = (v - 0.5) * 2.7; const fold = 0.34 + 0.05 * noise(x * 2, 5); let lift = 0;
    if (z > fold) { const k = z - fold; z = fold - k * 0.72; lift = 0.035 + 0.05 * Math.min(k, 0.35); }
    const r = Math.hypot(x, z), dome = r < CROWN_R ? 0.31 * (1 - Math.pow(r / CROWN_R, 2)) + 0.12 : 0, over = clamp((r - CROWN_R) / 1.1), [, yr] = profile(2 - over * 0.62);
    return put([x, (r < CROWN_R ? CROWN_Y + dome + 0.05 : yr + 0.15 - over * 0.02) + lift + 0.028 * fbm(x * 3.2, z * 3.2, 4, 3) + 0.018 * Math.sin(Math.atan2(z, x) * 16) * smooth(0.6, 1.2, r), z]);
  }, { flip: true, uv: (u, v) => [u * 2.7 + 9, v * 2.7], mask: 0.35 });
  for (const y of girth) for (const o of [0, 0.045]) { const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, [r] = profile(y / WALL); p.push(put(polar(a, r + 0.098 + 0.012 * noise(a * 9, y), y + o + 0.025 * noise(a * 2, y + 3)))); } m.rope.tube(p, 0.013, { sides: 5, wobble: 0.35, cap: false }); }
  for (const a of [0.75, 2.2, 4.0, 5.5]) { const p = []; for (let i = 0; i <= 16; i++) { const s = lerp(1.95, 0.9, i / 16), [r, y] = profile(s); p.push(put(polar(a + 0.12 * Math.sin(i * 0.4), r + 0.17, y + 0.09))); } const st = polar(a + 0.05, R + 1.1, 0.05); p.push(put(st)); m.rope.tube(p, 0.011, { sides: 5, wobble: 0.3, cap: false }); m.wood.tube([put(add(st, [0, 0.22, 0])), put(add(st, [0, -0.15, 0]))], 0.022, { sides: 6, wobble: 0.2 }); }
  doorFrame(m.carved, put, 0.3, R + 0.12);
  for (const s of [-1, 1]) { // carved door leaves
    const w = DOOR.w / 2 - 0.008, h = DOOR.h - 0.09, b0 = m.carved.count;
    m.carved.block([w, h, 0.04], { place: (q) => put(add(q, [s * w / 2 + s * 0.004, h / 2 + 0.09, R + 0.1])), r: 0.006, step: 0.1, mask: 0.45 });
    for (let i = b0; i < m.carved.count; i++) m.carved.uv[i * 2] = m.carved.uv[i * 2] * s + 100; // tells the shader this face is carved
  }
  const roll = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * 2 - 1; roll.push(put([t * 0.7, DOOR.h + 0.24 - 0.035 * (1 - t * t), R + 0.27])); }
  F.tube(roll, (t) => [0.085 + 0.006 * Math.sin(t * 26), 0.08], { sides: 10, wobble: 0.14, mask: 0.55 });
  for (const t of [-0.45, 0.45]) { const p = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU; p.push(put([t, DOOR.h + 0.215 + Math.sin(a) * 0.095, R + 0.27 + Math.cos(a) * 0.1])); } m.rope.tube(p, 0.009, { sides: 5, cap: false }); }
  m.wood.block([1.3, 0.06, 0.42], { place: (q) => put(add(q, [0.05, 0.05, R + 0.55])), r: 0.015, step: 0.3, wobble: 0.01, mask: 0.2 });
}

/* --------------------------------------------------- the house */
function house(m) {
  const [w, h, d] = HOUSE.size, B = at(HOUSE.p, HOUSE.yaw);
  const worn = (q) => { const ex = Math.abs(Math.abs(q[0]) - w / 2) < 0.3 && Math.abs(Math.abs(q[2]) - d / 2) < 0.3 ? 1 : 0; return clamp(0.75 * smooth(0.55, 0, q[1] + h / 2) + ex * 0.4 + 0.1); };
  m.white.block([w, h + 0.25, d], { place: (q) => B(add(q, [0, h / 2 - 0.12, 0])), r: 0.11, step: 0.34, wobble: 0.055, freq: 0.5, mask: worn, faces: "xXzZ" });
  m.clay.block([w + 0.5, 0.42, 0.34], { place: (q) => B(add(q, [0, 0.12, d / 2 + 0.12])), r: 0.09, step: 0.3, wobble: 0.05, mask: 0.8 }); // завалинка
  const win = (x, y, ww, wh, side, dd) => {
    const f = (q) => (side ? B([dd + q[2], y + q[1], x - q[0]]) : B([x + q[0], y + q[1], dd + q[2]])), P = m.paint;
    const bar = (size, o, r = 0.008) => P.block(size, { place: (q) => f(add(q, o)), r, step: 0.3, mask: rnd(), wobble: r > 0.006 ? 0.004 : 0 });
m.dark.block([ww, wh, 0.03], { place: (q) => f(add(q, [0, 0, 0.012])), r: 0.002, step: 0.3, faces: "Z", mask: 0.9 });
    m.curtain.grid(30, 4, (u, v) => f([(u - 0.5) * ww, wh / 2 - 0.12 - v * wh * 0.42, 0.016 + 0.01 * Math.sin(u * 40 + v)]), { flip: true, uv: (u, v) => [u * ww, v], mask: (u, v) => v });
    for (const s of [-1, 1]) { bar([0.09, wh + 0.2, 0.06], [s * (ww / 2 + 0.03), 0, 0.055]); bar([ww + 0.3, 0.1, 0.075], [0, s * (wh / 2 + 0.05), 0.06]); for (let i = 0; i < 3; i++) bar([0.135, wh + 0.08, 0.025], [s * (ww / 2 + 0.17 + i * 0.14), 0, 0.05 + 0.004 * rnd()], 0.003); }
    bar([0.05, wh, 0.045], [ww * 0.12, 0, 0.045], 0.005); bar([ww, 0.04, 0.045], [0, wh * 0.18, 0.045], 0.005);
  };
  win(-3.9, 1.38, 0.95, 1.12, 0, d / 2); win(-1.35, 1.38, 0.95, 1.12, 0, d / 2); win(3.9, 1.38, 0.95, 1.12, 0, d / 2); win(0.5, 1.38, 0.8, 1.02, 1, w / 2);
  // the door: planks in a painted frame, a slate canopy on two struts, a step and a bench
  const px = 1.35, zf = d / 2 + 0.045, plank = (M, size, o, r = 0.004) => M.block(size, { place: (q) => B(add(q, o)), r, step: 0.5, mask: rnd(), wobble: 0.003 });
  for (let i = 0; i < 6; i++) plank(m.wood, [0.152, 1.98, 0.035], [px - 0.39 + i * 0.156, 1.12, zf]);
  for (const y of [0.5, 1.75]) plank(m.wood, [0.92, 0.11, 0.03], [px, y, zf + 0.03]); plank(m.iron, [0.03, 0.16, 0.03], [px + 0.37, 1.1, zf + 0.04]);
  for (const s of [-1, 1]) plank(m.paint, [0.12, 2.14, 0.07], [px + s * 0.53, 1.17, zf + 0.015], 0.008); plank(m.paint, [1.3, 0.14, 0.085], [px, 2.2, zf + 0.02], 0.008);
  for (const s of [-1, 1]) { m.wood.tube([B([px + s * 0.78, 1.72, d / 2]), B([px + s * 0.78, 2.27, d / 2 + 0.72])], [0.03, 0.035], { sides: 4, hard: true }); m.wood.tube([B([px + s * 0.78, 2.42, d / 2 - 0.05]), B([px + s * 0.78, 2.25, d / 2 + 0.88])], [0.03, 0.035], { sides: 4, hard: true }); }
  m.slate.grid(84, 4, (u, v) => B([px + (u - 0.5) * 1.95, 2.5 - v * 0.2 + 0.02 * Math.cos(u * 1.95 / 0.15 * TAU), d / 2 + v * 0.98 - 0.05]), { flip: true, uv: (u, v) => [u * 1.95, v + 7], mask: 0.45 });
  m.clay.block([1.5, 0.26, 0.8], { place: (q) => B(add(q, [px, 0.05, d / 2 + 0.4])), r: 0.06, step: 0.25, wobble: 0.03, mask: 0.5 });
  plank(m.wood, [1.7, 0.05, 0.32], [-2.6, 0.5, d / 2 + 0.62], 0.012); for (const s of [-1, 1]) plank(m.wood, [0.07, 0.5, 0.26], [-2.6 + s * 0.65, 0.25, d / 2 + 0.62], 0.01);
  // шифер: corrugated slate, sheets lapped course over course, ridge a little swaybacked
  const over = 0.42, L = w + over * 2, rise = 1.62, run = d / 2 + over, waves = Math.round(L / 0.15);
  for (const s of [-1, 1]) for (let c = 0; c < 3; c++) m.slate.grid(waves * 4, 3, (u, v) => { const t = (c + v * 1.06) / 3, x = (u - 0.5) * L, sheet = Math.floor(u * L / 1.13); return B([x, h + 0.08 + rise * (1 - t) - 0.02 * c + 0.024 * Math.cos(u * waves * TAU) - 0.09 * Math.cos(x / L * Math.PI) * (1 - t * 0.6) + 0.02 * noise(sheet * 3.1, c, s) + 0.012 * v - 0.07 * t, s * run * t]); }, { flip: s > 0, uv: (u, v) => [u * L + s * 20, (c + v) * 1.2], mask: (u) => 0.5 + 0.5 * noise(Math.floor(u * L / 1.13) * 7.7, c * 3.3, s * 5) });
  { const p = []; for (let i = 0; i <= 12; i++) { const x = (i / 12 - 0.5) * L; p.push(B([x, h + rise + 0.09 - 0.09 * Math.cos(x / L * Math.PI), 0])); } m.slate.tube(p, [0.13, 0.05], { sides: 8, mask: 0.7 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 22; i++) { const z = (i + 0.5) / 22 * d - d / 2, top = rise * (1 - Math.abs(z) / run) - 0.1; if (top > 0.05) m.wood.block([0.03, top + 0.12, d / 22 * 0.97], { place: (q) => B(add(q, [s * (w / 2 - 0.02 + 0.006 * rnd()), h + top / 2 - 0.1, z])), r: 0.004, step: 0.5, mask: rnd() }); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) m.wood.tube([B([s * (L / 2 - 0.03), h + rise - 0.03, 0]), B([s * (L / 2 - 0.03), h - 0.1, e * run * 0.99])], [0.02, 0.07], { sides: 4, hard: true });
  m.white.block([0.62, 1.5, 0.52], { place: (q) => B(add(q, [-1.6, h + rise + 0.2, -0.5])), r: 0.05, step: 0.2, wobble: 0.03, mask: (q) => clamp(0.45 + 0.5 * smooth(0.2, 0.75, q[1])) });
  m.iron.tube([B([-1.6, h + rise + 0.9, -0.5]), B([-1.6, h + rise + 1.35, -0.5])], 0.09, { sides: 9 });
  m.wood.tube([B([4.6, 0, -d / 2 - 0.3]), B([4.63, 6.3, -d / 2 - 0.35])], 0.03, { sides: 5 }); // aerial
  for (const [y, n] of [[6.1, 7], [5.5, 5]]) { m.iron.tube([B([4.0, y, -3.4]), B([5.3, y + 0.03, -3.4])], 0.012, { sides: 4 }); for (let i = 0; i < n; i++) m.iron.tube([B([4.1 + i * 0.17, y, -3.8 + i * 0.02]), B([4.1 + i * 0.17, y, -3.0 - i * 0.02])], 0.007, { sides: 3 }); }
}
export const CHIMNEY = at(HOUSE.p, HOUSE.yaw)([-1.6, HOUSE.size[1] + 3.0, -0.5]);

function barn(m) {
  const [w, h, d] = BARN.size, B = at(BARN.p, BARN.yaw);
  m.clay.block([w, h + 0.2, d], { place: (q) => B(add(q, [0, h / 2 - 0.1, 0])), r: 0.16, step: 0.34, wobble: 0.13, freq: 0.7, mask: 0.4, faces: "xXzZ", seedAt: 9 });
  m.dark.block([1.0, 1.65, 0.05], { place: (q) => B(add(q, [1.2, 0.8, d / 2 + 0.06])), r: 0.002, step: 0.4, faces: "Z", mask: 0 });
  for (const x of [0.66, 1.74]) m.wood.tube([B([x, -0.1, d / 2 + 0.09]), B([x, 1.7, d / 2 + 0.09])], 0.06, { sides: 6, wobble: 0.2 });
  m.wood.tube([B([0.45, 1.68, d / 2 + 0.09]), B([1.95, 1.72, d / 2 + 0.09])], 0.075, { sides: 6, wobble: 0.2 });
  for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * (w - 0.5); m.wood.tube([B([x, h - 0.02, -d / 2 - 0.35]), B([x + range(-0.05, 0.05), h - 0.06, d / 2 + range(0.3, 0.55)])], 0.06, { sides: 6, wobble: 0.2 }); }
  m.straw.grid(40, 24, (u, v) => { const x = (u - 0.5) * (w + 0.4), z = (v - 0.5) * (d + 0.35), e = smooth(0, 0.12, Math.min(u, 1 - u)) * smooth(0, 0.14, Math.min(v, 1 - v)); return B([x, h + 0.02 + e * (0.38 + 0.3 * fbm(x * 0.8, z * 0.8, 4, 3) + 0.22 * Math.sin(u * 3.1)), z]); }, { flip: true, uv: (u, v) => [u * 8, v * 4.7], mask: 0.4 });
  for (let i = 0; i < 420; i++) { const x = range(-0.5, 0.5) * (w + 0.3), z = range(-0.5, 0.5) * (d + 0.3), y = h + 0.25 + 0.2 * rnd() * (1 - Math.pow(Math.abs(x) / w * 2, 4)); wisp(m, B([x, y, z]), range(0.2, 0.5)); }
}
function wisp(m, p, L) { const a = rnd() * TAU, d = [Math.cos(a), range(-0.35, 0.5), Math.sin(a)], q = []; for (let k = 0; k <= 3; k++) { const t = k / 3; q.push(add(p, [d[0] * L * t, d[1] * L * t - 0.25 * L * t * t, d[2] * L * t])); } m.straw.strip(q, (t) => 0.011 * (1.15 - t), { mask: rnd(), normal: norm([d[0] * 0.5, 0.8, d[2] * 0.5]) }); }

function haystack(m, p, r, h, n) {
  const S = (u, v) => { const a = u * TAU, k = Math.sqrt(1 - Math.pow(v, 2.3)) * (1 + 0.1 * Math.sin(v * 3.4)), d = 1 + 0.24 * fbm(Math.cos(a) * 1.6 + p[0], v * 2.4, Math.sin(a) * 1.6, 4); return [p[0] + Math.cos(a) * r * k * d, p[1] - 0.05 + v * h * (1 + 0.06 * Math.sin(a * 2)), p[2] + Math.sin(a) * r * k * d]; };
  m.straw.grid(56, 26, S, { flip: true, wrapU: true, uv: (u, v) => [u * r * 6.3, v * h], mask: 0.45 });
  for (let i = 0; i < n; i++) { const u = rnd(), v = Math.pow(rnd(), 1.2) * 0.97, a = S(u, v), b = S(u + 0.004, Math.max(0, v - 0.07)), out = norm(sub(a, [p[0], a[1] - 0.6, p[2]])); m.straw.strip([a, add(lerp3(a, b, 0.8), mul(out, 0.06)), add(b, mul(out, range(0.06, 0.2))), add(b, add(mul(out, range(0.05, 0.3)), [0, -0.12, 0]))], (t) => 0.017 * (1.1 - t), { mask: rnd(), normal: out }); }
  m.wood.tube([add(p, [0.4, h * 0.9, 0]), add(p, [0.52, h + 0.9, 0.05])], 0.04, { sides: 6 });
}

/** A stick: never straight, never the same thickness twice. */
function stick(M, a, b, r) { const s = rnd() * 50, n = 5, p = [], L = Math.hypot(...sub(b, a)); for (let i = 0; i <= n; i++) { const t = i / n, e = Math.sin(t * Math.PI) * L * 0.04; p.push(add(lerp3(a, b, t), [e * noise(t * 2 + s, 1), e * noise(t * 2 + s, 2), e * noise(t * 2 + s, 3)])); } M.tube(p, (t) => { const k = r * (1.1 - 0.3 * t) * (1 + 0.12 * noise(t * 5 + s, 4)); return [k, k]; }, { sides: 6, wobble: 0.18 }); }

function corral(m) {
  const run = (pts, H, rails) => { for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i]; stick(m.wood, G(x, z, -0.2), add(G(x, z), [range(-0.08, 0.08), H + range(-0.1, 0.18), range(-0.08, 0.08)]), range(0.05, 0.075)); if (i) for (let r = 0; r < rails; r++) { const y = lerp(0.32, H - 0.12, r / (rails - 1)), [a, b] = pts[i - 1]; if (rnd() < 0.05) continue; stick(m.wood, G(a + range(-0.1, 0.1), b + 0.07, y + range(-0.09, 0.09)), G(x + range(-0.1, 0.1), z + 0.07, y + range(-0.09, 0.09)), range(0.032, 0.046)); } } };
  const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n) + range(-0.1, 0.1), lerp(a[1], b[1], i / n) + range(-0.1, 0.1)]);
  run(line([-19.4, -29.6], [-9.0, -27.6], 5), 1.35, 4); run(line([-9.0, -27.6], [-7.6, -33.0], 3), 1.35, 4);
  run(line([8.4, -31.5], [20.5, -30.2], 6), 1.3, 3); run(line([-34, -44], [-20.5, -50], 6), 1.25, 3); run(line([7, -56], [28, -60], 9), 1.2, 3);
  const [cx, , cz] = BED.p; run(line([cx - 1.95, cz - 2.95], [cx + 1.95, cz - 2.95], 3), 0.62, 2); run(line([cx + 1.95, cz - 2.95], [cx + 2.05, cz + 2.4], 3), 0.6, 2); // low rail round the bed
}
/** кермеге: two posts and a rope for tying horses. */
function hitch(m) {
  const a = [-7.9, -20.6], b = [-4.9, -21.9]; for (const [x, z] of [a, b]) { stick(m.wood, G(x, z, -0.3), G(x + 0.05, z, 1.75), 0.075); stick(m.wood, G(x - 0.55, z + 0.2, 0), G(x + 0.02, z, 1.2), 0.045); }
  const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push(G(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 1.58 - 0.12 * Math.sin(t * Math.PI))); } m.rope.tube(p, 0.014, { sides: 5, wobble: 0.3 });
}
/** жерошақ: an iron қазан on its stand, and the firewood by it. */
function hearth(m) {
  const [x, , z] = HEARTH, y = heightAt(x, z), I = m.iron;
  I.grid(32, 12, (u, v) => { const b = v * Math.PI / 2, r = 0.36 * Math.sin(b); return [x + Math.cos(u * TAU) * r, y + 0.62 - 0.27 * Math.cos(b), z + Math.sin(u * TAU) * r]; }, { wrapU: true, flip: true, mask: 0.2 });
  I.grid(32, 1, (u, v) => { const r = 0.36 + v * 0.045; return [x + Math.cos(u * TAU) * r, y + 0.625, z + Math.sin(u * TAU) * r]; }, { wrapU: true, mask: 0.6, flip: true });
  m.wood.grid(24, 6, (u, v) => { const r = 0.37 * (1 - v); return [x + Math.cos(u * TAU) * r, y + 0.7 - 0.06 * (1 - v) * (1 - v), z + Math.sin(u * TAU) * r]; }, { wrapU: true, mask: 0.5, flip: true, uv: (u, v, p) => [p[0], p[2]] });
  m.wood.tube([[x - 0.1, y + 0.72, z], [x + 0.1, y + 0.72, z]], [0.02, 0.03], { sides: 4, hard: true });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; I.tube([[x + Math.cos(a) * 0.4, y - 0.05, z + Math.sin(a) * 0.4], [x + Math.cos(a) * 0.33, y + 0.6, z + Math.sin(a) * 0.33]], 0.013, { sides: 5 }); }
  const ring = []; for (let i = 0; i <= 28; i++) ring.push([x + Math.cos(i / 28 * TAU) * 0.35, y + 0.5, z + Math.sin(i / 28 * TAU) * 0.35]); I.tube(ring, 0.012, { sides: 5, cap: false });
  for (let i = 0; i < 6; i++) { const a = i * 1.1; stick(m.wood, [x + Math.cos(a) * 0.5, y + 0.06, z + Math.sin(a) * 0.5], [x + Math.cos(a) * 0.06, y + 0.14, z + Math.sin(a) * 0.06], 0.025); }
  for (let i = 0; i < 16; i++) { const l = y + 0.05 + Math.floor(i / 5) * 0.075; stick(m.wood, [x - 1.5 + range(-0.25, 0.25), l, z - 0.5 + range(-0.1, 0.1)], [x - 0.95 + range(-0.25, 0.25), l, z + 0.15 + range(-0.1, 0.1)], range(0.03, 0.045)); }
}

/** The power line that walks off to the horizon. */
function poles(m) {
  const tops = []; for (let i = 0; i < 9; i++) {
    const x = 10.2 - i * 0.55 - (i > 5 ? (i - 5) * 0.8 : 0), z = -14.5 - i * 27, y = heightAt(x, z), lean = [range(-0.12, 0.12), range(-0.1, 0.1)], H = 7.4, far = i > 3, k0 = far ? 2 : 6;
    m.wood.tube(Array.from({ length: k0 + 1 }, (_, k) => [x + lean[0] * k / k0, y - 0.3 + H * k / k0, z + lean[1] * k / k0]), (t) => [lerp(0.14, 0.095, t), lerp(0.14, 0.095, t)], { sides: far ? 5 : 9, wobble: 0.07 });
    m.white.block([0.2, 1.7, 0.2], { place: (q) => add(q, [x + 0.21, y + 0.6, z]), r: 0.015, step: 0.4, mask: 0.55 }); // concrete stub
    const Y = y + H - 0.62; m.wood.tube([[x - 0.75, Y, z], [x + 0.85, Y + 0.02, z]], [0.05, 0.06], { sides: 4, hard: true });
    tops.push([-0.65, 0.12, 0.75].map((o) => { m.iron.tube([[x + o, Y + 0.05, z], [x + o, Y + 0.17, z]], 0.011, { sides: 4 }); m.white.tube([[x + o, Y + 0.16, z], [x + o, Y + 0.24, z], [x + o, Y + 0.29, z]], (t) => [lerp(0.045, 0.028, t), lerp(0.045, 0.028, t)], { sides: far ? 4 : 8, mask: 0 }); return [x + o, Y + 0.21, z]; }));
  }
  const wire = (a, b, n, r) => { const p = []; for (let j = 0; j <= n; j++) { const t = j / n, q = lerp3(a, b, t); p.push([q[0], q[1] - 2.9 * t * (1 - t), q[2]]); } m.iron.tube(p, r, { sides: 3, mask: 0.3, cap: false }); };
  for (let k = 0; k < 3; k++) { wire(tops[0][k], add(tops[0][k], [0.6, 0, 27]), 10, 0.008); for (let i = 0; i < 8; i++) wire(tops[i][k], tops[i + 1][k], 14, 0.007 + i * 0.003); }
}

/** Far neighbours, simple enough to vanish into the haze. */
function farHouses(m) {
  for (const [x, z, yaw, s] of [[-31, -92, 0.3, 1], [-15, -128, -0.15, 0.95], [-52, -118, 0.5, 1.05], [18, -108, 0.2, 0.9], [34, -138, -0.3, 1], [1, -168, 0.4, 1], [-76, -150, 0.1, 1], [58, -175, 0.3, 1.1]]) {
    const B = at(G(x, z), yaw), w = 10.5 * s, d = 6 * s, h = 2.5, r = 1.6;
    m.white.block([w, h, d], { place: (q) => B(add(q, [0, h / 2, 0])), r: 0.05, step: 2.2, mask: 0.25, faces: "xXzZ" });
    for (const e of [-1, 1]) { m.slate.grid(5, 1, (u, v) => B([(u - 0.5) * (w + 0.8), h + r * (1 - v), e * (d / 2 + 0.4) * v]), { flip: e > 0, uv: (u, v) => [u * w, v * 3], mask: 0.3 + 0.5 * rnd() }); m.wood.grid(2, 1, (u, v) => B([e * (w / 2 + 0.02), h + v * r * (1 - Math.abs(u * 2 - 1)), (u - 0.5) * d]), { mask: 0.5, flip: e > 0 }); }
    for (const o of [-0.33, -0.08, 0.3]) m.dark.block([0.9, 1.1, 0.04], { place: (q) => B(add(q, [o * w, 1.4, d / 2 + 0.02])), r: 0.002, step: 1, faces: "Z", mask: 0.4 });
    m.white.block([0.6, 1.2, 0.5], { place: (q) => B(add(q, [w * 0.15, h + r + 0.1, 0])), r: 0.03, step: 1, mask: 0.6 });
  }
}

/** Grass, denser where the camera passes. Kind 0 tuft, 1 feather grass. */
export function grass() {
  reseed(4242);
  const out = [], put = (x, z, kind, s) => {
    const d = dirtAt(x, z); if (rnd() < smooth(0.12, 0.6, d)) return;
    if (bedDist(x, z) < 0.12 || Math.hypot(x, z) < 3.3 || Math.hypot(x - YURT.p[0], z - YURT.p[2]) < 3.18 || boxDist(x, z, HOUSE) < 0.15 || boxDist(x, z, BARN) < 0.1) return;
    const walk = Math.min(segDist(x, z, [0.35, -7.4], [0.95, -10.2]), segDist(x, z, [0.95, -10.2], [1.6, -12.4])); if (walk < (kind ? 1.15 : 0.32)) return; // the camera passes here
    const patch = 0.5 + fbm(x * 0.22, z * 0.22, 9, 3);
    out.push({ p: [x, heightAt(x, z) - 0.012, z], rot: rnd(), s: s * lerp(0.5, 1.2, clamp(patch * 0.6 + 0.4 * (0.5 + noise(x * 1.5, z * 1.5, 14)))) * range(0.6, 1.35) * lerp(1, 0.5, d), tint: clamp(patch * 0.35 + 0.3 * (0.5 + 0.8 * noise(x * 0.9, z * 0.9, 21)) + rnd() * 0.5 - 0.06), kind });
  };
  for (let i = 0; i < 30000; i++) { // polar scatter from the resting camera: constant count per ring
    const r = 1.2 + 62 * Math.pow(rnd(), 1.75), a = range(-0.82, 0.82), x = Math.sin(a) * r, z = -6.2 - Math.cos(a) * r;
    put(x, z, noise(x * 0.16, z * 0.16, 31) > 0.08 && rnd() < 0.15 ? 1 : 0, 1 + 0.012 * r);
  }
  for (let i = 0; i < 5600; i++) put(range(-5.5, 5.5), range(-9.4, -3.1), rnd() < 0.13 ? 1 : 0, 0.95);
  for (let i = 0; i < 6500; i++) put(BED.p[0] + range(-3.6, 3.4), BED.p[2] + range(-3.6, 4.6), rnd() < 0.1 ? 1 : 0, 0.85);
  for (let i = 0; i < 700; i++) { const a = rnd() * TAU, r = 3.2 + rnd() * 0.35; put(YURT.p[0] + Math.sin(a) * r, YURT.p[2] + Math.cos(a) * r, 0, 1.1); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } // shuffled, so any prefix is an even thinning
  return out;
}
