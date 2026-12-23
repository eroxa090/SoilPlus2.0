// Worker: gathers bounced light at every vertex by casting rays through the whole aul.
import { parentPort, workerData } from "node:worker_threads";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";

const { pos, nor, idx, alb, inside, open, A, B, prevA, prevB, sunVis, env, sun, key, E_SUN, E_KEY, door } = workerData;
const geo = new BufferGeometry();
geo.setAttribute("position", new BufferAttribute(pos, 3)); geo.setIndex(new BufferAttribute(idx.slice(), 1));
const bvh = new MeshBVH(geo, { maxLeafSize: 8, maxDepth: 64 }), index = geo.index.array;
const ray = new Ray(new Vector3(), new Vector3());

const GROUND = [0.62, 0.42, 0.22];
export function sky(x, y, z, out) {
  if (y < 0) { out[0] = GROUND[0]; out[1] = GROUND[1]; out[2] = GROUND[2]; return; }
  const az = Math.atan2(x, -z), u = ((env.az + az - sun.az) / (Math.PI * 2) % 1 + 1) % 1, v = Math.acos(Math.min(1, y)) / Math.PI;
  const i = (Math.min(env.h - 1, Math.floor(v * env.h)) * env.w + Math.floor(u * env.w) % env.w) * 3;
  out[0] = env.d[i]; out[1] = env.d[i + 1]; out[2] = env.d[i + 2];
}
const hitAt = (o, d) => { ray.origin.set(o[0], o[1], o[2]); ray.direction.set(d[0], d[1], d[2]); return bvh.raycastFirst(ray, DoubleSide, 0.002); };
const start = (i, k = 0.008) => [pos[i * 3] + nor[i * 3] * k, pos[i * 3 + 1] + nor[i * 3 + 1] * k, pos[i * 3 + 2] + nor[i * 3 + 2] * k];

parentPort.on("message", ({ from, to, stage, rays, seed }) => {
  let s = seed; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const c = [0, 0, 0], a = new Vector3(), b = new Vector3(), cc = new Vector3(), q = new Vector3();
  for (let i = from; i < to; i++) {
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    if (stage === "sun") {
      const L = inside[i] ? key : sun, cosT = nx * L.d[0] + ny * L.d[1] + nz * L.d[2], side = open[i] ? Math.abs(cosT) : Math.max(0, cosT);
      sunVis[i] = side > 0 && !hitAt(start(i, cosT < 0 ? -0.01 : 0.01), L.d) ? side : 0; continue;
    }
    // tangent frame
    const sg = nz >= 0 ? 1 : -1, k = -1 / (sg + nz), m = nx * ny * k, T = [1 + sg * nx * nx * k, sg * m, -sg * nx], U = [m, sg + ny * ny * k, -ny];
    const o = start(i), sum = [0, 0, 0, 0, 0, 0], jx = rnd(), jy = rnd(), g = Math.round(Math.sqrt(rays));
    for (let r = 0; r < g * g; r++) {
      const r1 = ((r % g) + jx * 0.5 + rnd() * 0.5) / g, r2 = (Math.floor(r / g) + jy * 0.5 + rnd() * 0.5) / g, rad = Math.sqrt(r1), ph = r2 * Math.PI * 2, x = rad * Math.cos(ph), y = rad * Math.sin(ph), z = Math.sqrt(1 - r1);
      const d = [T[0] * x + U[0] * y + nx * z, T[1] * x + U[1] * y + ny * z, T[2] * x + U[2] * y + nz * z], h = hitAt(o, d);
      let toB = 0; const inn = inside[i];
      if (!h) { sky(d[0], d[1], d[2], c); if (inn) toB = through(o, d) ? 3 : 0; }
      else {
        const f = h.faceIndex * 3, i0 = index[f], i1 = index[f + 1], i2 = index[f + 2];
        a.fromArray(pos, i0 * 3); b.fromArray(pos, i1 * 3); cc.fromArray(pos, i2 * 3); bary(h.point, a, b, cc, q);
        const E = inside[i0] ? E_KEY : E_SUN, v = (sunVis[i0] * q.x + sunVis[i1] * q.y + sunVis[i2] * q.z) / Math.PI;
        if (inn && inside[i0]) { for (let n = 0; n < 3; n++) { sum[n] += alb[i0 * 3 + n] * (v * E[n] + prevA[i0 * 3 + n] * q.x + prevA[i1 * 3 + n] * q.y + prevA[i2 * 3 + n] * q.z); sum[n + 3] += alb[i0 * 3 + n] * (prevB[i0 * 3 + n] * q.x + prevB[i1 * 3 + n] * q.y + prevB[i2 * 3 + n] * q.z); } continue; }
        for (let n = 0; n < 3; n++) c[n] = alb[i0 * 3 + n] * (v * E[n] + (prevA[i0 * 3 + n] + prevB[i0 * 3 + n]) * q.x + (prevA[i1 * 3 + n] + prevB[i1 * 3 + n]) * q.y + (prevA[i2 * 3 + n] + prevB[i2 * 3 + n]) * q.z);
        if (inn) toB = 3;
      }
      sum[toB] += c[0]; sum[toB + 1] += c[1]; sum[toB + 2] += c[2];
    }
    for (let n = 0; n < 3; n++) { A[i * 3 + n] = sum[n] / (g * g); B[i * 3 + n] = sum[n + 3] / (g * g); }
  }
  parentPort.postMessage("done");
});
function through(o, d) { if (d[2] > -1e-4) return false; const t = (door.z - o[2]) / d[2], x = o[0] + d[0] * t, y = o[1] + d[1] * t; return Math.abs(x) < door.w && y < door.h; }
function bary(p, a, b, c, out) {
  const v0x = b.x - a.x, v0y = b.y - a.y, v0z = b.z - a.z, v1x = c.x - a.x, v1y = c.y - a.y, v1z = c.z - a.z, v2x = p.x - a.x, v2y = p.y - a.y, v2z = p.z - a.z;
  const d00 = v0x * v0x + v0y * v0y + v0z * v0z, d01 = v0x * v1x + v0y * v1y + v0z * v1z, d11 = v1x * v1x + v1y * v1y + v1z * v1z, d20 = v2x * v0x + v2y * v0y + v2z * v0z, d21 = v2x * v1x + v2y * v1y + v2z * v1z, den = d00 * d11 - d01 * d01 || 1;
  const v = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den; out.set(1 - v - w, v, w);
}
