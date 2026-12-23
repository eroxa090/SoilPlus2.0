import { BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, DynamicDrawUsage, Euler, LessEqualCompare, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, OrthographicCamera, Quaternion, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type IUniform, type Scene, type ShaderMaterial, type WebGLRenderer } from "three";
import { SENSORS } from "./path";

/** Grip to ring to arm, metres: how far below the arm the foot of the probe hangs. */
const ARM = 0.39;
const LAYER = 1;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
const UPRIGHT = new Quaternion();

/** A tube whose points are rewritten in place: the electrode's lead. */
class Lead {
  readonly mesh: Mesh;
  private readonly seg = 40;
  private readonly rad = 8;
  private readonly pos: BufferAttribute;
  private readonly look: BufferAttribute;
  private readonly p = new Vector3();
  private readonly q = new Vector3();
  private readonly n = new Vector3();
  private readonly b = new Vector3();
  constructor(material: ShaderMaterial) {
    const n = (this.seg + 1) * (this.rad + 1);
    this.pos = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.look = new BufferAttribute(new Uint8Array(n * 4), 4, true).setUsage(DynamicDrawUsage);
    const lit = new Uint8Array(n * 4).fill(118);
    const index: number[] = [];
    for (let i = 0; i < this.seg; i++) for (let j = 0; j < this.rad; j++) {
      const a = i * (this.rad + 1) + j, c = a + this.rad + 1;
      index.push(a, c, a + 1, c, c + 1, a + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", this.pos);
    g.setAttribute("look", this.look);
    g.setAttribute("lit", new BufferAttribute(lit, 4, true));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(n * 2), 2));
    g.setIndex(index);
    this.mesh = new Mesh(g, material);
  }
  private static at(o: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) {
    const u = 1 - t;
    return o.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
  }
  set(a: Vector3, b: Vector3, c: Vector3, d: Vector3, radius: number) {
    let k = 0;
    for (let i = 0; i <= this.seg; i++) {
      const t = i / this.seg;
      Lead.at(this.p, a, b, c, d, t);
      Lead.at(this.q, a, b, c, d, t + 0.002).sub(this.p).normalize();
      this.n.set(0, 0, 1).cross(this.q).normalize();
      this.b.crossVectors(this.q, this.n);
      for (let j = 0; j <= this.rad; j++) {
        const w = (j / this.rad) * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w);
        const nx = this.n.x * cs + this.b.x * sn, ny = this.n.y * cs + this.b.y * sn, nz = this.n.z * cs + this.b.z * sn;
        this.pos.setXYZ(k, this.p.x + nx * radius, this.p.y + ny * radius, this.p.z + nz * radius);
        // octahedral normal in signed bytes, mask 3 (rubber)
        const l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz);
        let ex = nx / l, ez = nz / l;
        if (ny < 0) [ex, ez] = [(1 - Math.abs(ez)) * (ex < 0 ? -1 : 1), (1 - Math.abs(ex)) * (ez < 0 ? -1 : 1)];
        (this.look.array as Uint8Array).set([Math.round(ex * 127) & 255, Math.round(ez * 127) & 255, 77, 0], k * 4);
        k++;
      }
    }
    this.pos.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}

type Deed = { free: number; lift: number; square: number; electrode: number };

/** The tool on its strap: a pendulum in the wind, then something held in a hand. */
export function buildProbe(meshes: { probe: Mesh; electrode: Mesh; strap: Mesh }, foot: readonly [number, number, number], sun: Vector3, shared: Record<string, IUniform>, phone: boolean) {
  const { probe, electrode, strap } = meshes;
  // it leaves its holder, so the light baked there would be wrong for it: plain sky light instead
  const own = electrode.geometry.getAttribute("lit");
  for (let i = 0; i < own.count; i++) own.setXYZ(i, 0.47, 0.465, 0.46);
  const lead = new Lead(probe.material as ShaderMaterial);
  const cast = [probe, electrode, strap, lead.mesh];
  for (const m of cast) { m.layers.enable(LAYER); m.frustumCulled = false; m.matrixAutoUpdate = false; }

  /* its own small shadow map, sharp enough for ribs and screws */
  const px = phone ? 768 : 1536;
  const depth = new DepthTexture(px, px, UnsignedIntType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = depth.magFilter = LinearFilter;
  const target = new WebGLRenderTarget(px, px, { depthTexture: depth });
  const flat = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false });
  const lamp = new OrthographicCamera(-0.24, 0.24, 0.24, -0.24, 0.1, 6);
  lamp.layers.set(LAYER);
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  shared.uProbeShadow.value = depth;
  (shared.uProbeShadowPx.value as Vector2).set(1 / px, 1 / px);

  const swing = { z: 0.1, x: -0.05, y: 0, vz: 0, vx: 0, vy: 0 };
  const eu = new Euler(), qt = new Quaternion(), hangQ = new Quaternion(), spinQ = new Quaternion(), one = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0);
  const at = new Vector3(), pin = new Vector3(), v = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), rest = new Vector3();
  const local = new Matrix4();

  return {
    lead: lead.mesh,
    step(dt: number, time: number, wind: number, turn: number, s: Deed, hang: number) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      const breeze = 0.03 * Math.sin(time * 0.83) + 0.016 * Math.sin(time * 1.9 + 1);
      for (let i = 0; i < n; i++) {
        swing.vz += (-22 * (swing.z - breeze) - 1.1 * swing.vz + wind * 1.4) * h;
        swing.vx += (-20 * (swing.x - breeze * 0.6) - 1.3 * swing.vx) * h;
        swing.vy += (-5 * (swing.y - turn) - 2.2 * swing.vy + wind * 0.8) * h;
        swing.z += swing.vz * h; swing.x += swing.vx * h; swing.y += swing.vy * h;
      }
      pin.set(foot[0], foot[1] + hang + ARM, foot[2]);
      hangQ.setFromEuler(eu.set(swing.x, 0, swing.z)).multiply(spinQ.setFromAxisAngle(up, 0.35 + swing.y));

      // strap: opens, slips off the grip and swings empty
      const slip = Math.sin(clamp(s.free * 1.3) * Math.PI) * 1.05;
      qt.setFromEuler(eu.set(swing.x - slip, 0, swing.z)).multiply(spinQ);
      strap.matrix.compose(at.set(0, -(ARM - 0.319), 0).applyQuaternion(qt).add(pin), qt, one);

      at.set(0, -ARM, 0).applyQuaternion(hangQ).add(pin);
      at.x += (foot[0] - at.x) * s.square; at.z += (foot[2] - at.z) * s.square;
      at.y += s.lift - hang;
      qt.copy(hangQ).slerp(UPRIGHT, s.square);
      probe.matrix.compose(at, qt, one);

      /* electrode: out of its holder, over the top, into the soil beside the box */
      const e = s.electrode, rise = smooth(clamp(e / 0.4)), over = smooth(clamp((e - 0.28) / 0.4)), down = smooth(clamp((e - 0.62) / 0.38));
      rest.set(0, 0.003, -0.037).applyMatrix4(probe.matrix);
      const top = rest.y + rise * 0.13;
      v.set(rest.x + (foot[0] + SENSORS.ph.x * 0.1 - rest.x) * over, top + (foot[1] + SENSORS.ph.y * 0.1 - 0.0066 - top) * down, rest.z + (foot[2] + 0.0014 - rest.z) * over);
      if (over > 0) qt.multiply(spinQ.setFromAxisAngle(a.set(0, 0, 1), Math.sin(over * Math.PI) * -0.22));
      electrode.matrix.compose(v, qt, one);
      a.set(0.0735, 0.11, 0.0079).applyMatrix4(probe.matrix);
      b.set(0.112, 0.102, 0.012).applyMatrix4(probe.matrix);
      d.set(0, 0.172, 0).applyMatrix4(electrode.matrix);
      c.set(0.01 + 0.055 * (1 - over), 0.23 - 0.015 * (1 - over), 0).applyMatrix4(electrode.matrix);
      lead.set(a, b, c, d, 0.002);
      for (const m of cast) m.matrixWorldNeedsUpdate = true;
    },
    shadow(renderer: WebGLRenderer, scene: Scene) {
      v.setFromMatrixPosition(probe.matrix); v.y += 0.1;
      lamp.position.copy(v).addScaledVector(sun, 3);
      lamp.lookAt(v);
      lamp.updateMatrixWorld();
      scene.overrideMaterial = flat;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, lamp);
      scene.overrideMaterial = null;
      (shared.uProbeShadowMat.value as Matrix4).copy(bias).multiply(local.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse));
    },
    dispose() { target.dispose(); depth.dispose(); flat.dispose(); lead.mesh.geometry.dispose(); },
  };
}
