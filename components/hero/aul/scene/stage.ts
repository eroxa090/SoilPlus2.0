import { BoxGeometry, BufferAttribute, Color, DataTexture, DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, NoToneMapping, OrthographicCamera, PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, Texture, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type IUniform, type ShaderMaterial } from "three";
import { buildCover, buildDust, buildSky, buildSmoke } from "./air";
import { buildEarth } from "./earth";
import { buildGrass } from "./grass";
import { INTRO_SECONDS, deed, groundState, makePath, type Shot } from "./path";
import { Post } from "./post";
import { buildProbe } from "./probe";
import { surface, type Tex } from "./surfaces";
import { loadWorld } from "./world";

const BASE = "/hero-aul/";
const DEG = Math.PI / 180;
const NEAR = 0.05;
const FAR = 1100;
const direction = (az: number, el: number) => new Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));

/** Quality steps: pixels drawn, share of grass, shadow taps. */
const TIERS = [
  { pixels: 0.62e6, grass: 0.32, taps: 4 },
  { pixels: 1.0e6, grass: 0.5, taps: 6 },
  { pixels: 1.5e6, grass: 0.75, taps: 8 },
  { pixels: 2.3e6, grass: 1, taps: 12 },
];

/** Seconds into the entrance before scrolling may take the camera: it has to be out of the door first. */
const OUTSIDE = 6.4;

export type AulStage = {
  /** Where the page is; the camera follows at its own pace and reports back through onProgress. */
  scroll(progress: number): void;
  /** Share of water in the soil, 0..1: how far the damp spreads from the blade. */
  moisture(share: number): void;
  pointer(x: number, y: number): void;
  resize(width: number, height: number): void;
  run(on: boolean): void;
  /** Runs the rest of the entrance in under a second. */
  hurry(): void;
  dispose(): void;
  /** Freezes the scene at a moment, from any viewpoint; used to render the posters and the page headers. */
  hold(seconds: number | null, progress?: number, view?: Partial<Shot>): void;
  stats(): { ms: number; tier: number; triangles: number; calls: number };
};

type Options = { width: number; height: number; phone: boolean; intro: boolean; signal: AbortSignal; /** The camera has come to rest in the open. */ onArrive(): void; /** Where the camera really is along the scroll score. */ onProgress(progress: number): void; onLost(): void };

export async function createStage(canvas: HTMLCanvasElement, o: Options): Promise<AulStage> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.toneMapping = NoToneMapping;
  renderer.info.autoReset = false;
  renderer.setClearColor(new Color(0, 0, 0), 1);
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T) => (trash.push(t), t);
  const free = () => { for (const t of trash) t.dispose(); renderer.dispose(); renderer.forceContextLoss(); };

  try {
    const load = async (file: string, wrap: Texture["wrapS"] = RepeatWrapping, mips = true) => {
      const res = await fetch(BASE + file + ".webp", { signal: o.signal });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      const t = keep(new Texture(await createImageBitmap(await res.blob(), { imageOrientation: "flipY", colorSpaceConversion: "none" })));
      t.flipY = false;
      t.wrapS = t.wrapT = wrap;
      t.generateMipmaps = mips;
      t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
      t.anisotropy = o.phone ? 2 : 8;
      t.needsUpdate = true;
      return t;
    };
    const names = ["earth", "thatch", "brick", "dust", "timber", "wool"] as const;
    const [world, sky, env, horns, ...scans] = await Promise.all([
      loadWorld(BASE + "aul.bin", o.signal),
      load(o.phone ? "sky-small" : "sky", MirroredRepeatWrapping, false),
      load("env"),
      load("horns"),
      ...names.flatMap((n) => [load(n, n === "thatch" ? MirroredRepeatWrapping : RepeatWrapping), load(`${n}-n`, n === "thatch" ? MirroredRepeatWrapping : RepeatWrapping)]),
    ]);
    if (o.signal.aborted) throw new DOMException("aborted", "AbortError");
    const tex = { horns } as Tex;
    names.forEach((n, i) => { tex[n] = scans[i * 2]; tex[`${n}N`] = scans[i * 2 + 1]; });

    const sun = direction(108, 13);
    const shared: Record<string, IUniform> = {
      uTime: { value: 0 }, uSunDir: { value: sun }, uSunCol: { value: new Vector3(20, 12.2, 6.0) }, uKeyDir: { value: direction(118, 56) }, uKeyCol: { value: new Vector3(17, 13, 8.8) },
      uShadowMat: { value: new Matrix4() }, uShadowPx: { value: new Vector2() }, uShadowTaps: { value: 8 }, uShadow: { value: null },
      uNoise: { value: keep(noiseTexture()) }, uEnv: { value: env }, uReveal: { value: 0 }, uCrown: { value: 0 }, uDoor: { value: 0 },
      uProbeShadow: { value: null }, uProbeShadowMat: { value: new Matrix4() }, uProbeShadowPx: { value: new Vector2() }, uGround: { value: world.at.probe.p[1] }, uGlow: { value: 0 },
      uGust: { value: new Vector2() }, uTouch: { value: new Vector3(0, -12, 0) }, uPixel: { value: 0.001 }, uWind: { value: 0.3 },
    };

    /* ------------------------------------------------ scene ---- */
    const scene = new Scene();
    const indoors: Mesh[] = [];
    const outdoors: Mesh[] = [];
    const byName: Record<string, Mesh> = {};
    for (const m of world.meshes) {
      if (m.name === "face") continue;
      keep(m.geometry);
      const mesh = new Mesh(m.geometry, keep(surface(m.name, shared, tex)));
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      byName[m.name] = mesh;
      (m.name.startsWith("in") ? indoors : outdoors).push(mesh);
      scene.add(mesh);
    }
    const leaves = [-1, 1].map((side) => {
      const g = keep(new BoxGeometry(0.472, 1.47, 0.036).translate((-side * 0.472) / 2, 0.735 + 0.095, 0));
      const n = g.getAttribute("position").count;
      const flat = (v: number[]) => new BufferAttribute(new Uint8Array(Array.from({ length: n }, () => v).flat()), 4, true);
      const nor = g.getAttribute("normal");
      const look = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) look.set([Math.round(nor.getX(i) * 127) & 255, Math.round(nor.getZ(i) * 127) & 255, 110, 0], i * 4);
      g.setAttribute("look", new BufferAttribute(look, 4, true));
      g.setAttribute("lit", flat([44, 38, 32, 0]));
      g.setAttribute("day", flat([120, 108, 92, 0]));
      const uv = g.getAttribute("uv") as BufferAttribute;
      const p = g.getAttribute("position");
      for (let i = 0; i < n; i++) uv.setXY(i, 100 - side * (p.getX(i) + (side * 0.472) / 2), p.getY(i) - 0.83);
      const m = new Mesh(g, byName.inWood.material);
      m.position.set(side * 0.478, 0, -2.9);
      m.frustumCulled = false;
      scene.add(m);
      indoors.push(m);
      return { m, side };
    });
    const cover = buildCover(shared, tex.wool);
    scene.add(cover);
    indoors.push(cover);
    keep(cover.geometry);
    keep(cover.material);
    const grass = buildGrass(world, shared);
    const motes = [buildDust(shared, true), buildDust(shared, false)];
    const [hx, , hz] = world.at.hearth;
    const smoke = [buildSmoke(shared, [hx, 0.75, hz], 0.2, 3.6, 1.5), buildSmoke(shared, world.at.chimney, 0.34, 5.5, 1.3)];
    const dome = buildSky(shared, sky);
    const foot = world.at.probe.p;
    const hang = world.at.probe.hang;
    const cut = world.meshes.find((m) => m.name === "face");
    if (!cut) throw new Error("aul.bin: the cut face is missing");
    const earth = keep(buildEarth(renderer, shared, tex.earth, cut.geometry, foot, o.phone));
    const probe = keep(buildProbe({ probe: byName.probe, electrode: byName.electrode, strap: byName.strap }, foot, sun, shared, o.phone));
    const front = [byName.frontSoil, byName.frontLeaf];
    const tool = [byName.probe, byName.electrode, byName.strap, probe.lead];
    scene.add(...earth.meshes, probe.lead);
    outdoors.push(...earth.meshes, probe.lead);
    for (const m of [...grass.meshes, ...motes, ...smoke, dome]) { scene.add(m); keep(m.geometry); keep(m.material as ShaderMaterial); }

    /* -------------------------- sun shadow, drawn once, the aul stands still ---- */
    {
      const w = o.phone ? 2048 : 4096, h = o.phone ? 768 : 1536;
      const eye = new OrthographicCamera(-30, 30, 11.25, -11.25, 1, 160);
      const centre = new Vector3(-1, 1.5, -25);
      eye.position.copy(centre).addScaledVector(sun, 80);
      eye.lookAt(centre);
      eye.updateMatrixWorld();
      const depth = new DepthTexture(w, h, UnsignedIntType);
      depth.compareFunction = LessEqualCompare;
      depth.minFilter = depth.magFilter = LinearFilter;
      const target = keep(new WebGLRenderTarget(w, h, { depthTexture: depth }));
      keep(depth);
      const flat = keep(new MeshBasicMaterial({ side: DoubleSide, colorWrite: false }));
      const hidden = [...grass.meshes, ...motes, ...smoke, dome, ...tool, ...earth.meshes, ...indoors, ...outdoors.filter((m) => (m.material as ShaderMaterial).name === "terrain")];
      hidden.forEach((m) => (m.visible = false));
      scene.overrideMaterial = flat;
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
      hidden.forEach((m) => (m.visible = true));
      const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      (shared.uShadowMat.value as Matrix4).copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      (shared.uShadowPx.value as Vector2).set(1 / w, 1 / h);
      shared.uShadow.value = depth;
    }

    /* ------------------------------------------------ camera, clock ---- */
    const camera = new PerspectiveCamera(38, 1, NEAR, FAR);
    camera.rotation.order = "YXZ";
    const post = keep(new Post(renderer, shared, o.phone ? 2 : 4, NEAR, FAR, !o.phone));
    let tier = o.phone ? 1 : 3;
    let path = makePath(o.width, o.height, foot);
    let width = o.width, height = o.height;
    let intro = o.intro ? 0 : INTRO_SECONDS;
    let rate = 1, goal = 0, progress = 0, held: { t: number; q: number; view?: Partial<Shot> } | null = null;
    const point = new Vector2(), aim = new Vector2(), push = new Vector2();
    let stir = 0, arrived = false, damp = 0.57, told = -1;
    const a: Shot = { ...path.rest }, b: Shot = { ...path.rest }, shot: Shot = { ...path.rest };
    const channels = Object.keys(shot) as (keyof Shot)[];

    const resize = (w: number, h: number) => {
      width = w; height = h;
      path = makePath(w, h, foot);
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(TIERS[tier].pixels / (w * h)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      post.size(Math.round(w * ratio), Math.round(h * ratio));
      camera.aspect = w / h;
      grass.density(TIERS[tier].grass);
      shared.uShadowTaps.value = TIERS[tier].taps;
      post.lens.uPortrait.value = w < h ? 1 : 0;
    };

    const ease = (from: number, to: number, speed: number, dt: number) => from + (to - from) * (1 - Math.exp(-speed * dt));
    const step = (dt: number, still: boolean) => {
      const time = (shared.uTime.value += dt);
      if (!still) {
        if (intro < INTRO_SECONDS) intro = Math.min(INTRO_SECONDS, intro + dt * rate);
        if (!arrived && intro > 6.2) { arrived = true; o.onArrive(); }
        if (intro > OUTSIDE) {
          const next = Math.abs(goal - progress) < 1e-4 ? goal : ease(progress, goal, 7, dt);
          progress += Math.min(0.9 * dt, Math.max(-1.6 * dt, next - progress)); // a flick still shows the ground opening
        }
      }
      const q = held ? held.q : progress;
      if (q !== told) { told = q; o.onProgress(q); }
      const act = deed(q, hang);
      // the closing frames are measured against the page to the pixel: nothing may sway there
      const loose = 1 - Math.min(1, Math.max(0, (q - 0.16) / 0.2));
      path.intro(held ? held.t : intro, a);
      path.scroll(q, b);
      // scrolling adds to wherever the entrance has got to, so neither ever jumps
      for (let i = 0; i < channels.length; i++) { const c = channels[i]; shot[c] = a[c] + b[c] - path.rest[c]; }
      shot.exposure = a.exposure * (b.exposure / path.rest.exposure);
      if (held?.view) Object.assign(shot, held.view);
      const ox = aim.x, oy = aim.y;
      aim.set(ease(aim.x, point.x, 3, dt), ease(aim.y, point.y, 3, dt));
      const settled = Math.min(1, Math.max(0, (a.z + 1) / (path.rest.z + 1)));
      const breath = still ? 0 : loose;
      camera.position.set(shot.x + aim.x * 0.16 * settled * loose + Math.sin(time * 0.31) * 0.012 * breath, shot.y - aim.y * 0.05 * settled * loose + Math.sin(time * 0.47) * 0.007 * breath, shot.z);
      camera.rotation.set((shot.pitch - aim.y * 0.7 * loose) * DEG, -(shot.yaw + aim.x * 1.5 * loose) * DEG, shot.roll * DEG);
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] -= shot.sx;
      camera.projectionMatrix.elements[9] -= shot.sy;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();

      // the pointer drags a gust over the grass where it points
      const speed = Math.hypot(aim.x - ox, aim.y - oy) / Math.max(dt, 1e-3);
      stir = ease(stir, Math.min(1, speed * 0.9), speed > stir ? 6 : 1.4, dt);
      const reach = Math.max(1.2, 7 - 14 * q);
      const heading = (shot.yaw + aim.x * 24) * DEG;
      push.set(camera.position.x + Math.sin(heading) * reach, camera.position.z - Math.cos(heading) * reach);
      (shared.uTouch.value as Vector3).set(push.x, push.y, stir);
      const gust = shared.uGust.value as Vector2;
      gust.x -= dt * 0.93 * (2.2 + 5 * shot.wind); gust.y -= dt * 0.36 * (2.2 + 5 * shot.wind);

      shared.uWind.value = shot.wind; shared.uReveal.value = shot.reveal; shared.uCrown.value = shot.crown; shared.uDoor.value = shot.door;
      shared.uPixel.value = (2 * Math.tan((shot.fov * DEG) / 2)) / (height * renderer.getPixelRatio());
      const swing = Math.min(1, shot.door * 1.08);
      for (const { m, side } of leaves) m.rotation.y = side * swing * 1.86;
      const inside = camera.position.z > -3.6;
      for (const m of indoors) m.visible = inside;
      motes[0].visible = inside && shot.pitch < 90;
      motes[1].visible = !inside;
      const seesOut = shot.door > 0.001 || !inside;
      for (const m of outdoors) m.visible = seesOut;
      for (const m of grass.meshes) m.visible = seesOut;
      for (const m of smoke) m.visible = seesOut;
      if (seesOut) {
        const drop = act.open * act.open * (3 - 2 * act.open);
        for (const m of front) { m.visible = act.open < 1; m.position.y = -0.52 * drop; m.updateMatrix(); }
        probe.step(dt, time, stir, aim.x * 0.25, act, hang);
        const g = groundState(width, height);
        earth.update({ open: act.open, lift: act.lift, roots: act.roots, burst: act.burst, lit: act.lit, half: (width * 0.5) / g.ppu + (width < height ? 0.9 : 0), moisture: damp });
        shared.uGlow.value = act.lit[3] * (1 + 0.25 * Math.sin(time * 1.7));
        // the camera is among the blades of the front half until it drops
        byName.strap.visible = q < 0.4;
      }
      post.lens.uFocus.value = shot.focus; post.lens.uAperture.value = shot.aperture; post.lens.uExposure.value = shot.exposure; 
      post.lens.uBeamOn.value = inside ? Math.min(1, Math.max(0, (camera.position.z + 3.5) / 1.2)) : 0;
    };
    const draw = () => {
      renderer.info.reset();
      if (byName.probe.visible) probe.shadow(renderer, scene);
      renderer.setRenderTarget(post.main);
      renderer.render(scene, camera);
      post.render(camera);
    };

    resize(width, height);
    step(0, true);
    await renderer.compileAsync(scene, camera);
    if (o.signal.aborted) throw new DOMException("aborted", "AbortError");
    {
      // Time the heaviest view behind the poster and start at a quality this GPU can hold.
      const gl = renderer.getContext();
      const pixel = new Uint8Array(4);
      const finish = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
      held = { t: INTRO_SECONDS, q: 0.36 }; // touch what only appears later, so the first scroll does not stall on it
      step(0, true);
      draw();
      held = { t: INTRO_SECONDS, q: 0 };
      step(0, true);
      let cost = Infinity;
      for (let i = 0; i < 4; i++) { const from = performance.now(); draw(); finish(); if (i) cost = Math.min(cost, performance.now() - from); }
      held = null;
      if (!o.phone) tier = cost < 15 ? 3 : cost < 21 ? 2 : cost < 38 ? 1 : 0;
      else tier = cost < 5 ? 2 : cost < 15 ? 1 : 0;
      resize(width, height);
    }
    step(0, true);
    draw();

    let frame = 0, last = 0, running = false, ms = 16, count = 0, slow = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const raw = now - last;
      last = now;
      const dt = Math.min(raw, 50) / 1000;
      // four strata are painted while the visitor is still in the yurt; in a hurry, all at once
      earth.paint(goal > 0.12 && intro > OUTSIDE - 1.2 ? 99 : o.phone ? 1 : 2);
      step(held ? 0 : dt, !!held);
      draw();
      if (raw < 200) ms += (raw - ms) * 0.06;
      if (++count > 45 && !held && tier > 0) { // step down only when it has been slow for a while
        slow = ms > 21 ? slow + 1 : Math.max(0, slow - 2);
        if (slow > 24) { tier--; slow = 0; count = 0; ms = 16; resize(width, height); }
      }
    };
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); running = false; o.onLost(); };
    canvas.addEventListener("webglcontextlost", lost);

    return {
      scroll: (p) => { goal = p; },
      moisture: (share) => { damp = share; },
      pointer: (x, y) => { point.set(x, y); },
      resize,
      hurry: () => { rate = Math.max(rate, (INTRO_SECONDS - intro) / 0.9); },
      run(on) {
        if (on === running) return;
        running = on;
        cancelAnimationFrame(frame);
        if (on) {
          if (goal > 0.3 && intro < INTRO_SECONDS) intro = INTRO_SECONDS; // opened or returned to further down the page
          if (Math.abs(goal - progress) > 0.4) progress = goal;
          last = performance.now(); count = 0; frame = requestAnimationFrame(loop);
        }
      },
      hold(t, q = 0, view) { held = t === null ? null : { t, q, view }; if (held) { earth.paint(99); step(0, true); draw(); } },
      stats: () => ({ ms, tier, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }),
      dispose() {
        cancelAnimationFrame(frame);
        canvas.removeEventListener("webglcontextlost", lost);
        free();
      },
    };
  } catch (e) {
    free();
    throw e;
  }
}

/** Four octaves of tiling value noise, one independent field per channel. */
function noiseTexture() {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let s = 20261;
  const rnd = () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(n * n);
    for (let oct = 0, cells = 6, amp = 1; oct < 5; oct++, cells *= 2, amp *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = (x / n) * cells, fy = (y / n) * cells;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        let u = fx - ix, v = fy - iy;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const g = (i: number, j: number) => grid[((iy + j) % cells) * cells + ((ix + i) % cells)];
        sum[y * n + x] += amp * ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v);
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of sum) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < sum.length; i++) data[i * 4 + c] = Math.round(((sum[i] - lo) / (hi - lo)) * 255);
  }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
