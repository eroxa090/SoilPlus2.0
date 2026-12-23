import fs from "node:fs";
/** Radiance .hdr (RLE) to linear floats. */
export function readHDR(file) {
  const b = fs.readFileSync(file); let p = 0; const line = () => { let s = ""; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
  while (line() !== ""); const [, h, w] = line().match(/-Y (\d+) \+X (\d+)/).map(Number), d = new Float32Array(w * h * 3), row = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) {
    p += 4;
    for (let c = 0; c < 4; c++) { let x = 0; while (x < w) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * w + x++] = v; } else while (n--) row[c * w + x++] = b[p++]; } }
    for (let x = 0; x < w; x++) { const e = Math.pow(2, row[3 * w + x] - 136); for (let c = 0; c < 3; c++) d[(y * w + x) * 3 + c] = row[c * w + x] * e; }
  }
  return { w, h, d };
}
