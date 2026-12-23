// node scripts/hero-aul/bake.mjs [rays]
// Builds the aul, path-traces its bounced light, and packs everything into public/hero-aul/aul.bin (gzip).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { gzipSync } from "node:zlib";
import { build, grass, CHIMNEY, HEARTH, PROBE } from "./world.mjs";
import { readHDR } from "./hdr.mjs";
import { buildProbe } from "./probe.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../public/hero-aul/aul.bin");
const rays = Number(process.argv[2] ?? 256), t0 = Date.now(), D = Math.PI / 180;

/* ---- light: keep the directions and colours equal to those in components/hero/aul/scene/stage.ts */
const dirOf = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)];
const sun = { az: 108 * D, d: dirOf(108, 13) }, key = { d: dirOf(118, 56) };
const E_SUN = [20, 12.2, 6], E_KEY = [17, 13, 8.8];
const HDR = path.join(process.env.AUL_SCANS ?? path.join(here, "../../../assets/polyhaven/"), "evening_field_2k.hdr");
const full = readHDR(HDR), W = 128, H = 64, small = new Float32Array(W * H * 3);
for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) { const i = (Math.floor(y / full.h * H) * W + Math.floor(x / full.w * W)) * 3, j = (y * full.w + x) * 3, k = W * H / (full.w * full.h); small[i] += full.d[j] * k * 0.86; small[i + 1] += full.d[j + 1] * k * 0.88; small[i + 2] += full.d[j + 2] * k * 0.95; }

/* ---- gather */
const meshes = build(), names = Object.keys(meshes), blades = grass();
Object.assign(meshes, buildProbe(PROBE)); names.push("probe", "electrode", "strap");
const total = names.reduce((s, k) => s + meshes[k].count, 0) + blades.length;
const sab = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT));
const pos = sab(Float32Array, total * 3), nor = sab(Float32Array, total * 3), alb = sab(Float32Array, total * 3), inside = sab(Uint8Array, total), open = sab(Uint8Array, total);
const [A, B, prevA, prevB] = [0, 0, 0, 0].map(() => sab(Float32Array, total * 3)), sunVis = sab(Float32Array, total);
const span = {}, faces = []; let base = 0;
for (const k of names) {
  const M = meshes[k], put = M.opts.place; span[k] = base; pos.set(M.pos, base * 3); nor.set(M.nor, base * 3);
  if (put) { const o = put([0, 0, 0]); for (let i = 0; i < M.count; i++) { const at = (base + i) * 3; pos.set(put(M.pos.slice(i * 3, i * 3 + 3)), at); nor.set(put(M.nor.slice(i * 3, i * 3 + 3)).map((v, c) => v - o[c]), at); } }
  for (let i = 0; i < M.count; i++) { const a = typeof M.albedo === "function" ? M.albedo(i, M) : M.albedo; alb.set(a, (base + i) * 3); inside[base + i] = M.opts.inside ? 1 : 0; open[base + i] = /leaf|straw/i.test(k) ? 1 : 0; }
  if (k !== "face") for (const i of M.idx) faces.push(i + base); base += M.count;
}
span.grass = base; blades.forEach((g, i) => { pos.set([g.p[0], g.p[1] + 0.16 * g.s, g.p[2]], (base + i) * 3); nor.set([0, 1, 0], (base + i) * 3); });
const idx = sab(Uint32Array, faces.length); idx.set(faces);
console.log(`${total} vertices, ${faces.length / 3} triangles, ${blades.length} tufts`);

/* ---- trace */
const n = os.availableParallelism(), data = { pos, nor, idx, alb, inside, open, A, B, prevA, prevB, sunVis, env: { w: W, h: H, d: small, az: 217.4 * D }, sun, key, E_SUN, E_KEY, door: { z: -3, w: 0.5, h: 1.62 } };
const crew = Array.from({ length: n }, () => new Worker(new URL("./light.mjs", import.meta.url), { workerData: data }));
async function pass(stage, r) {
  const size = 2500, jobs = []; for (let i = 0; i < total; i += size) jobs.push({ from: i, to: Math.min(total, i + size), stage, rays: r, seed: i + r * 7 });
  await Promise.all(crew.map((w) => new Promise((ok, bad) => { w.on("error", bad); const next = () => { const j = jobs.pop(); if (!j) { w.removeAllListeners("message"); return ok(); } w.postMessage(j); }; w.removeAllListeners("message"); w.on("message", next); next(); })));
  if (stage === "sky") { prevA.set(A); prevB.set(B); }
  console.log(stage, r, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
await pass("sun", 1); await pass("sky", 36); await pass("sky", 49); await pass("sky", 64); await pass("sky", rays);
crew.forEach((w) => w.terminate());

/* ---- pack: quantise, delta, split into byte planes, gzip */
const chunks = [], header = { meshes: [], at: { probe: PROBE, hearth: HEARTH, chimney: CHIMNEY } }; let offset = 0;
const push = (u8) => { const at = offset; chunks.push(u8); offset += u8.length; return at; };
const plane16 = (get, count, comps) => { // min/max per component, delta between neighbours, low and high bytes apart
  const lo = [], hi = [], bytes = new Uint8Array(count * comps * 2);
  for (let c = 0; c < comps; c++) { let a = Infinity, b = -Infinity; for (let i = 0; i < count; i++) { const v = get(i, c); if (v < a) a = v; if (v > b) b = v; } lo.push(a); hi.push(b - a || 1); let last = 0; for (let i = 0; i < count; i++) { const q = Math.round((get(i, c) - a) / (b - a || 1) * 65535), d = (q - last) & 65535; last = q; bytes[c * count * 2 + i] = d & 255; bytes[c * count * 2 + count + i] = d >> 8; } }
  return { at: push(bytes), lo, size: hi };
};
const plane8 = (get, count, comps) => { const bytes = new Uint8Array(count * comps); for (let c = 0; c < comps; c++) { let last = 0; for (let i = 0; i < count; i++) { const q = get(i, c) & 255; bytes[c * count + i] = (q - last) & 255; last = q; } } return push(bytes); };
const oct = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z); let a = x / l, b = z / l; if (y < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)]; return [Math.round(a * 127), Math.round(b * 127)]; };
const enc = (v, scale) => Math.round(Math.sqrt(Math.min(1, v / scale)) * 255);
for (const k of names) {
  const M = meshes[k], b = span[k], count = M.count, scale = M.opts.inside ? 1 : 4;
  const N = Array.from({ length: count }, (_, i) => oct(M.nor[i * 3], M.nor[i * 3 + 1], M.nor[i * 3 + 2]));
  const e = { name: k, count, scale, pos: plane16((i, c) => M.pos[i * 3 + c], count, 3), nor: plane8((i, c) => N[i][c], count, 2), mask: plane8((i) => Math.round(Math.min(1, Math.max(0, M.mask[i])) * 255), count, 1), lit: plane8((i, c) => enc(A[(b + i) * 3 + c], scale), count, 3) };
  if (!["terrain", "soil", "frontSoil"].includes(k)) e.uv = plane16((i, c) => M.uv[i * 2 + c], count, 2);
  if (M.opts.inside) e.day = plane8((i, c) => enc(B[(b + i) * 3 + c], scale), count, 3);
  const bytes = []; let last = 0; for (const i of M.idx) { let d = i - last; last = i; d = d < 0 ? -d * 2 - 1 : d * 2; while (d > 127) { bytes.push((d & 127) | 128); d >>>= 7; } bytes.push(d); }
  e.idx = { at: push(Uint8Array.from(bytes)), bytes: bytes.length, count: M.idx.length }; header.meshes.push(e);
}
{ const count = blades.length, b = span.grass; header.grass = { count, scale: 4, pos: plane16((i, c) => blades[i].p[c], count, 3), look: plane8((i, c) => Math.round([blades[i].rot, blades[i].s / 3, blades[i].tint, blades[i].kind][c] * 255), count, 4), lit: plane8((i, c) => enc(A[(b + i) * 3 + c], 4), count, 3) }; }
const head = Buffer.from(JSON.stringify(header)), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
const gz = gzipSync(Buffer.concat([len, head, ...chunks]), { level: 9 }); fs.writeFileSync(out, gz);
console.log(`aul.bin ${(gz.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
