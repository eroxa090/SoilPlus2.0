import { DoubleSide, FrontSide, ShaderMaterial, type IUniform, type Texture } from "three";
import { COMMON } from "./glsl";

const VERT = /* glsl */ `
attribute vec4 look, lit;
#ifdef INSIDE
attribute vec4 day;
varying vec3 vDay;
#endif
varying vec3 vP, vN, vLit;
varying vec2 vUv;
varying float vMask;
uniform float uTime;
void main() {
  // signed bytes travel as unsigned: 0..127 positive, 128..255 negative
  vec2 e = look.xy * 255.0; e = (e - step(127.5, e) * 256.0) / 127.0;
  vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y); if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * n); vMask = look.z;
  vLit = lit.rgb * lit.rgb * RANGE;
  #ifdef INSIDE
  vDay = day.rgb * day.rgb * RANGE;
  #endif
  #ifdef GROUND
  vUv = w.xz;
  #else
  vUv = uv;
  #endif
  #ifdef LEAF
  float sway = sin(uTime * 1.7 + w.x * 3.0 + w.z * 2.0) * 0.012 * smoothstep(0.05, 0.4, w.y); w.x -= sway; w.z += sway * 0.4;
  #endif
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
${COMMON}
uniform sampler2D tA, tAN, tB, tBN, tHorns; uniform float uGround, uGlow;
varying vec3 vP, vN, vLit;
#ifdef INSIDE
varying vec3 vDay;
#endif
varying vec2 vUv;
varying float vMask;

vec3 lin(vec3 c) { return c * c * (c * 0.305 + 0.695); }
vec3 bump(vec3 N, vec2 nxy) { // tangent frame from screen derivatives, so any uv will do
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  vec3 a = cross(dy, N), b = cross(N, dx), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  return normalize(N + (T * nxy.x + B * nxy.y) * k);
}
vec2 nrm(vec3 t) { return t.xy * 2.0 - 1.0; }
/** The same scan laid twice at different scale and angle, traded off by noise: no visible repeat. */
vec3 twice(sampler2D t, vec2 p, float k) { return mix(texture2D(t, p).rgb, texture2D(t, mat2(0.79, 0.61, -0.61, 0.79) * p * 0.73 + 0.37).rgb, k); }
float horns(vec2 p) { return smoothstep(0.3, 0.7, texture2D(tHorns, p).r); }

void main() {
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN), alb = vec3(0.5);
  vec3 glow = vec3(0.0); float rough = 0.9, spec = 0.04, sheen = 0.0, cavity = 1.0, trans = 0.0, dist = length(cameraPosition - vP);
  #ifdef TWO
  if (dot(N, V) < 0.0) N = -N;
  #endif
  vec3 G = N;
  vec4 nz = texture2D(uNoise, vP.xz * 0.11 + vP.y * 0.07), nf = texture2D(uNoise, vUv * 0.61);

  #if KIND == 0 // steppe: trodden earth under dry grass
    float k = smoothstep(0.35, 0.65, nz.g);
    vec3 e = lin(twice(tA, vP.xz * 0.52, k)), en = twice(tAN, vP.xz * 0.52, k);
    vec3 g = lin(twice(tB, vP.xz * 0.62, 1.0 - k)), gn = twice(tBN, vP.xz * 0.62, 1.0 - k);
    float d = smoothstep(0.3, 0.62, vMask + (luma(e) * 2.2 - 0.25) * 0.35 + (nz.r - 0.5) * 0.3);
    vec3 dirt = mix(e, vec3(luma(e)), 0.35) * vec3(1.55, 1.42, 1.3) + vec3(0.035, 0.028, 0.02);
    vec3 dry = luma(g) * mix(vec3(2.35, 1.62, 0.78), vec3(1.9, 1.62, 0.8), nz.b) * mix(0.75, 1.25, nz.r);
    float far = smoothstep(14.0, 60.0, dist);
    dry = mix(dry * 0.8, vec3(0.40, 0.275, 0.118) * mix(0.72, 1.2, texture2D(uNoise, vP.xz * vec2(0.012, 0.03)).r), far);
    alb = mix(dry, dirt, d); vec2 t = mix(nrm(gn), nrm(en), d) * mix(1.0, 0.25, far);
    N = normalize(N + vec3(t.x, 0.0, -t.y) * 0.85); cavity = mix(0.55 + 0.9 * luma(g) * 2.0, 0.7 + luma(e) * 1.6, d); cavity = mix(min(cavity, 1.15), 1.0, far); rough = 0.95;
  #elif KIND == 1 // dug soil, still damp below
    vec3 bw = pow(abs(N), vec3(4.0)); bw /= bw.x + bw.y + bw.z; vec3 sp = vP * 1.15;
    vec3 e = lin(texture2D(tA, sp.xz).rgb * bw.y + texture2D(tA, sp.zy + 0.3).rgb * bw.x + texture2D(tA, sp.xy + 0.6).rgb * bw.z);
    vec2 t1 = nrm(texture2D(tAN, sp.xz).rgb), t2 = nrm(texture2D(tAN, sp.zy + 0.3).rgb), t3 = nrm(texture2D(tAN, sp.xy + 0.6).rgb);
    alb = mix(vec3(luma(e)), e, 0.8) * mix(0.42, 0.95, vMask * 0.75 + nz.r * 0.25) * vec3(1.0, 0.94, 0.88);
    N = normalize(N + (vec3(t1.x, 0.0, -t1.y) * bw.y + vec3(0.0, t2.y, t2.x) * bw.x + vec3(t3.x, t3.y, 0.0) * bw.z) * 1.15); cavity = clamp(0.45 + luma(e) * 5.0, 0.5, 1.2); rough = mix(0.72, 0.95, vMask); spec = 0.045;
  #elif KIND == 2 // whitewash over brick and clay
    vec3 b = lin(texture2D(tA, vUv * 0.5).rgb), bn = texture2D(tAN, vUv * 0.5).rgb, e = lin(texture2D(tB, vUv * 0.6).rgb);
    float peel = smoothstep(0.54, 0.62, vMask * 0.62 + nf.r * 0.45 + (0.5 - luma(b)) * 0.35), drip = texture2D(uNoise, vec2(vUv.x * 0.9, vUv.y * 0.06)).g;
    vec3 wash = mix(vec3(0.66, 0.63, 0.565), b * 1.35, 0.4) * mix(0.78, 1.05, drip) * mix(1.0, 0.72, smoothstep(0.2, 0.9, vMask));
    alb = mix(wash, e * 1.7 + vec3(0.06, 0.04, 0.02), peel); N = bump(N, nrm(bn) * vec2(1.0) * 0.55); cavity = 0.75 + 0.5 * luma(b); rough = 0.92;
  #elif KIND == 3 // bare adobe
    vec3 e = lin(twice(tA, vUv * 0.42, nf.g)), en = twice(tAN, vUv * 0.42, nf.g);
    alb = mix(vec3(luma(e)), e, 0.75) * vec3(1.9, 1.75, 1.6) + vec3(0.09, 0.062, 0.036); alb *= mix(0.8, 1.15, nf.r) * mix(1.0, 0.7, vMask * 0.6); N = bump(N, nrm(en) * 0.7); cavity = 0.7 + luma(e) * 2.0;
  #elif KIND == 4 // slate sheets
    vec3 e = lin(texture2D(tA, vUv * vec2(0.35, 0.8)).rgb); float streak = texture2D(uNoise, vec2(vUv.x * 1.7, vUv.y * 0.12)).g, moss = smoothstep(0.58, 0.75, nf.b * 0.7 + nz.g * 0.5);
    alb = vec3(0.235, 0.232, 0.225) * mix(0.62, 1.25, vMask) * mix(0.7, 1.25, streak) * (0.75 + luma(e) * 1.6); alb = mix(alb, vec3(0.16, 0.135, 0.055), moss * 0.5); rough = 0.85; spec = 0.05;
  #elif KIND == 5 || KIND == 6 || KIND == 13 // timber: grey weathered, painted, or red ochre
    vec2 p = vec2(fract(vMask * 7.31) + vUv.y * 0.9, vUv.x * 0.42 + vMask * 3.7);
    vec3 c = lin(texture2D(tA, p).rgb), cn = texture2D(tAN, p).rgb; float l = luma(c), paint = smoothstep(0.12, 0.3, l + (nf.r - 0.5) * 0.25), g = texture2D(uNoise, vec2(vUv.x * 0.35 + vMask * 5.0, vUv.y * 9.0)).r;
    #if KIND == 5
    alb = mix(vec3(0.125, 0.10, 0.078), vec3(0.34, 0.30, 0.255), clamp(l * 1.6 + g * 0.55 - 0.1, 0.0, 1.0)) * mix(0.65, 1.2, vMask);
    #elif KIND == 6
    alb = mix(vec3(0.15, 0.125, 0.10) * (0.6 + g), vec3(0.17, 0.29, 0.37) * mix(0.75, 1.2, g), mix(paint, 1.0, 0.45)); rough = 0.7;
    #else
    alb = mix(vec3(0.066, 0.030, 0.019), vec3(0.26, 0.112, 0.062), clamp(l * 0.9 + g * 0.75 - 0.05, 0.0, 1.0)) * mix(0.6, 1.25, vMask); rough = 0.62; spec = 0.045;
    if (vUv.x > 50.0) { // carved door leaf
      vec2 q = vec2(abs(vUv.x - 100.0) / 0.47, vUv.y / 1.46 + 0.5) ; vec2 f = min(q, 1.0 - q) * vec2(0.47, 1.46);
      float rows = q.y * 3.0, cell = fract(rows), inset = min(min(f.x, 1.0) - 0.05, (0.5 - abs(cell - 0.5)) * 0.487 - 0.035);
      vec2 h = vec2(fract((q.x - 0.5) * 0.46 + 0.25), cell); float o = 0.0; vec2 grad = vec2(0.0);
      if (inset > 0.0) { float px = 0.006; float c0 = textureLod(tHorns, h, 2.0).r; o = c0; grad = vec2(textureLod(tHorns, h + vec2(px, 0.0), 2.0).r - c0, textureLod(tHorns, h + vec2(0.0, px * 2.0), 2.0).r - c0); }
      float edge = smoothstep(0.0, 0.012, abs(inset)); N = bump(N, -grad * 1.1); alb = mix(alb, alb * vec3(1.9, 1.75, 1.5), o * 0.8) * mix(0.35, 1.0, edge); cavity = mix(0.62, 1.0, o);
    }
    #endif
    N = bump(N, nrm(cn).yx * 0.7); cavity *= mix(0.72, 1.12, g);
  #elif KIND == 7 // felt
    float fold = texture2D(uNoise, vUv * vec2(0.9, 0.35)).g; vec3 w = texture2D(tA, vUv * 1.9).rgb, wn = texture2D(tAN, vUv * 1.9).rgb, w2 = texture2D(tAN, mat2(0.8, 0.6, -0.6, 0.8) * vUv * 5.3).rgb;
    #ifdef INSIDE
    alb = vec3(0.30, 0.235, 0.165) * mix(0.7, 1.15, nf.r) * mix(0.8, 1.1, luma(w));
    #else
    float dirtUp = smoothstep(0.25, 1.05, vMask + (nf.g - 0.5) * 0.5); alb = mix(vec3(0.63, 0.575, 0.475), vec3(0.50, 0.435, 0.33), smoothstep(0.35, 0.7, fold)); alb *= mix(0.84, 1.08, nf.r) * mix(0.86, 1.05, luma(w)); alb = mix(alb, vec3(0.27, 0.21, 0.14), dirtUp * 0.75);
    #endif
    N = bump(N, nrm(wn) * 0.22 + nrm(w2) * 0.16); sheen = 0.35; rough = 1.0; spec = 0.0; cavity = 0.9 + 0.12 * luma(w);
  #elif KIND == 8 // woven tape, applied felt ornament, rugs
    vec3 wn = texture2D(tAN, vUv * vec2(2.3, 1.7)).rgb; float weave = 0.86 + 0.14 * sin(vUv.x * 260.0) * sin(vUv.y * 190.0) * smoothstep(9.0, 3.0, dist); vec3 cream = vec3(0.52, 0.43, 0.30), wine = vec3(0.20, 0.036, 0.024), black = vec3(0.045, 0.03, 0.024), ochre = vec3(0.42, 0.21, 0.055);
    #ifdef RUG
    vec2 q = vUv; float edge = min(min(q.x, 1.0 - q.x) * 1.25, min(q.y, 2.48 - q.y) * 1.25); float o = horns(vec2(q.x * 0.5 * 2.0 / 2.0, q.y * 0.807)); alb = mix(wine, cream, o); if (edge < 0.16) alb = mix(black, ochre, horns(vec2((q.x + q.y) * 1.5, edge / 0.16))); if (edge < 0.02) alb = wine;
    #else
    if (vUv.y > 1.5) { float y = vUv.y - 2.0, o = horns(vec2(vUv.x * 0.5, y * 1.24 - 0.12)); alb = mix(black, cream, o); alb = mix(alb, wine, step(y, 0.085) + step(0.915, y)); alb = mix(alb, ochre, step(abs(y - 0.10), 0.017) + step(abs(y - 0.90), 0.017)); }
    #ifdef INSIDE
    else { float y = vUv.y, o = horns(vec2(vUv.x * 0.5, y * 1.3 - 0.15)); alb = mix(wine, cream, o); alb = mix(alb, black, step(y, 0.1) + step(0.9, y)); alb = mix(alb, ochre, step(abs(y - 0.13), 0.02) + step(abs(y - 0.87), 0.02)); }
    #else
    else { vec2 q = vec2(fract(vUv.x * 2.0) - 0.5, vUv.y - 0.5); float dia = abs(q.x) * 0.9 + abs(q.y); alb = mix(wine, cream, step(dia, 0.33)); alb = mix(alb, black, step(dia, 0.17)); alb = mix(alb, black, step(0.38, abs(q.y))); alb = mix(alb, cream, step(0.45, abs(q.y))); }
    #endif
    #endif
    alb *= weave * mix(0.72, 1.1, nf.r); alb = mix(alb, vec3(0.2, 0.15, 0.10), 0.16 + 0.2 * nf.g); N = bump(N, nrm(wn) * 0.3); sheen = 0.2; rough = 1.0; spec = 0.0;
  #elif KIND == 9 // hair rope
    float tw = 0.5 + 0.5 * sin(vUv.x * 210.0 + vUv.y * 60.0); alb = mix(vec3(0.10, 0.075, 0.05), vec3(0.34, 0.27, 0.185), tw * 0.6 + nf.r * 0.4); cavity = mix(0.6, 1.0, tw);
  #elif KIND == 10 // straw
    vec3 g = lin(texture2D(tB, vUv * vec2(0.5, 0.8)).rgb); alb = luma(g) * vec3(3.1, 2.15, 0.98) * mix(0.62, 1.25, vMask) * mix(0.8, 1.15, nz.r); trans = 0.35; cavity = mix(0.6, 1.0, vMask);
  #elif KIND == 11 // window glass, doorways
    alb = vec3(0.012); rough = 0.08; spec = vMask * 0.16; N = normalize(N + (vec3(nf.r, nf.g, nf.b) - 0.5) * 0.06);
  #elif KIND == 12 // iron, wire
    alb = mix(vec3(0.03, 0.028, 0.026), vec3(0.13, 0.065, 0.035), smoothstep(0.4, 0.7, nf.r) * vMask); rough = 0.55; spec = 0.12;
  #elif KIND == 14 // maize
    alb = mix(vec3(0.075, 0.135, 0.03), vec3(0.155, 0.20, 0.05), vMask) * mix(0.8, 1.15, nf.r); alb *= 0.9 + 0.1 * sin(vUv.y * 75.0) * smoothstep(0.03, 0.012, fwidth(vUv.y)); alb = mix(alb * 1.6 + 0.02, alb, smoothstep(0.0, 0.07, abs(vUv.y - 0.5))); alb = mix(alb, vec3(0.26, 0.22, 0.08), smoothstep(0.8, 1.0, vUv.x) * 0.7); trans = 0.9; rough = 0.45; spec = 0.05;
  #elif KIND == 15 // the probe: printed PLA, rubber, steel, glass, copper
    int code = int(vMask * 10.0 + 0.5); float below = max(uGround - vP.y, 0.0);
    if (code < 3) {
      // layers of filament: each lies a little differently, and the bead catches the light along its length
      float layer = vUv.y / 0.0006, id = floor(layer), f = smoothstep(0.75, 0.32, fwidth(layer)), bead = fract(layer) - 0.5, lay = texture2D(uNoise, vec2(id * 0.137, vUv.x * 1.6)).r - 0.5;
      float wide = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 46.0)).g - 0.5, blotch = texture2D(uNoise, vUv * 7.0).r, scuff = smoothstep(0.62, 0.74, texture2D(uNoise, vUv * vec2(9.0, 14.0) + 0.3).b);
      alb = code == 0 ? vec3(0.040, 0.104, 0.038) : code == 1 ? vec3(0.45, 0.118, 0.030) : vec3(0.022, 0.022, 0.023);
      alb *= mix(0.86, 1.12, blotch) * (1.0 + lay * 0.22 * f + wide * 0.05); alb *= 1.0 - 0.30 * f * smoothstep(0.30, 0.5, abs(bead)); alb = mix(alb, alb * 1.35 + 0.012, scuff * 0.16);
      N = normalize(N + vec3(0.0, 1.0, 0.0) * (bead * 0.62 * f + wide * 0.03 + lay * 0.10 * f) * (1.0 - abs(N.y)) + (texture2D(uNoise, vUv * 11.0).rgb - 0.5) * 0.045);
      float dust = clamp(smoothstep(0.42, 0.95, nf.g * 0.75 + 0.34 * max(N.y, 0.0) + (0.055 - vUv.y) * 2.6) * 0.72 + 0.10 * texture2D(uNoise, vUv * 19.0).r, 0.0, 0.8);
      alb = mix(alb, vec3(0.155, 0.105, 0.066), dust); rough = mix(0.44, 0.92, max(dust, scuff * 0.4)); spec = 0.045; cavity = mix(1.0, 0.86, f * smoothstep(0.3, 0.5, abs(bead)));
    }
    else if (code == 3) { alb = vec3(0.016); rough = 0.5; spec = 0.04; }
    else if (code == 4) { alb = vec3(0.10); rough = 0.26; spec = 0.62; }
    else if (code == 5) { alb = vec3(0.40, 0.35, 0.255) * mix(0.9, 1.06, nf.r); rough = 0.4; spec = 0.045; }
    else if (code == 6) { alb = vec3(0.20, 0.27, 0.25); rough = 0.06; spec = 0.14; glow = vec3(0.05, 0.065, 0.055) * (0.5 + 0.5 * pow(1.0 - max(dot(N, V), 0.0), 2.0)); }
    else { float t = min(min(abs(abs(vUv.x) - 0.0068), abs(abs(vUv.x) - 0.0033)), abs(vUv.y + 0.0475)); float cu = smoothstep(0.0007, 0.0005, t) * step(vUv.y, 0.024); alb = mix(vec3(0.062, 0.012, 0.008), vec3(0.24, 0.058, 0.026), cu); rough = 0.35; spec = 0.05; glow = vec3(0.05, 0.16, 0.22) * uGlow * cu; }
    cavity *= mix(1.0, 0.62, smoothstep(0.0, 0.085, below)); if (code >= 5) cavity *= 1.5; cavity *= mix(0.72, 1.0, smoothstep(0.0, 0.05, abs(vP.y - uGround)));
  #elif KIND == 16 // strap leather, saddle-stitched; the ring
    if (vMask > 0.6) { alb = vec3(0.12); rough = 0.3; spec = 0.6; }
    else { float g = texture2D(uNoise, vUv * vec2(30.0, 60.0)).r; alb = mix(vec3(0.085, 0.030, 0.013), vec3(0.23, 0.092, 0.036), g * 0.7 + nf.g * 0.4); float st = smoothstep(0.35, 0.2, abs(fract(vUv.x * 210.0) - 0.5)) * smoothstep(0.0016, 0.0008, abs(abs(fract(vUv.y / 0.0123) - 0.5) * 0.0123 - 0.0042)); alb = mix(alb, vec3(0.42, 0.32, 0.18), st * smoothstep(0.004, 0.0015, fwidth(vUv.x))); N = normalize(N + (texture2D(uNoise, vUv * 40.0).rgb - 0.5) * 0.25); rough = 0.5; spec = 0.045; }
  #elif KIND == 17 // net curtain behind the panes
    alb = vec3(0.42, 0.40, 0.35) * (0.62 + 0.38 * sin(vUv.x * 52.0)) * mix(1.0, 0.8, vMask);
  #endif

  vec3 light = vec3(0.0), L = uSunDir, E = uSunCol; float vis;
  #ifdef INSIDE
    L = uKeyDir; E = uKeyCol; vis = crownLight(vP) * uCrown; vec3 amb = (vLit * mix(0.06, 1.0, uCrown) * 2.6 + vDay * uDoor * 1.7) * vec3(1.0, 0.96, 0.92) + vec3(0.026, 0.024, 0.024);
  #else
    float cl = cloudLight(vP.xz); vis = dot(G, L) > -0.12 || trans > 0.0 ? sunShadow(vP + G * 0.02, ign(gl_FragCoord.xy)) * cl : 0.0; vec3 amb = vLit * AMB * mix(0.72, 1.0, cl);
  #endif
  float nl = max(dot(N, L), 0.0) * smoothstep(-0.02, 0.1, dot(G, L)), nv = max(dot(N, V), 0.03);
  vec3 col = alb * (E * vis * (nl + trans * 0.55 * max(-dot(N, L), 0.0)) / PI + amb * cavity * (0.82 + 0.18 * dot(N, G)));
  if (trans > 0.0) col += alb * E * vis * trans * 0.35 * pow(max(dot(-V, L), 0.0), 4.0);
  if (sheen > 0.0) col += alb * sheen * pow(1.0 - nv, 3.0) * (amb + E * vis * 0.12);
  if (spec > 0.0) {
    vec3 H = normalize(L + V); float a = sq(rough), nh = max(dot(N, H), 0.0), D = a * a / (PI * sq(nh * nh * (a * a - 1.0) + 1.0)), fr = spec + (1.0 - spec) * pow(1.0 - max(dot(V, H), 0.0), 5.0) * (1.0 - rough);
    col += E * vis * nl * D * fr * 0.25 / max(nl * nv * (1.0 - a) + a * 0.5, 0.08);
    float fv = spec + (1.0 - rough) * (1.0 - spec) * pow(1.0 - nv, 5.0); col += envLook(reflect(-V, N), rough) * fv * min(1.0, luma(amb) * 1.2);
  }
  col += glow;
  #ifndef INSIDE
  col = haze(col, vP);
  #endif
  gl_FragColor = vec4(col, 1.0);
}`;

export type Tex = Record<"earth" | "earthN" | "thatch" | "thatchN" | "brick" | "brickN" | "dust" | "dustN" | "timber" | "timberN" | "wool" | "woolN" | "horns", Texture>;

/** kind, first scan, second scan. Swap a scan here and the wear, dirt and grading still apply. */
const TABLE: Record<string, { kind: number; a?: keyof Tex; b?: keyof Tex; two?: boolean; inside?: boolean; /** stands where the probe's own shadow can fall */ near?: boolean; defs?: Record<string, string> }> = {
  terrain: { kind: 0, a: "earth", b: "thatch", defs: { GROUND: "" } },
  soil: { kind: 1, a: "earth", near: true, defs: { GROUND: "" } },
  white: { kind: 2, a: "brick", b: "earth" },
  clay: { kind: 3, a: "earth" },
  slate: { kind: 4, a: "dust", two: true },
  wood: { kind: 5, a: "timber", two: true, near: true },
  paint: { kind: 6, a: "timber" },
  felt: { kind: 7, a: "wool", two: true },
  band: { kind: 8, a: "wool", two: true },
  carved: { kind: 13, a: "timber" },
  rope: { kind: 9 },
  straw: { kind: 10, b: "thatch", two: true },
  dark: { kind: 11 },
  iron: { kind: 12, two: true },
  leaf: { kind: 14, two: true, near: true, defs: { LEAF: "" } },
  frontSoil: { kind: 1, a: "earth", near: true, defs: { GROUND: "" } },
  frontLeaf: { kind: 14, two: true, defs: { LEAF: "" } },
  curtain: { kind: 17, two: true },
  probe: { kind: 15, near: true },
  electrode: { kind: 15, near: true },
  strap: { kind: 16, two: true, near: true },
  inFelt: { kind: 7, a: "wool", two: true, inside: true },
  inWood: { kind: 13, a: "timber", two: true, inside: true },
  inBand: { kind: 8, a: "wool", two: true, inside: true },
  inRug: { kind: 8, a: "wool", two: true, inside: true, defs: { RUG: "" } },
};

export function surface(name: string, shared: Record<string, IUniform>, tex: Tex) {
  const t = TABLE[name];
  const get = (k?: keyof Tex) => ({ value: k ? tex[k] : null });
  return new ShaderMaterial({
    name,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: t.two ? DoubleSide : FrontSide,
    defines: { KIND: t.kind, RANGE: t.inside ? "1.0" : "4.0", ...(t.two ? { TWO: "" } : {}), ...(t.near ? { PROBE_SHADOW: "" } : {}), ...(t.inside ? { INSIDE: "", NO_SHADOW: "" } : {}), ...t.defs },
    uniforms: { ...shared, tA: get(t.a), tAN: get(t.a && (`${t.a}N` as keyof Tex)), tB: get(t.b), tBN: get(t.b && (`${t.b}N` as keyof Tex)), tHorns: { value: tex.horns } },
  });
}
