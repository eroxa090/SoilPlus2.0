import { DepthTexture, Matrix4, Vector3, type PerspectiveCamera, GLSL3, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RawShaderMaterial, Scene, UnsignedIntType, Vector2, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";
import { COMMON } from "./glsl";

const VERT = `in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEAD = `precision highp float; in vec2 vUv; out vec4 o;`;

/** Lens and film: depth of field, a little glow, the beam through the smoke, tone, grain. */
export class Post {
  main: WebGLRenderTarget;
  private half: WebGLRenderTarget;
  private blur: WebGLRenderTarget;
  private glowA: WebGLRenderTarget;
  private glowB: WebGLRenderTarget;
  private beam: WebGLRenderTarget;
  private scene = new Scene();
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mats: Record<"half" | "blur" | "glow" | "beam" | "final", RawShaderMaterial>;
  lens = { uFocus: { value: 12 }, uAperture: { value: 0 }, uExposure: { value: 1 }, uBeamOn: { value: 0 }, uPortrait: { value: 0 } } satisfies Record<string, IUniform>;

  constructor(private renderer: WebGLRenderer, shared: Record<string, IUniform>, samples: number, near: number, far: number, private rich: boolean) {
    const rt = (extra = {}) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...extra });
    const depth = new DepthTexture(4, 4, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.main = rt({ depthBuffer: true, samples, depthTexture: depth });
    this.half = rt(); this.blur = rt(); this.glowA = rt(); this.glowB = rt(); this.beam = rt();
    const mat = (fragmentShader: string, uniforms: Record<string, IUniform>, defines: Record<string, string> = {}) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
    const zed = `uniform highp sampler2D tDepth; float zAt(vec2 p) { float d = textureLod(tDepth, p, 0.0).r; return ${near.toFixed(3)} * ${far.toFixed(1)} / (${far.toFixed(1)} - d * ${(far - near).toFixed(3)}); }`;
    const lens = this.lens;
    this.mats = {
      half: mat(`${HEAD} uniform sampler2D tMain; uniform vec2 uPx; uniform float uFocus, uAperture; ${zed}
        void main() { vec3 c = vec3(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec2 q = vUv + (vec2(i & 1, i >> 1) - 0.5) * uPx; vec3 s = textureLod(tMain, q, 0.0).rgb; float k = 1.0 / (1.0 + max(s.r, max(s.g, s.b)) * 0.4); c += s * k; w += k; }
          float z = zAt(vUv); o = vec4(c / w, clamp(uAperture * (z - uFocus) / z, -1.0, 1.0)); }`, { tMain: { value: this.main.texture }, tDepth: { value: depth }, uPx: { value: new Vector2() }, uFocus: lens.uFocus, uAperture: lens.uAperture }),
      blur: mat(`${HEAD} uniform sampler2D tHalf; uniform vec2 uPx; uniform float uRadius;
        void main() { vec4 c = textureLod(tHalf, vUv, 0.0); vec3 sum = c.rgb; float w = 1.0, a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283; float far = 0.0;
          for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.39996 + a0; vec4 s = textureLod(tHalf, vUv + vec2(cos(a), sin(a)) * r * uRadius * uPx, 0.0);
            float reach = s.a > c.a ? min(abs(s.a), abs(c.a) * 1.6 + 0.02) : abs(s.a), k = smoothstep(r - 0.12, r + 0.04, reach); sum += s.rgb * k; w += k; far = max(far, k * abs(s.a)); }
          o = vec4(sum / w, max(abs(c.a), far)); }`, { tHalf: { value: this.half.texture }, uPx: { value: new Vector2() }, uRadius: { value: 1 } }, { TAPS: rich ? "40" : "20" }),
      glow: mat(`${HEAD} uniform sampler2D tIn; uniform vec2 uStep; uniform float uCut; void main() { vec3 c = vec3(0.0); float w = 0.0; for (int i = -7; i <= 7; i++) { float k = exp(-float(i * i) / 18.0); vec3 s = textureLod(tIn, vUv + uStep * float(i), 0.0).rgb; s = max(s - uCut, 0.0); c += s * k; w += k; } o = vec4(c / w, 1.0); }`, { tIn: { value: null }, uStep: { value: new Vector2() }, uCut: { value: 0 } }),
      beam: mat(`${HEAD}
        #define NO_SHADOW
        #define cameraPosition uEye
        uniform vec3 uEye, uAxis; uniform mat4 uInv;
        ${COMMON}
        ${zed}
        void main() {
          vec4 e = uInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(e.xyz / e.w - cameraPosition), p0 = cameraPosition; float z = zAt(vUv);
          float end = min(z / max(dot(d, uAxis), 0.1), 6.5), st = end / float(STEPS), j = ign(gl_FragCoord.xy + fract(uTime) * 61.0); vec3 sum = vec3(0.0); float T = 1.0;
          for (int i = 0; i < STEPS; i++) { vec3 p = p0 + d * (float(i) + j) * st; if (dot(p.xz, p.xz) > 9.0 || p.y > 3.25) continue;
            vec3 q = p * 0.16 + vec3(0.02, -0.035, 0.013) * uTime; float n = textureLod(uNoise, q.xy + q.z * 0.6, 0.0).r * textureLod(uNoise, q.zy * 1.9 - q.x, 0.0).g * 3.2;
            float dens = 0.012 + 0.2 * n * n * mix(1.0, 0.45, smoothstep(0.5, 3.0, p.y)); float ph = 0.55 + 0.9 * pow(max(dot(d, uKeyDir), 0.0), 3.0);
            float day = uDoor * exp(-3.2 * length((p - vec3(0.0, 1.0, -2.9)) * vec3(0.9, 0.55, 0.62)));
            sum += T * st * (dens * uKeyCol * crownLight(p) * uCrown * ph * 0.40 + 0.035 * vec3(0.9, 0.78, 0.62) * day); T *= exp(-dens * st * 0.5); }
          o = vec4(sum, 1.0); }`, { ...shared, tDepth: { value: depth }, uInv: { value: new Matrix4() }, uEye: { value: new Vector3() }, uAxis: { value: new Vector3() } }, { STEPS: rich ? "34" : "18" }),
      final: mat(`${HEAD} uniform sampler2D tMain, tBlur, tGlowA, tGlowB, tBeam; uniform vec2 uRes; uniform float uExposure, uTime, uBeamOn, uAperture, uFocus, uPortrait; ${zed}
        vec3 agx(vec3 c) { // AgX, after Troy Sobotka and Benjamin Wrensch
          c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
          c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0); vec3 x2 = c * c, x4 = x2 * x2;
          c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = pow(max(c, 0.0), vec3(1.34)); l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (c - l) * 1.36;
          c = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c; return clamp(c, 0.0, 1.0); }
        float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() { vec2 e = 1.0 / vec2(textureSize(tBlur, 0)); vec4 b = 0.25 * (textureLod(tBlur, vUv + e * vec2(0.75, 0.25), 0.0) + textureLod(tBlur, vUv + e * vec2(-0.25, 0.75), 0.0) + textureLod(tBlur, vUv + e * vec2(-0.75, -0.25), 0.0) + textureLod(tBlur, vUv + e * vec2(0.25, -0.75), 0.0)); vec3 c = textureLod(tMain, vUv, 0.0).rgb; float z = zAt(vUv), coc = abs(uAperture * (z - uFocus) / z);
          c = mix(c, b.rgb, smoothstep(0.035, 0.16, max(coc, b.a * 0.9)));
          if (uBeamOn > 0.0) { vec3 q = vec3(0.0); for (int i = 0; i < 9; i++) q += textureLod(tBeam, vUv + e * 1.5 * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0), 0.0).rgb; c += q * uBeamOn / 9.0; } c += textureLod(tGlowA, vUv, 0.0).rgb * 0.07 + textureLod(tGlowB, vUv, 0.0).rgb * 0.09;
          vec2 v = (vUv - 0.5) * vec2(mix(1.0, 0.7, uPortrait), 1.0); c *= uExposure * mix(1.0, 0.72, smoothstep(0.16, 0.62, dot(v, v) * 1.5));
          c = agx(c); c = mix(c, c * vec3(1.015, 1.0, 0.985) + vec3(-0.006, 0.0, 0.010), 1.0);
          float g = (h(gl_FragCoord.xy + fract(uTime) * 517.0) + h(gl_FragCoord.yx + fract(uTime * 1.7) * 311.0) - 1.0), l = dot(c, vec3(0.3, 0.6, 0.1)); c += g * 0.02 * (1.0 - 0.6 * l);
          o = vec4(c, 1.0); }`, { tMain: { value: this.main.texture }, tBlur: { value: this.blur.texture }, tGlowA: { value: this.glowA.texture }, tGlowB: { value: this.glowB.texture }, tBeam: { value: this.beam.texture }, tDepth: { value: depth }, uRes: { value: new Vector2() }, uTime: shared.uTime, ...lens }),
    };
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  size(w: number, h: number) {
    this.main.setSize(w, h);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.half.setSize(hw, hh); this.blur.setSize(hw, hh); this.beam.setSize(hw, hh);
    this.glowA.setSize(Math.ceil(w / 8), Math.ceil(h / 8)); this.glowB.setSize(Math.ceil(w / 8), Math.ceil(h / 8));
    this.mats.half.uniforms.uPx.value.set(1 / w, 1 / h);
    this.mats.blur.uniforms.uPx.value.set(1 / hw, 1 / hh);
    this.mats.blur.uniforms.uRadius.value = hh * 0.034;
  }

  private pass(m: RawShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.cam);
  }

  render(camera: PerspectiveCamera) {
    const { half, blur, glow, beam, final } = this.mats;
    this.pass(half, this.half);
    this.pass(blur, this.blur);
    const w = this.glowA.width, h = this.glowA.height;
    glow.uniforms.tIn.value = this.half.texture; glow.uniforms.uCut.value = 0.9 / Math.max(this.lens.uExposure.value, 0.2); glow.uniforms.uStep.value.set(1.6 / w, 0); this.pass(glow, this.glowB);
    glow.uniforms.tIn.value = this.glowB.texture; glow.uniforms.uCut.value = 0; glow.uniforms.uStep.value.set(0, 1.6 / h); this.pass(glow, this.glowA);
    glow.uniforms.tIn.value = this.glowA.texture; glow.uniforms.uStep.value.set(3.6 / w, 3.6 / h); this.pass(glow, this.glowB);
    if (this.lens.uBeamOn.value > 0) { beam.uniforms.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); beam.uniforms.uEye.value.copy(camera.position); camera.getWorldDirection(beam.uniforms.uAxis.value); this.pass(beam, this.beam); }
    this.pass(final, null);
  }

  dispose() {
    for (const t of [this.main, this.half, this.blur, this.glowA, this.glowB, this.beam]) t.dispose();
    this.main.depthTexture?.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    this.quad.geometry.dispose();
  }
}
