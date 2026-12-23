import { BufferAttribute, BufferGeometry, DoubleSide, Euler, IcosahedronGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MirroredRepeatWrapping, OrthographicCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type Texture, type WebGLRenderer } from "three";
import { COMMON } from "./glsl";

/* The ground in section: four painted strata, roots, crumbs, and the marks the sensors leave. Units on the cut are 10 cm. */

const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p){ float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`;

/** One stratum, painted once into a texture: crumbs, clods, stones, hair roots and lime. rgb = colour, a = relief. */
const STRATUM = /* glsl */ `
precision highp float;
uniform vec2 uSize; uniform vec2 uWorld; uniform float uSeed;
uniform vec3 uDark, uMid, uPale; uniform float uCrumb, uStone, uHair, uLime; uniform sampler2D uScan;
${NOISE}
vec3 cells(vec2 p){
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y)); vec2 o = hash2(i + g + uSeed);
    vec2 r = g + .5 + (o - .5) * .86 - f; float d = dot(r, r);
    if (d < a){ b = a; a = d; id = hash(i + g + uSeed * 1.7); } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b), id);
}
float dome(float d, float r){ return sqrt(max(0., 1. - d * d / (r * r))); }
// crumbs of four sizes lying over one another; id = tone of the crumb on top
vec2 relief(vec2 p){
  vec2 w = p + (vec2(fbm(p * 13. + uSeed), fbm(p * 13. + 9. + uSeed)) - .5) * .07;
  vec3 a = cells(w * 6.), b = cells(w * 15. + 2.7), c = cells(w * 36. + 5.1), d = cells(w * 84. + 8.3);
  float ha = dome(a.x, .60) * .80 * step(.72 - .22 * uCrumb, a.z);
  float hb = dome(b.x, .62) * .62 * step(.30, b.z) + .06;
  float hc = dome(c.x, .66) * .44 + .06;
  vec2 h = vec2(ha, a.z); if (hb > h.x) h = vec2(hb, b.z); if (hc > h.x) h = vec2(hc, c.z);
  h.x += dome(d.x, .7) * .12 + (fbm(p * 34.) - .5) * .34 + (fbm(p * 4. + uSeed) - .5) * .5;
  return h;
}
float hairs(vec2 p){
  float m = 0.;
  for (int i = 0; i < 9; i++){
    float k = float(i); vec2 q = p * (1.6 + k * .22) + k * 13.7 + uSeed;
    float ang = (hash(vec2(k, uSeed)) - .5) * 1.5; q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
    float c = floor(q.x), r = hash(vec2(c, k + uSeed));
    float path = .5 + (fbm(vec2(q.y * 1.7 + r * 30., k)) - .5) * .9;
    float gate = step(.45, vnoise(vec2(q.y * 1.3, c * 3.1 + k)));
    m = max(m, (1. - smoothstep(.004, .013, abs(fract(q.x) - path))) * gate);
  }
  return m;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uSize; vec2 p = uv * uWorld;
  float e = uWorld.x / uSize.x * 1.6;
  vec2 r0 = relief(p); float h = r0.x, hx = relief(p + vec2(e, 0.)).x, hy = relief(p + vec2(0., e)).x;
  vec3 n = normalize(vec3((h - hx) / e * .042, (h - hy) / e * .042, 1.));
  float lit = clamp(dot(n, normalize(vec3(.66, .66, .50))), 0., 1.);
  float tone = fbm(p * 2.6 + uSeed * 3.) * .62 + r0.y * .38;
  vec3 col = mix(uDark, uMid, smoothstep(.22, .72, tone));
  col = mix(col, uPale, smoothstep(.80, 1., r0.y) * .45);
  col *= .26 + 1.35 * lit; col *= .34 + .92 * smoothstep(.05, .72, h);
  // scanned earth over the modelled crumbs, two turns of it traded by noise
  vec3 s1 = texture2D(uScan, p * .46 + uSeed * .13).rgb, s2 = texture2D(uScan, mat2(.28, -.96, .96, .28) * p * .39 + uSeed * .29).rgb;
  vec3 scan = mix(s1, s2, smoothstep(.42, .58, fbm(p * 1.7 + uSeed))) / vec3(.40, .30, .195); float sl = dot(scan, vec3(.33));
  col = mix(col, mix(uDark, uMid, .72) * scan * (.62 + 1.05 * lit), .66); h = mix(h, sl * .55, .55);
  // stones
  vec3 s = cells(p * 8. + 3.3 + (vec2(vnoise(p * 21.), vnoise(p * 21. + 5.)) - .5) * .12); float st = step(1. - uStone, s.z);
  float rim = s.y - s.x, big = .10 + .30 * hash(vec2(s.z, 7.)); float body = st * smoothstep(big, big + .035, rim);
  float shade = clamp(.42 + (rim - big) * 1.1 + (n.y + n.x) * .22, .1, 1.1);
  col = mix(col, mix(vec3(.26, .20, .14), vec3(.50, .41, .30), hash(vec2(s.z, 2.))) * mix(.45, .9, shade) * (.6 + .7 * fbm(p * 60.)), body);
  // lime
  vec3 l = cells(p * 9. + 8.1); float li = step(1. - uLime, l.z) * (1. - smoothstep(.12, .42, l.x + (fbm(p * 22.) - .5) * .5));
  col = mix(col, vec3(.70, .63, .51) * (.5 + .7 * lit), li * .72);
  // hair roots
  float hr = hairs(p) * uHair; col = mix(col, vec3(.52, .40, .25) * (.5 + .7 * lit), hr * .75);
  gl_FragColor = vec4(col, h);
}
`;

const FACE_VERT = /* glsl */ `
attribute vec4 look; varying vec2 vP; varying float vTop; varying vec3 vW;
void main() { float v = 1.0 - look.z; vP = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; vTop = vW.y + v * v * 0.62; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;

/** The cut face: strata slide home like drawers; each sensor marks its own ground. */
const FACE_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D uA, uB, uC, uD;
uniform vec2 uWorld; uniform float uStrata, uSkirt, uBlade, uMoist, uHalf;
uniform vec4 uLit;
varying vec2 vP; varying float vTop; varying vec3 vW;
${NOISE}
float ease(float t){ t = clamp(t, 0., 1.); return 1. - pow(1. - t, 4.); }
vec4 take(sampler2D t, vec2 p){ p += (vec2(fbm(p * 1.7), fbm(p * 1.7 + 5.)) - .5) * .7 * smoothstep(1.55, 2.1, abs(p.x)); return texture2D(t, p / uWorld + vec2(.5, .97)); }
void main(){
  float d = (vTop - vW.y) * 10.;
  float wob = fbm(vec2(vP.x * 1.4, 2.)) - .5;
  float b1 = .20 + wob * .16 + (vnoise(vec2(vP.x * 14., 9.)) - .5) * .05;
  float b2 = .92 + (fbm(vec2(vP.x * 1.1, 7.)) - .5) * .42 + (vnoise(vec2(vP.x * 11., 3.)) - .5) * .06;
  float b3 = 1.72 + (fbm(vec2(vP.x * .9, 13.)) - .5) * .5 + (vnoise(vec2(vP.x * 9., 5.)) - .5) * .07;
  float s1 = (1. - ease(uStrata * 1.5)) * 3.6, s2 = (1. - ease(uStrata * 1.5 - .16)) * -4.6;
  float s3 = (1. - ease(uStrata * 1.5 - .32)) * 5.4, s4 = (1. - ease(uStrata * 1.5 - .48)) * -6.;
  float aa = fwidth(d) * .8;
  float k1 = smoothstep(-aa, aa, d - b1), k2 = smoothstep(-aa, aa, d - b2), k3 = smoothstep(-aa, aa, d - b3);
  vec4 c = mix(mix(mix(take(uA, vP + vec2(s1, 0.)), take(uB, vP + vec2(s2, -.2)), k1), take(uC, vP + vec2(s3, -.4)), k2), take(uD, vP + vec2(s4, 0.)), k3);
  float rim = min(min(abs(d - b1), abs(d - b2)), abs(d - b3));
  float moving = 1. - ease(uStrata * 1.5 - .48);
  vec3 col = c.rgb; float h = c.a;
  col *= mix(1., smoothstep(-.02, .06, rim), .20 + .6 * moving);

  // light falls off with depth and toward the sides, where the figures stand
  col *= mix(1.18, .60, smoothstep(0., 1.5, d));
  col *= mix(1., mix(.66, .26, uLit.x), smoothstep(.42, .68, abs(vP.x) / uHalf));
  col += vec3(.95, .55, .22) * .16 * exp(-d * 16.) * (.4 + h);

  // the skirt's shade and the slit the blade has opened
  float sk = smoothstep(.70, .52, abs(vP.x)) * exp(-d * 7.) * uSkirt; col *= 1. - .72 * sk;
  float bx = abs(vP.x) - .205, by = d - uBlade; float slit = max(bx, by + abs(vP.x) * .25);
  col *= mix(1., smoothstep(-.005, .06, slit), step(.01, uBlade) * .85);

  float tw = .5 + .5 * sin(uTime * 1.7);
  // moisture: damp climbs outward from the blade, its front catching the light
  vec2 q = vec2(max(abs(vP.x) - .19, 0.), max(-.66 - vP.y, 0.));
  float dist = length(q) + (fbm(vP * 5.5) - .5) * .34 + (fbm(vP * 19.) - .5) * .09;
  float reach = uLit.w * (.18 + uMoist * .74);
  float wet = (1. - smoothstep(reach - .22, reach, dist)) * step(.001, uLit.w) * smoothstep(0., .16, d);
  float front = exp(-pow((dist - reach + .05) / .022, 2.)) * uLit.w * smoothstep(.05, .2, d);
  col = mix(col, col * vec3(.42, .47, .54) + vec3(.004, .012, .020), wet * .9);
  col += vec3(.40, .58, .66) * smoothstep(.62, 1.05, h) * wet * .20;
  col += vec3(.36, .60, .72) * front * (.13 + .06 * tw) * (.35 + h);
  // temperature: warmth around the steel sleeve
  float tr = length((vP - vec2(-.32, -.45)) * vec2(1., .82)); float heat = exp(-tr * tr * 16.) * uLit.z;
  col += col * vec3(3.1, 1.55, .42) * heat * (.70 + .14 * tw) + vec3(.070, .026, .004) * heat;
  // salts: crystals answering one after another round the needles
  vec2 sc = vP * 46.; vec2 id = floor(sc); float r = hash(id + 3.);
  float cr = step(.72, r) * (1. - smoothstep(.10, .30, length(fract(sc) - .5 - (hash2(id) - .5) * .5)));
  float sr = length((vP - vec2(.32, -.05)) * vec2(1., 1.25));
  float sal = exp(-sr * sr * 22.) * uLit.x; col += vec3(1., .96, .88) * cr * sal * (.45 + .55 * sin(uTime * (1.5 + r * 3.) + r * 40.));
  col += col * sal * 1.1;
  // acidity: litmus rings spreading from the glass bulb
  float pr = length(vP - vec2(.82, -.34)) + (fbm(vP * 6.) - .5) * .05; float ph = exp(-pr * pr * 15.) * uLit.y;
  float ring = pow(.5 + .5 * cos((pr - uTime * .035) * 62.), 6.);
  col += col * vec3(1.5, 2.1, .3) * ph * .7 + vec3(.42, .50, .10) * ring * ph * .13;

  // the painted layers are display colours: bring them into the scene's light, under the same sun and shadow
  float sun = sunShadow(vW + vec3(0., 0., .004), ign(gl_FragCoord.xy)) * cloudLight(vW.xz);
  col = pow(max(col, 0.), vec3(2.0)); col = mix(vec3(luma(col)), col, .74) * mix(2.1, 3.7, sun * smoothstep(1.4, 0., d)) * vec3(.98, 1., 1.06);
  gl_FragColor = vec4(col, 1.);
}
`;

const ROOT_VERT = /* glsl */ `
attribute float aAt; attribute float aSide; varying float vAt; varying float vSide; varying float vY; varying float vX;
void main(){ vX = position.x; vAt = aAt; vSide = aSide; vY = position.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }
`;
const ROOT_FRAG = /* glsl */ `
precision highp float; varying float vAt; varying float vSide; varying float vY; varying float vX; uniform float uGrow, uHalf, uQuiet;
void main(){
  if (vAt > uGrow) discard;
  float round_ = sqrt(max(0., 1. - vSide * vSide));
  vec3 c = mix(vec3(.16, .095, .05), vec3(.66, .50, .31), clamp(round_ * .7 - vSide * .45, 0., 1.));
  c *= mix(1.05, .42, smoothstep(0., 1.3, -vY));
  c += vec3(.9, .6, .25) * smoothstep(.05, 0., uGrow - vAt) * step(uGrow, .995) * .5;
  c *= mix(1., .42, uQuiet * smoothstep(.42, .64, abs(vX) / uHalf)); // the figures stand here
  gl_FragColor = vec4(pow(c, vec3(2.1)) * 2.9, 1.);
}
`;

const LAYERS = [
  // turf: dark, matted with hair roots
  { d: [0.1, 0.062, 0.034], m: [0.2, 0.124, 0.066], p: [0.36, 0.24, 0.13], crumb: 1, stone: 0.0, hair: 1, lime: 0 },
  // humus: chestnut, crumbly
  { d: [0.115, 0.066, 0.038], m: [0.235, 0.138, 0.078], p: [0.36, 0.225, 0.13], crumb: 1, stone: 0.02, hair: 0.42, lime: 0 },
  // the lighter layer under it
  { d: [0.25, 0.145, 0.075], m: [0.43, 0.27, 0.145], p: [0.58, 0.4, 0.23], crumb: 0.6, stone: 0.03, hair: 0.12, lime: 0.05 },
  // lime
  { d: [0.36, 0.24, 0.14], m: [0.54, 0.39, 0.24], p: [0.7, 0.55, 0.37], crumb: 0.45, stone: 0.04, hair: 0, lime: 0.24 },
];

const LAYER_WORLD = 3.8;

function rootGeometry(count: number, spread: number) {
  const r = rng(41);
  const pos: number[] = [];
  const at: number[] = [];
  const side: number[] = [];
  const idx: number[] = [];
  const grow = (x: number, y: number, dir: number, len: number, width: number, t0: number, depth: number) => {
    const steps = Math.max(8, Math.round(len / 0.028));
    let a = dir;
    const base = pos.length / 3;
    const step = len / steps;
    const wob = r() * 10;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const w = width * (1 - k * 0.86) * Math.min(1, (i + 1) / 4);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      pos.push(x - ny * w, y + nx * w, 0.003 + depth * 0.001, x + ny * w, y - nx * w, 0.003 + depth * 0.001);
      const t = t0 + k * len * 0.62;
      at.push(t, t);
      side.push(-1, 1);
      if (i < steps) {
        const q = base + i * 2;
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
      if (depth < 2 && i > 2 && r() < (depth ? 0.05 : 0.17)) {
        const s = r() < 0.5 ? -1 : 1;
        grow(x, y, a + s * (0.6 + r() * 0.7), len * (0.18 + r() * 0.3) * (1 - k * 0.5), w * 0.55, t, depth + 1);
      }
      a += (r() - 0.5) * 0.5 + Math.sin(wob + i * 0.42) * 0.15 + (-Math.PI / 2 - a) * 0.035;
      x += nx * step;
      y += ny * step;
    }
  };
  for (let i = 0; i < count; i++) {
    const x = ((i + r()) / count - 0.5) * spread;
    if (Math.abs(x) < 0.27) continue; // the blade goes in here
    grow(x, -0.015, -Math.PI / 2 + (r() - 0.5) * 0.9, 0.3 + Math.pow(r(), 1.6) * 1.15, 0.0032 + r() * r() * 0.0066, r() * 0.12, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aAt", new BufferAttribute(new Float32Array(at), 1));
  g.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 1));
  g.setIndex(idx);
  return g;
}

export function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Uniforms = Record<string, IUniform>;
export type EarthState = { open: number; lift: number; roots: number; burst: number; lit: [number, number, number, number]; half: number; moisture: number };
type Clod = { x: number; vx: number; vy: number; vz: number; z: number; s: number; spin: number; delay: number };

export function buildEarth(renderer: WebGLRenderer, shared: Uniforms, scan: Texture, geometry: BufferGeometry, foot: readonly [number, number, number], phone: boolean) {
  /* ---- the strata are painted a tile at a time while the visitor is still in the yurt */
  const size = phone ? 1024 : 2048;
  const tiles = 4;
  const quad = new PlaneGeometry(2, 2);
  const bench = new Scene();
  const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const layers = LAYERS.map((k, i) => {
    const target = new WebGLRenderTarget(size, size, { generateMipmaps: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping, depthBuffer: false });
    target.texture.anisotropy = phone ? 2 : 4;
    const material = new ShaderMaterial({
      name: "stratum",
      vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: STRATUM,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uSize: { value: new Vector2(size, size) }, uWorld: { value: new Vector2(LAYER_WORLD, LAYER_WORLD) }, uScan: { value: scan }, uSeed: { value: 3.1 + i * 7.3 },
        uDark: { value: new Vector3(...k.d) }, uMid: { value: new Vector3(...k.m) }, uPale: { value: new Vector3(...k.p) },
        uCrumb: { value: k.crumb }, uStone: { value: k.stone }, uHair: { value: k.hair }, uLime: { value: k.lime },
      },
    });
    return { target, material };
  });
  const sheet = new Mesh(quad, layers[0].material);
  sheet.frustumCulled = false;
  bench.add(sheet);
  let tile = 0;
  const total = layers.length * tiles * tiles;
  /** Paints up to n tiles; true once all four strata are ready. */
  const paint = (n: number) => {
    if (tile >= total) return true;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    for (; n > 0 && tile < total; n--, tile++) {
      const { target, material } = layers[Math.floor(tile / (tiles * tiles))];
      const k = tile % (tiles * tiles), side = size / tiles;
      sheet.material = material;
      target.scissorTest = true;
      target.scissor.set((k % tiles) * side, Math.floor(k / tiles) * side, side, side);
      target.texture.generateMipmaps = k === tiles * tiles - 1;
      renderer.setRenderTarget(target);
      renderer.render(bench, eye);
    }
    renderer.setRenderTarget(null);
    renderer.autoClear = clear;
    return tile >= total;
  };

  /* ---- the cut */
  const own = {
    uA: { value: layers[0].target.texture }, uB: { value: layers[1].target.texture }, uC: { value: layers[2].target.texture }, uD: { value: layers[3].target.texture },
    uWorld: { value: new Vector2(LAYER_WORLD, LAYER_WORLD) }, uStrata: { value: 0 }, uSkirt: { value: 0 }, uBlade: { value: 0 }, uMoist: { value: 0.57 }, uHalf: { value: 1.6 }, uLit: { value: new Vector4() },
  };
  const face = new Mesh(geometry, new ShaderMaterial({ name: "face", vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, uniforms: { ...shared, ...own }, defines: { PROBE_SHADOW: "" }, side: DoubleSide }));
  const grow = { uGrow: { value: 0 }, uHalf: own.uHalf, uQuiet: { value: 0 } };
  const roots = new Mesh(rootGeometry(phone ? 34 : 84, phone ? 3 : 5.2), new ShaderMaterial({ name: "roots", vertexShader: ROOT_VERT, fragmentShader: ROOT_FRAG, uniforms: grow, side: DoubleSide }));
  roots.scale.setScalar(0.1);
  roots.position.set(foot[0], foot[1] + 0.001, foot[2] + 0.0005);

  /* ---- clods thrown up as the ground opens, as the blade bites and as the skirt lands */
  const lump = new IcosahedronGeometry(1, 2);
  const p = lump.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.13 * Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2.3) + 0.1 * Math.sin(p.getZ(i) * 3.7 - p.getY(i) * 4.1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  const count = phone ? 80 : 170;
  const clods = new InstancedMesh(lump, new ShaderMaterial({
    name: "clods",
    uniforms: shared,
    vertexShader: "varying vec3 vN; varying vec3 vO; void main(){ vO = position; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: `#define NO_SHADOW\n${COMMON}\nvarying vec3 vN; varying vec3 vO; void main(){ vec3 N = normalize(vN); float n = texture2D(uNoise, vO.xy * .9 + vO.z).r; gl_FragColor = vec4(vec3(.030, .021, .0155) * (.6 + n) * (uSunCol * max(dot(N, uSunDir), 0.) / PI + vec3(.5, .55, .66) * (.6 + .4 * N.y)), 1.); }`,
  }), count);
  clods.frustumCulled = false;
  const r = rng(77);
  const plan: (Clod & { edge: boolean })[] = Array.from({ length: count }, (_, i) => {
    const edge = i % 3 === 0; // these crumble off the edge while the front half drops
    const s = r() < 0.5 ? -1 : 1, second = r() < 0.45;
    return edge
      ? { edge, x: (r() - 0.5) * 7, vx: (r() - 0.5) * 0.7, vy: 0.2 + r() * 0.7, vz: 0.2 + r() * 0.9, z: 0.04, s: 0.03 + Math.pow(r(), 3) * 0.12, spin: (r() - 0.5) * 14, delay: r() * 0.4 }
      : { edge, x: s * (second ? 0.3 + r() * 0.4 : 0.05 + r() * 0.2), vx: s * (0.25 + r() * 1.7), vy: 1.1 + r() * 2.3, vz: 0.05 + r() * 0.75, z: 0.03 + r() * 0.1, s: 0.005 + Math.pow(r(), 3) * 0.021, spin: (r() - 0.5) * 16, delay: second ? 0.42 + r() * 0.08 : r() * 0.1 };
  });
  const m4 = new Matrix4(), qt = new Quaternion(), eu = new Euler(), v1 = new Vector3(), v2 = new Vector3();

  return {
    meshes: [face, roots, clods],
    face,
    paint,
    update(s: EarthState) {
      const shown = s.open > 0;
      face.visible = shown;
      roots.visible = shown && s.roots > 0;
      clods.visible = shown && ((s.open > 0 && s.open < 1) || (s.burst > 0 && s.burst < 1));
      if (!shown) return;
      own.uStrata.value = Math.min(1, s.open * 1.15);
      own.uSkirt.value = Math.min(1, Math.max(0, (0.072 - s.lift) / 0.072));
      own.uBlade.value = Math.max(0, 0.72 - s.lift * 10);
      own.uMoist.value = s.moisture;
      own.uHalf.value = s.half;
      own.uLit.value.set(...s.lit);
      grow.uGrow.value = s.roots * 1.25;
      grow.uQuiet.value = s.lit[0];
      if (!clods.visible) return;
      for (let i = 0; i < count; i++) {
        const c = plan[i];
        const u = c.edge ? (s.open - c.delay) * 1.5 : (s.burst - c.delay) * 1.9;
        if (u <= 0 || u >= 1.25) m4.makeScale(0, 0, 0);
        else {
          qt.setFromEuler(eu.set(c.spin * u, c.spin * 0.7 * u, 0));
          const k = c.s * 0.1 * Math.min(1, u * 12) * Math.min(1, (1.25 - u) * 4);
          v1.set(foot[0] + (c.x + c.vx * u * 0.55) * 0.1, foot[1] + (c.vy * u * 0.52 - (c.edge ? 5.5 : 3.6) * u * u) * 0.1, foot[2] + (c.z + c.vz * u * 0.5) * 0.1);
          m4.compose(v1, qt, v2.set(k, k, k));
        }
        clods.setMatrixAt(i, m4);
      }
      clods.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const l of layers) { l.target.dispose(); l.material.dispose(); }
      quad.dispose();
      for (const m of [face, roots, clods]) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); }
      clods.dispose();
    },
  };
}
