import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { Mesh, at, cross, norm, sub, mul, add } from "./kit.mjs";

// The real printed parts, from hardware/probe_mini/out (millimetres, already in assembly position).
const DIR = process.env.AUL_STL ?? fileURLToPath(new URL("../../hardware/probe_mini/out/", import.meta.url));
const PARTS = { "1_Body": 0, "4_Handle": 0, "12_Electrode_Cap_Holder": 0, "13_Electrode_Clip": 0, "2_Lid": 0.5, "5_Sensor_Head": 1, "16_Plug_TypeC_Charge": 1, "17_Plug_TypeC_ESP32": 1 };
const CREASE = Math.cos(36 * Math.PI / 180);

export function loadProbe(place) {
  const M = new Mesh((i, m) => (m.mask[i] < 0.25 ? [0.05, 0.16, 0.05] : m.mask[i] < 0.75 ? [0.7, 0.17, 0.03] : [0.03, 0.03, 0.032]));
  const put = at([place.p[0], place.p[1] + 0.002, place.p[2]], place.yaw);
  for (const [name, mask] of Object.entries(PARTS)) {
    const b = fs.readFileSync(DIR + name + ".stl"), n = b.readUInt32LE(80), tris = [];
    const split = (a, c, d) => { // long flat faces need inner vertices to hold baked light
      const e = [[a, c, d], [c, d, a], [d, a, c]].map((t) => [Math.hypot(...sub(t[0], t[1])), t]).sort((x, y) => y[0] - x[0])[0];
      if (e[0] < 0.026) return tris.push([a, c, d]); const [p, q, r] = e[1], m = mul(add(p, q), 0.5); split(p, m, r); split(m, q, r);
    };
    for (let i = 0; i < n; i++) { const o = 96 + 50 * i, v = [0, 1, 2].map((k) => [b.readFloatLE(o + k * 12) / 1000, b.readFloatLE(o + k * 12 + 8) / 1000, -b.readFloatLE(o + k * 12 + 4) / 1000]); split(...v); }
    const key = (p) => p.map((v) => Math.round(v * 4e4)).join(), near = new Map(), F = tris.map((t) => cross(sub(t[1], t[0]), sub(t[2], t[0])));
    tris.forEach((t, i) => t.forEach((p) => { const k = key(p); near.has(k) ? near.get(k).push(i) : near.set(k, [i]); }));
    const seen = new Map();
    tris.forEach((t, i) => { const fn = norm(F[i]); if (Math.hypot(...F[i]) < 1e-12) return; t.forEach((p) => {
      let s = [0, 0, 0]; for (const j of near.get(key(p))) { const g = norm(F[j]); if (g[0] * fn[0] + g[1] * fn[1] + g[2] * fn[2] > CREASE) s = add(s, F[j]); }
      s = norm(s); const k = key(p) + "|" + s.map((v) => Math.round(v * 60)).join(); let id = seen.get(k);
      if (id === undefined) { id = M.count; seen.set(k, id); const w = put(p), q = put(add(p, s)); M.pos.push(...w); M.nor.push(...sub(q, w)); M.uv.push(p[0] + p[2], p[1]); M.mask.push(mask); }
      M.idx.push(id);
    }); });
  }
  return M;
}
