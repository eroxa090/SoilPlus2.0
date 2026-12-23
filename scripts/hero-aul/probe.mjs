import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { Mesh, at, cross, norm, sub, mul, add } from "./kit.mjs";

// The real printed parts, from hardware/probe_mini/out (millimetres, already in assembly position), plus the
// bought modules the CAD file only places: moisture board, DS18B20 sleeve, TDS needles, BNC plug, pH electrode.
const DIR = process.env.AUL_STL ?? fileURLToPath(new URL("../../hardware/probe_mini/out/", import.meta.url));
/** Mask in tenths picks the material in surfaces.ts: 0 green, 1 orange, 2 black print, 3 rubber, 4 steel, 5 ivory, 6 glass, 7 board. */
const GREEN = 0, ORANGE = 0.1, BLACK = 0.2, RUBBER = 0.3, STEEL = 0.4, IVORY = 0.5, GLASS = 0.6, BOARD = 0.7;
const PARTS = { "1_Body": GREEN, "4_Handle": GREEN, "5_Sensor_Head": GREEN, "12_Electrode_Cap_Holder": GREEN, "13_Electrode_Clip": GREEN, "2_Lid": ORANGE, "6_Blade_Guard": BLACK, "11_DS_Guard": ORANGE, "16_Plug_TypeC_Charge": BLACK, "17_Plug_TypeC_ESP32": BLACK };
const CREASE = Math.cos(36 * Math.PI / 180);
const tint = [[0.04, 0.15, 0.04], [0.6, 0.15, 0.03], [0.03, 0.03, 0.03], [0.02, 0.02, 0.02], [0.4, 0.4, 0.4], [0.4, 0.36, 0.28], [0.2, 0.25, 0.25], [0.12, 0.03, 0.02]];
const albedo = (i, m) => tint[Math.round(m.mask[i] * 10)];

/** Meshes stay in the probe's own frame; `place` says where they hang while their light is baked. */
export function buildProbe(place) {
  const put = at([place.p[0], place.p[1] + place.hang, place.p[2]], 0.35);
  const M = new Mesh(albedo, { place: put }), E = new Mesh(albedo, { place: put });
  for (const [name, mask] of Object.entries(PARTS)) stl(M, name, mask);
  const rod = (to, mask, x, y, z, r0, r1, h, sides = 24, axis = [0, 1, 0]) => { const c = [x, y, z], n = 6; to.tube(Array.from({ length: n + 1 }, (_, i) => add(c, mul(axis, h * (i / n - 0.5)))), (t) => { const r = r0 + (r1 - r0) * t; return [r, r]; }, { sides, mask, uv0: 0 }); };
  M.block([0.023, 0.0985, 0.001], { place: (q) => add(q, [0, -0.018, 0]), r: 0, step: 0.012, mask: BOARD });
  rod(M, STEEL, -0.032, -0.0215, 0, 0.003, 0.003, 0.051);
  rod(M, RUBBER, 0.032, 0.0225, 0, 0.006, 0.006, 0.044);
  for (const dx of [-0.0017, 0.0017]) rod(M, STEEL, 0.032 + dx, -0.003, 0, 0.00055, 0.00075, 0.006, 10);
  rod(M, STEEL, 0.0545, 0.11, 0.0079, 0.0048, 0.0048, 0.02, 24, [1, 0, 0]); rod(M, RUBBER, 0.068, 0.11, 0.0079, 0.0058, 0.005, 0.012, 24, [1, 0, 0]);
  M.block([0.003, 0.017, 0.012], { place: (q) => add(q, [0.051, 0.118, -0.016]), r: 0.0008, step: 0.01, mask: RUBBER });
  rod(E, IVORY, 0, 0.092, 0, 0.00925, 0.00925, 0.12, 32); rod(E, RUBBER, 0, 0.1545, 0, 0.00925, 0.0075, 0.005, 32); rod(E, RUBBER, 0, 0.165, 0, 0.0055, 0.003, 0.017);
  rod(E, RUBBER, 0, 0.03, 0, 0.0066, 0.00925, 0.005, 32); rod(E, GLASS, 0, 0.0175, 0, 0.006, 0.006, 0.02, 32);
  E.grid(28, 16, (u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(b) * 0.0066, 0.0066 + Math.sin(b) * 0.0066, Math.sin(a) * Math.cos(b) * 0.0066]; }, { wrapU: true, flip: true, mask: GLASS });
  return { probe: M, electrode: E, strap: strap(put) };
}

/** Leather: a loop round the arm, a ring, two straps under the grip. Origin where the ring hangs. */
function strap(put) {
  const y0 = 0.319, M = new Mesh((i, m) => (m.mask[i] > 0.7 ? [0.4, 0.4, 0.4] : [0.2, 0.085, 0.035]), { place: (q) => put([q[0], q[1] + y0, q[2]]) });
  const curve = (pts, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, P = (j) => pts[Math.max(0, Math.min(pts.length - 1, j))]; return [0, 1, 2].map((c) => { const [a, b, d, e] = [P(k - 1)[c], P(k)[c], P(k + 1)[c], P(k + 2)[c]]; return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f); }); });
  const band = (pts, n, w) => M.tube(curve(pts, n), [w, 0.0014], { sides: 4, hard: true, up: [0, 0.001, 1], mask: 0.3, uv0: 0 });
  // over the arm and back to the ring
  const loop = []; for (let i = 0; i <= 20; i++) { const a = -0.5 * Math.PI + (i / 20) * Math.PI * 2, r = 0.0205; loop.push([0, 0.071 + Math.sin(a) * r * (Math.sin(a) < 0 ? 2.6 : 1), Math.cos(a) * r * (Math.sin(a) < 0 ? 0.55 : 1)]); }
  M.tube(loop, [0.0014, 0.0095], { sides: 4, hard: true, up: [1, 0, 0], mask: 0.3, uv0: 0 });
  const ring = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; ring.push([Math.cos(a) * 0.0125, 0.006 + Math.sin(a) * 0.0125, 0]); } M.tube(ring, 0.0019, { sides: 8, mask: 0.9, cap: false });
  for (const s of [-1, 1]) { // front of the ring, round the grip, up the back
    const pts = [[0, -0.004, 0.001], [s * 0.012, -0.03, 0.01], [s * 0.026, -0.056, 0.0168], [s * 0.031, -0.075, 0.0172], [s * 0.032, -0.0905, 0.0145], [s * 0.032, -0.0985, 0.0], [s * 0.032, -0.0905, -0.0145], [s * 0.031, -0.075, -0.0172], [s * 0.026, -0.056, -0.0168], [s * 0.012, -0.03, -0.01], [0, -0.004, -0.001]];
    const c = curve(pts, 44); M.tube(c, [0.0014, 0.0078], { sides: 4, hard: true, up: [1, 0, 0.0001], mask: 0.3, uv0: 0 });
  }
  return M;
}

function stl(M, name, mask) {
  const b = fs.readFileSync(DIR + name + ".stl"), n = b.readUInt32LE(80), tris = [];
  const split = (a, c, d) => { // long flat faces need inner vertices to hold baked light
    const e = [[a, c, d], [c, d, a], [d, a, c]].map((t) => [Math.hypot(...sub(t[0], t[1])), t]).sort((x, y) => y[0] - x[0])[0];
    if (e[0] < 0.034) return tris.push([a, c, d]); const [p, q, r] = e[1], m = mul(add(p, q), 0.5); split(p, m, r); split(m, q, r);
  };
  for (let i = 0; i < n; i++) { const o = 96 + 50 * i, v = [0, 1, 2].map((k) => [b.readFloatLE(o + k * 12) / 1000, b.readFloatLE(o + k * 12 + 8) / 1000, -b.readFloatLE(o + k * 12 + 4) / 1000]); split(...v); }
  const key = (p) => p.map((v) => Math.round(v * 4e4)).join(), near = new Map(), F = tris.map((t) => cross(sub(t[1], t[0]), sub(t[2], t[0])));
  tris.forEach((t, i) => t.forEach((p) => { const k = key(p); near.has(k) ? near.get(k).push(i) : near.set(k, [i]); }));
  const inlay = (t) => name === "2_Lid" && t.every((q) => q[2] < 0.0299 && q[2] > 0.0285 && q[1] > 0.064 && q[1] < 0.08 && Math.abs(q[0]) < 0.04); // the engraved line, filled in cream
  const seen = new Map();
  tris.forEach((t, i) => { const fn = norm(F[i]); if (Math.hypot(...F[i]) < 1e-12) return; const tone = inlay(t) ? IVORY : mask; t.forEach((p) => {
    let s = [0, 0, 0]; for (const j of near.get(key(p))) { const g = norm(F[j]); if (g[0] * fn[0] + g[1] * fn[1] + g[2] * fn[2] > CREASE) s = add(s, F[j]); }
    s = norm(s); const k = key(p) + "|" + s.map((v) => Math.round(v * 60)).join() + tone; let id = seen.get(k);
    if (id === undefined) { id = M.count; seen.set(k, id); M.pos.push(...p); M.nor.push(...s); M.uv.push(Math.abs(s[2]) > 0.7 ? p[0] : p[2], p[1]); M.mask.push(tone); }
    M.idx.push(id);
  }); });
}
