// Small geometry kit: every shape comes out slightly crooked on purpose.

let seed = 20261;
export const reseed = (s) => { seed = s; };
export function rnd() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (a, b) => a + (b - a) * rnd();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
/** Value noise in -1..1. */
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(X + i, Y + j, Z + k);
  return 2 * l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
export const fbm = (x, y = 0, z = 0, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; z = z * 2.03 + 7.9; a *= 0.5; } return s; };

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Place a local frame at p, turned by yaw (radians, counter-clockwise from above). */
export const at = (p, yaw = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (q) => [p[0] + q[0] * c + q[2] * s, p[1] + q[1], p[2] - q[0] * s + q[2] * c]; };

export class Mesh {
  constructor(albedo, opts = {}) { this.albedo = albedo; this.opts = opts; this.pos = []; this.nor = []; this.uv = []; this.mask = []; this.idx = []; }
  get count() { return this.pos.length / 3; }

  /** Smooth surface from a parametric function; wrapU welds the seam's normals. */
  grid(nu, nv, fn, { uv = (u, v) => [u, v], mask = 0, wrapU = false, flip = false, skip } = {}) {
    const base = this.count, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const N = P.map(() => [0, 0, 0]), W = nu + 1, tri = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (skip && skip((i + 0.5) / nu, (j + 0.5) / nv)) continue;
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      for (const t of flip ? [[a, c, b], [b, c, d]] : [[a, b, c], [b, d, c]]) {
        const n = cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]]));
        for (const k of t) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
        tri.push(...t);
      }
    }
    if (wrapU) for (let j = 0; j <= nv; j++) { const a = N[j * W], b = N[j * W + nu], s = add(a, b); N[j * W] = s; N[j * W + nu] = s; }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * W + i, n = norm(N[k]);
      this.pos.push(...P[k]); this.nor.push(...n); this.uv.push(...uv(i / nu, j / nv, P[k]));
      this.mask.push(typeof mask === "function" ? mask(i / nu, j / nv, P[k]) : mask);
    }
    for (const t of tri) this.idx.push(base + t);
    return this;
  }

  /** Pole or rope along a path. section(t) gives [half width, half height]; hard makes a squared timber. */
  tube(path, section, { sides = 6, hard = false, mask = rnd(), wobble = 0, up = [0, 1, 0], cap = true, uv0 = rnd() * 9 } = {}) {
    const n = path.length, sec = typeof section === "function" ? section : () => (Array.isArray(section) ? section : [section, section]);
    { const d = norm(sub(path[n - 1], path[0])); if (Math.abs(dot(d, up)) > 0.94) up = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; } // a pole needs a reference across it, or it twists
    const rings = [], frames = []; let len = 0; const L = [0];
    for (let i = 1; i < n; i++) { len += Math.hypot(...sub(path[i], path[i - 1])); L.push(len); }
    for (let i = 0; i < n; i++) {
      const T = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
      let S = cross(T, up); if (Math.hypot(...S) < 1e-3) S = cross(T, [1, 0, 0.01]); S = norm(S);
      frames.push([T, S, norm(cross(S, T))]);
    }
    const ang = [];
    for (let k = 0; k < sides; k++) ang.push((k + 0.5) / sides * Math.PI * 2);
    const sq = Math.SQRT2;
    for (let i = 0; i < n; i++) {
      const [hw, hh] = sec(i / (n - 1)), [, S, U] = frames[i], ring = [];
      for (let k = 0; k < sides; k++) {
        const j = 1 + wobble * noise(L[i] * 3 + uv0 * 17, k * 0.7, uv0), q = hard && sides === 4 ? sq : 1;
        const c = Math.cos(ang[k]) * hw * q * j, s = Math.sin(ang[k]) * hh * q * j;
        ring.push(add(path[i], add(mul(S, c), mul(U, s))));
      }
      rings.push(ring);
    }
    const face = (k) => { // hard edges split every side
      const b = this.count, k2 = (k + 1) % sides;
      for (let i = 0; i < n; i++) for (const [kk, e] of [[k, 0], [k2, 1]]) {
        const o = rings[i][kk], [, S, U] = frames[i]; let nn;
        if (hard) { const am = (k + 1) / sides * Math.PI * 2; nn = add(mul(S, Math.cos(am)), mul(U, Math.sin(am))); } else nn = norm(sub(o, path[i]));
        this.pos.push(...o); this.nor.push(...nn); const [hw] = sec(i / (n - 1)); this.uv.push(L[i] + uv0, (k + e) / sides * hw * 6.3 + uv0 * 3); this.mask.push(mask);
      }
      for (let i = 0; i < n - 1; i++) { const a = b + i * 2; this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    };
    if (hard) for (let k = 0; k < sides; k++) face(k);
    else {
      const b = this.count;
      for (let i = 0; i < n; i++) for (let k = 0; k <= sides; k++) { const o = rings[i][k % sides], [hw] = sec(i / (n - 1)); this.pos.push(...o); this.nor.push(...norm(sub(o, path[i]))); this.uv.push(L[i] + uv0, k / sides * hw * 6.3 + uv0 * 3); this.mask.push(mask); }
      const W = sides + 1;
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = b + i * W + k; this.idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    }
    if (cap) for (const e of [0, n - 1]) {
      const T = e ? frames[e][0] : mul(frames[e][0], -1), b = this.count;
      this.pos.push(...path[e]); this.nor.push(...T); this.uv.push(uv0, uv0); this.mask.push(mask);
      for (let k = 0; k < sides; k++) { this.pos.push(...rings[e][k]); this.nor.push(...T); this.uv.push(uv0 + Math.cos(ang[k]) * 0.04, uv0 + Math.sin(ang[k]) * 0.04); this.mask.push(mask); }
      for (let k = 0; k < sides; k++) { const a = b + 1 + k, c = b + 1 + (k + 1) % sides; e ? this.idx.push(b, a, c) : this.idx.push(b, c, a); }
    }
    return this;
  }

  /** Box with rounded corners, hand-made wobble and enough vertices to hold baked light. */
  block(size, { place = (q) => q, r = 0.04, step = 0.4, wobble = 0, mask = 0, faces = "xXyYzZ", freq = 0.6, seedAt = 0 } = {}) {
    const h = size.map((s) => s / 2), base = this.count;
    const defs = { x: [0, -1], X: [0, 1], y: [1, -1], Y: [1, 1], z: [2, -1], Z: [2, 1] };
    for (const f of faces) {
      const [ax, sg] = defs[f], ua = (ax + 1) % 3, va = (ax + 2) % 3;
      const split = (s) => { const n = Math.max(1, Math.round((s - 2 * r) / step)), o = r > 0.004 ? [-s / 2, -s / 2 + r * 0.4, -s / 2 + r] : [-s / 2]; for (let i = r > 0.004 ? 1 : 1; i < n; i++) o.push(-s / 2 + r + (s - 2 * r) * i / n); return o.concat(r > 0.004 ? [s / 2 - r, s / 2 - r * 0.4, s / 2] : [s / 2]); };
      const U = split(size[ua]), V = split(size[va]), b0 = this.count, W = U.length;
      for (const v of V) for (const u of U) {
        const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[ua] = u; p[va] = v;
        const c = p.map((x, i) => clamp(x, -h[i] + r, h[i] - r)); let n = sub(p, c);
        n = Math.hypot(...n) < 1e-6 ? [0, 0, 0].map((_, i) => (i === ax ? sg : 0)) : norm(n);
        let q = add(c, mul(n, r));
        if (r <= 0.004) { q = p; n = [0, 0, 0].map((_, i) => (i === ax ? sg : 0)); }
        if (wobble) { const w = wobble * fbm(q[0] * freq + seedAt, q[1] * freq, q[2] * freq, 3) * 2; q = add(q, mul(n, w)); }
        const O = place([0, 0, 0]), P = place(q), Nn = norm(sub(place(n), O));
        this.pos.push(...P); this.nor.push(...Nn);
        this.uv.push(ax === 1 ? q[0] : ax === 0 ? q[2] : q[0], ax === 1 ? q[2] : q[1]);
        this.mask.push(typeof mask === "function" ? mask(q, n) : mask);
      }
      for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = b0 + j * W + i, b = a + 1, c = a + W, d = c + 1; sg > 0 ? this.idx.push(a, b, c, b, d, c) : this.idx.push(a, c, b, b, c, d); }
    }
    if (wobble) this.renormal(base);
    return this;
  }

  /** Recompute normals from faces, welding vertices that share a position. */
  renormal(from = 0) {
    const acc = new Map(), key = (i) => `${Math.round(this.pos[i * 3] * 2000)},${Math.round(this.pos[i * 3 + 1] * 2000)},${Math.round(this.pos[i * 3 + 2] * 2000)}`;
    const p = (i) => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]];
    for (let t = 0; t < this.idx.length; t += 3) {
      const [a, b, c] = [this.idx[t], this.idx[t + 1], this.idx[t + 2]]; if (a < from) continue;
      const n = cross(sub(p(b), p(a)), sub(p(c), p(a)));
      for (const i of [a, b, c]) { const k = key(i), s = acc.get(k); s ? (s[0] += n[0], s[1] += n[1], s[2] += n[2]) : acc.set(k, [...n]); }
    }
    for (let i = from; i < this.count; i++) { const s = acc.get(key(i)); if (s) { const n = norm(s); this.nor[i * 3] = n[0]; this.nor[i * 3 + 1] = n[1]; this.nor[i * 3 + 2] = n[2]; } }
  }

  /** Flat curved strip, two-sided: straw, leaf, tassel. */
  strip(path, width, { side, mask = rnd(), normal } = {}) {
    const b = this.count, n = path.length;
    for (let i = 0; i < n; i++) {
      const T = norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])), S = side ?? norm(cross(T, [0.3, 1, 0.2])), w = typeof width === "function" ? width(i / (n - 1)) : width;
      const N = normal ?? norm(cross(S, T));
      for (const e of [-1, 1]) { this.pos.push(...add(path[i], mul(S, e * w))); this.nor.push(...N); this.uv.push(i / (n - 1), e * 0.5 + 0.5); this.mask.push(mask); }
      if (i) { const a = b + i * 2 - 2; this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    return this;
  }
}
