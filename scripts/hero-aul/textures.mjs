// node scripts/hero-aul/textures.mjs : scans and sky to small webp files in public/hero-aul/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { readHDR } from "./hdr.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../public/hero-aul/");
const SCANS = process.env.AUL_SCANS ?? path.join(here, "../../../assets/polyhaven/");
const raw = (f, size, crop) => { let s = sharp(SCANS + f); if (crop) s = s.extract(crop); return s.resize(size, size, { fit: "fill", kernel: "lanczos3" }).removeAlpha().toColourspace("srgb").raw().toBuffer(); };

async function surface(name, scan, size, { crop, q = 70 } = {}) {
  const [c, n, r] = await Promise.all([raw(scan + "_diff_1k.jpg", size, crop), raw(scan + "_nor_gl_1k.jpg", size, crop), raw(scan + "_rough_1k.jpg", size, crop)]);
  const m = Buffer.alloc(size * size * 3); for (let i = 0; i < size * size; i++) { m[i * 3] = n[i * 3]; m[i * 3 + 1] = n[i * 3 + 1]; m[i * 3 + 2] = r[i * 3]; }
  const img = (b) => sharp(b, { raw: { width: size, height: size, channels: 3 } });
  await img(c).webp({ quality: q }).toFile(`${out}${name}.webp`); await img(m).webp({ quality: q + 4, smartSubsample: true }).toFile(`${out}${name}-n.webp`);
}
await surface("earth", "brown_mud_dry", 1024); await surface("dust", "dry_ground_01", 512); await surface("timber", "weathered_peeling_timber", 1024);
await surface("brick", "whitewashed_brick", 512); await surface("thatch", "reed_roof_03", 768, { crop: { left: 0, top: 290, width: 1024, height: 734 } }); await surface("wool", "curly_teddy_natural", 512);

const sky = sharp(path.join(here, "../../public/images/steppe.jpg")).extract({ left: 0, top: 0, width: 2000, height: 1386 });
await sky.clone().webp({ quality: 78 }).toFile(out + "sky.webp"); await sky.clone().resize(1200).webp({ quality: 74 }).toFile(out + "sky-small.webp");

{ // environment for reflections: square-root encoded, 24 = white
  const { w, h, d } = readHDR(SCANS + "evening_field_2k.hdr"), W = 128, H = 64, a = new Float32Array(W * H * 3), b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) a[(Math.floor(y / h * H) * W + Math.floor(x / w * W)) * 3 + c] += d[(y * w + x) * 3 + c] * W * H / (w * h);
  for (let i = 0; i < b.length; i++) b[i] = Math.round(Math.sqrt(Math.min(1, a[i] / 24)) * 255); await sharp(b, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90 }).toFile(out + "env.webp");
}

{ // қошқар мүйіз: ram's horns, one pair standing, one hanging, so the band reads the same both ways up
  const S = 512, dots = [], horn = (cx, cy, flip) => {
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 240; i++) { // the curl: out from the stem, over, down and in on itself
        const t = i / 240, a = -Math.PI * 0.94 + t * Math.PI * 2.62, r = 0.158 * (1 - t * 0.7), x = 0.168 + Math.cos(a) * r, y = 0.19 - Math.sin(a) * r * -1;
        dots.push([cx + s * x / 2, cy + flip * y, 0.037 * (1 - t * 0.3)]);
      }
      for (let i = 0; i <= 50; i++) { const t = i / 50; dots.push([cx + s * 0.006 * (1 + t * 0.4), cy + flip * (0.2 - t * 0.36), 0.03 + 0.012 * t]); }
      for (let i = 0; i <= 40; i++) { const t = i / 40; dots.push([cx + s * t * 0.05, cy + flip * (-0.15 - t * 0.06 + t * t * 0.02), 0.03 * (1 - t * 0.55)]); }
    }
    for (let i = 0; i <= 20; i++) dots.push([cx, cy + flip * (0.2 + i / 20 * 0.17), 0.026 * (1 - i / 20)]);
  };
  horn(0.25, 0.55, -1); horn(0.75, 0.45, 1);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * 2}" height="${S}" viewBox="0 0 1 1" preserveAspectRatio="none"><rect width="1" height="1"/>${dots.flatMap(([x, y, r]) => [-1, 0, 1].map((o) => `<ellipse cx="${(x + o).toFixed(4)}" cy="${y.toFixed(4)}" rx="${(r / 2).toFixed(4)}" ry="${r.toFixed(4)}" fill="#fff"/>`)).join("")}</svg>`;
  const img = await sharp(Buffer.from(svg)).resize(S * 2, S).removeAlpha().png().toBuffer();
  await sharp(img).webp({ quality: 82 }).toFile(out + "horns.webp");
}
for (const f of fs.readdirSync(out).sort()) console.log(f, (fs.statSync(out + f).size / 1024).toFixed(0) + " KB");
