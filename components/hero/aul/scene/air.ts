import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type IUniform, type Texture } from "three";
import { COMMON } from "./glsl";

/** The photographed sky, regraded to evening and wrapped round the horizon. */
export function buildSky(shared: Record<string, IUniform>, photo: Texture) {
  const mesh = new Mesh(
    new SphereGeometry(900, 32, 16),
    new ShaderMaterial({
      name: "sky",
      side: BackSide,
      depthWrite: false,
      uniforms: { ...shared, tSky: { value: photo } },
      vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
uniform sampler2D tSky; varying vec3 vD;
vec3 lin(vec3 c) { return c * c * (c * 0.305 + 0.695); }
void main() {
  vec3 d = normalize(vD); float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0));
  float u = (az + 0.1) / 1.78 + 0.5 + uTime * 0.0004; u = 1.0 - abs(1.0 - mod(u, 2.0));
  vec2 side = vec2(u, clamp(el / 1.12 + 0.006, 0.0, 0.998)), up = vec2(0.32, 0.62) + d.xz / max(d.y, 0.2) * 0.34;
  vec3 c = lin(mix(textureLod(tSky, side, 0.0).rgb, textureLod(tSky, up, 0.0).rgb, smoothstep(0.95, 1.05, el)));
  float l = luma(c), s = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
  // evening: blue goes to slate, lit cloud goes to straw, the zenith closes in
  vec3 shade = mix(vec3(0.085, 0.155, 0.255), vec3(2.6, 1.9, 1.36), smoothstep(0.08, 0.95, l)); c = mix(c * vec3(1.25, 1.42, 1.6), shade, 0.62);
  c *= mix(1.1, 0.6, smoothstep(0.02, 0.7, el)); c *= 1.0 + 0.9 * pow(s, 3.0);
  c = mix(c, hazeColor(d), exp(-max(el, 0.0) * 15.0) * 0.93);
  gl_FragColor = vec4(c, 1.0);
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5; // after everything solid, so covered pixels are free
  return mesh;
}

/** One plume of lit smoke: 26 soft cards, moved entirely in the vertex shader. */
export function buildSmoke(shared: Record<string, IUniform>, at: [number, number, number], size: number, rise: number, density: number) {
  const n = 26;
  const g = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  g.setIndex(quad.getIndex());
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("seed", new InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i / n)), 1));
  g.instanceCount = n;
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      name: "smoke",
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      uniforms: { ...shared, uAt: { value: at }, uSize: { value: [size, rise, density] } },
      vertexShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
attribute float seed; uniform vec3 uAt, uSize; varying vec2 vQ; varying float vA, vSeed; varying vec3 vP;
void main() {
  float r = fract(seed * 7.13 + 0.17), t = fract(seed + uTime * 0.045), s = uSize.x * (0.35 + 3.6 * t);
  vec3 c = uAt + vec3(-0.93, 0.0, -0.36) * uSize.y * (t * t * 1.25 + 0.1 * t) + vec3(0.0, uSize.y * t * (1.0 - 0.36 * t), 0.0) + (vec3(r, fract(r * 9.1), fract(r * 23.7)) - 0.5) * s * 0.9;
  c.x += sin(t * 9.0 + uTime * 0.35) * 0.16 * t * uSize.y * 0.3;
  vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float a = r * 6.28 + uTime * 0.05 * (r - 0.5) * 4.0; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
  vP = c + (X * q.x + Y * q.y) * s; vQ = position.xy; vSeed = seed; vA = uSize.z * smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.6) / (0.4 + 2.2 * t);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,
      fragmentShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
varying vec2 vQ; varying float vA, vSeed; varying vec3 vP;
void main() {
  float r = length(vQ); if (r > 1.0) discard;
  float n = texture2D(uNoise, vQ * 0.23 + vSeed * 3.1).r * 0.65 + texture2D(uNoise, vQ * 0.6 - vSeed * 5.0 + uTime * 0.01).g * 0.45;
  float a = vA * smoothstep(1.0, 0.1, r + (0.55 - n) * 1.1) * smoothstep(0.25, 0.75, n);
  vec3 V = normalize(vP - cameraPosition); float ph = 0.45 + 1.8 * pow(max(dot(V, uSunDir), 0.0), 5.0);
  gl_FragColor = vec4(haze(vec3(1.25, 0.98, 0.76) * ph * cloudLight(vP.xz) + vec3(0.40, 0.395, 0.40), vP), min(a, 0.8));
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}

/** The felt over the crown: it is hauled off along -X as the entrance starts. */
export function buildCover(shared: Record<string, IUniform>, wool: Texture) {
  const mesh = new Mesh(
    new PlaneGeometry(1, 1, 60, 40),
    new ShaderMaterial({
      name: "cover",
      side: DoubleSide,
      uniforms: { ...shared, tWool: { value: wool } },
      vertexShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
varying vec2 vUv; varying vec3 vP; varying float vFold;
void main() {
  vUv = uv; float edge = mix(0.72, -0.95, uCrown), run = uCrown * (1.0 - uCrown) * 4.0;
  vec2 q = vec2(edge - (1.0 - uv.x) * 1.95, position.y * 2.0); q.x += 0.06 * sin(q.y * 9.0) * uv.x;
  float r = length(q), y = r < 0.72 ? 3.16 + 0.27 * (1.0 - r * r / 0.52) : 3.16 - (r - 0.72) * 0.36;
  float k = smoothstep(0.55, 1.0, uv.x); vFold = sin(q.x * 26.0 + sin(q.y * 5.0) * 1.6 + uTime * 0.6 * run) * (0.012 + 0.05 * k * (0.35 + run)) + textureLod(uNoise, q * 0.35, 0.0).r * 0.05;
  vP = vec3(q.x, y + 0.03 + vFold + 0.05 * run * k, q.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,
      fragmentShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
uniform sampler2D tWool; varying vec2 vUv; varying vec3 vP; varying float vFold;
void main() {
  vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (N.y > 0.0) N = -N; float w = texture2D(tWool, vUv * 4.0).r, n = texture2D(uNoise, vUv * 1.3).g;
  // daylight soaks through the wool, thinner where it is stretched
  vec3 c = vec3(0.30, 0.17, 0.08) * (0.10 + 0.55 * smoothstep(0.35, 0.8, n) * w) * (0.55 + 0.9 * max(dot(-N, uKeyDir), 0.0)) + vec3(0.05, 0.035, 0.022) * uCrown * (0.5 - 0.5 * N.x);
  gl_FragColor = vec4(c * smoothstep(-0.06, 0.05, vFold + 0.02), 1.0);
}`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

/** Motes: they only exist where the sun finds them. */
export function buildDust(shared: Record<string, IUniform>, inside: boolean) {
  const n = inside ? 420 : 520;
  const g = new BufferGeometry();
  const p = new Float32Array(n * 3);
  let s = inside ? 91 : 17;
  for (let i = 0; i < p.length; i++) p[i] = ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  g.setAttribute("position", new BufferAttribute(p, 3));
  const mesh = new Points(
    g,
    new ShaderMaterial({
      name: "dust",
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: shared,
      defines: inside ? { INDOORS: "" } : {},
      vertexShader: /* glsl */ `
#define NO_SHADOW
${COMMON}
uniform float uPixel; varying float vA; varying vec3 vC;
void main() {
  vec3 q = position, w; float t = uTime * 0.02;
  #ifdef INDOORS
  q = fract(q + vec3(t * 0.3, -t * 0.35 + sin(uTime * 0.2 + q.x * 30.0) * 0.01, t * 0.2)); w = vec3(q.x * 4.4 - 3.0, q.y * 3.0, q.z * 4.0 - 1.6); float lit = crownLight(w) * uCrown; vC = uKeyCol * 0.42;
  #else
  vec3 box = vec3(9.0, 2.2, 9.0); q = fract(q + vec3(-t * 1.9, sin(uTime * 0.3 + q.z * 40.0) * 0.02, -t * 0.7) - cameraPosition / box); w = cameraPosition + (q - 0.5) * box; w.y = 0.05 + q.y * 2.0; float lit = cloudLight(w.xz) * (0.12 + 1.6 * pow(max(dot(normalize(w - cameraPosition), uSunDir), 0.0), 3.0)); vC = uSunCol * 0.5;
  #endif
  float d = length(w - cameraPosition), tw = 0.5 + 0.5 * sin(uTime * 1.3 + position.x * 90.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); float px = 0.0026 / (d * uPixel); gl_PointSize = clamp(px * 2.0, 1.5, 9.0); vA = lit * tw * min(1.0, px) * smoothstep(0.25, 0.9, d);
}`,
      fragmentShader: `varying float vA; varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * vA * smoothstep(1.0, 0.2, r), 1.0); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}
