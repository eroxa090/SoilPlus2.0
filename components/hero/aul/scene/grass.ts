import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform } from "three";
import { COMMON } from "./glsl";
import type { World } from "./world";

const VERT = /* glsl */ `
#define FEW_TAPS
${COMMON}
attribute vec4 blade; // angle, lean, height, foot offset
attribute vec3 iPos;
attribute vec4 iLook, iLit; // turn, size, tint, kind
uniform vec2 uGust; uniform vec3 uTouch; uniform float uPixel, uWind;
varying vec3 vP, vCol, vN; varying float vT, vVis, vSide;
void main() {
  float t = position.y, size = iLook.y * 3.0, turn = iLook.x * 6.2831853;
  float a = blade.x + turn, rnd = fract(blade.x * 3.7 + iLook.x * 17.0), h = blade.z * size;
  vec2 d = vec2(sin(a), cos(a));
  vec3 root = iPos + vec3(d.x, 0.0, d.y) * blade.w;
  // wind: long bands crossing the steppe, a flutter on top, and whatever the pointer stirs
  vec2 wp = root.xz; float band = textureLod(uNoise, wp * 0.014 - uGust * 0.014, 0.0).r, fine = textureLod(uNoise, wp * 0.07 - uGust * 0.09, 0.0).g;
  float w = uWind * (0.16 + 1.5 * sq(smoothstep(0.35, 0.8, band)) + 0.35 * (fine - 0.4));
  vec2 to = wp - uTouch.xy; w += uTouch.z * exp(-dot(to, to) * 0.5) * 1.3;
  w += sin(uTime * (3.0 + rnd * 2.5) + rnd * 40.0) * 0.05 * (0.4 + uWind);
  #ifdef FEATHER
  float bend = 0.95; w = w * 1.7 + 0.25;
  #else
  float bend = 0.75;
  #endif
  vec2 lean = d * blade.y + vec2(-0.93, -0.36) * w; float l = length(lean); lean *= min(1.0, 1.15 / max(l, 1e-3));
  float k = pow(t, 1.7); vec3 p = root + vec3(lean.x * h * k * bend, h * t * (1.0 - 0.32 * min(l, 1.2) * t), lean.y * h * k * bend);
  float t2 = max(t - 0.12, 0.0), k2 = pow(t2, 1.7); vec3 q = root + vec3(lean.x * h * k2 * bend, h * t2 * (1.0 - 0.32 * min(l, 1.2) * t2), lean.y * h * k2 * bend);
  vec3 T = normalize(p - q + vec3(0.0, 1e-4, 0.0)), V = cameraPosition - p; float dist = length(V);
  vec3 S = normalize(mix(cross(T, V / dist), vec3(d.y, 0.0, -d.x), 0.35));
  #ifdef FEATHER
  float width = 0.0009 + 0.0021 * smoothstep(0.35, 0.6, t) * (1.0 - smoothstep(0.75, 1.0, t));
  #else
  float width = 0.0022 * (1.0 - 0.8 * t * t) * (0.6 + 0.8 * rnd);
  #endif
  float least = dist * uPixel * 0.42; vVis = 1.0; width = max(width * WIDE, least * WIDE);
  p += S * position.x * width; vP = p; vT = t; vSide = position.x;
  vN = normalize(cross(S, T) + S * position.x * 0.6);
  vec3 gold = vec3(0.33, 0.205, 0.082), pale = vec3(0.43, 0.325, 0.18), green = vec3(0.145, 0.14, 0.055), rust = vec3(0.21, 0.10, 0.042);
  vec3 c = mix(gold, pale, fract(iLook.z * 5.0 + rnd)); c = mix(c, green, smoothstep(0.30, 0.05, iLook.z) * 0.8 * step(0.3, rnd)); c = mix(c, rust, smoothstep(0.75, 1.0, iLook.z) * 0.5);
  #ifdef FEATHER
  c = mix(c, vec3(0.60, 0.50, 0.35), smoothstep(0.35, 0.65, t) * 0.85);
  #endif
  vCol = c; vec3 amb = iLit.rgb * iLit.rgb * 4.0;
  float vis = sunShadow(vec3(root.x, root.y + 0.12 * h + h * 0.5 * t, root.z), rnd), cl = cloudLight(root.xz);
  vVis = vis * cl; vCol *= 1.0; vLitAmb = amb * AMB * mix(0.72, 1.0, cl);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`.replace("varying vec3 vP, vCol, vN;", "varying vec3 vP, vCol, vN, vLitAmb;");

const FRAG = /* glsl */ `
#define NO_SHADOW
${COMMON}
varying vec3 vP, vCol, vN, vLitAmb; varying float vT, vVis, vSide;
void main() {
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float nl = dot(N, uSunDir), deep = smoothstep(-0.05, 0.75, vT), through = pow(max(dot(-V, uSunDir), 0.0), 2.5);
  vec3 sun = uSunCol * vVis * mix(0.10, 1.0, deep) * (0.30 + 0.45 * max(nl, 0.0) + 0.38 * max(-nl, 0.0) + 1.1 * through) / PI;
  vec3 amb = vLitAmb * mix(0.34, 1.0, deep);
  vec3 c = vCol * mix(vec3(0.62, 0.56, 0.5), vec3(1.0), deep);
  #ifdef FEATHER
  c *= 0.82 + 0.18 * sin(vP.y * 900.0 + vSide * 9.0); sun *= 1.0 + 0.5 * smoothstep(0.4, 0.7, vT);
  #endif
  gl_FragColor = vec4(haze(c * (sun + amb), vP), 1.0);
}`;

function tuft(blades: number, segments: number, seed: number, height: [number, number], lean: [number, number], foot: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pos: number[] = [];
  const blade: number[] = [];
  const index: number[] = [];
  for (let b = 0; b < blades; b++) {
    const base = pos.length / 3;
    const look = [(b / blades) * Math.PI * 2 + rnd() * 1.4, lean[0] + (lean[1] - lean[0]) * rnd(), height[0] + (height[1] - height[0]) * rnd(), foot * Math.sqrt(rnd())];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      for (const side of i === segments ? [0] : [-1, 1]) {
        pos.push(side, t, 0);
        blade.push(...look);
      }
      if (i < segments - 1) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      else if (i === segments - 1) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("blade", new BufferAttribute(new Float32Array(blade), 4));
  g.setIndex(index);
  return g;
}

export function buildGrass(world: World, shared: Record<string, IUniform>) {
  const { pos, look, lit, count } = world.grass;
  // full tufts within reach of the camera, thinner ones where a blade is less than a pixel
  const make = (g: InstancedBufferGeometry, kind: 0 | 1, near: boolean) => {
    const own: number[] = [];
    for (let i = 0; i < count; i++) if (look.getW(i) > 0.5 === (kind === 1) && Math.hypot(pos.getX(i) - 0.5, pos.getZ(i) + 8.5) < 15 === near) own.push(i);
    const pick = (from: InstancedBufferAttribute, Kind: Float32ArrayConstructor | Uint8ArrayConstructor) => {
      const n = from.itemSize;
      const out = new Kind(own.length * n);
      own.forEach((i, k) => { for (let c = 0; c < n; c++) out[k * n + c] = from.array[i * n + c]; });
      return new InstancedBufferAttribute(out, n, from.normalized);
    };
    g.setAttribute("iPos", pick(pos, Float32Array));
    g.setAttribute("iLook", pick(look, Uint8Array));
    g.setAttribute("iLit", pick(lit, Uint8Array));
    const mesh = new Mesh(g, new ShaderMaterial({ name: kind ? "feather" : "grass", vertexShader: VERT, fragmentShader: FRAG, uniforms: shared, defines: { ...(kind ? { FEATHER: "" } : {}), WIDE: near ? "1.0" : "1.9" }, side: DoubleSide }));
    mesh.frustumCulled = false;
    return { mesh, g, total: own.length };
  };
  const kinds = [
    make(tuft(17, 3, 7, [0.1, 0.44], [0.12, 1.25], 0.13), 0, true),
    make(tuft(8, 2, 11, [0.16, 0.44], [0.12, 1.1], 0.15), 0, false),
    make(tuft(20, 6, 23, [0.34, 0.74], [0.15, 0.85], 0.07), 1, true),
    make(tuft(10, 3, 29, [0.38, 0.74], [0.15, 0.85], 0.09), 1, false),
  ];
  return {
    meshes: kinds.map((k) => k.mesh),
    /** The list is shuffled when baked, so any prefix is an even thinning. */
    density(share: number) {
      for (const k of kinds) k.g.instanceCount = Math.floor(k.total * share);
    },
  };
}
