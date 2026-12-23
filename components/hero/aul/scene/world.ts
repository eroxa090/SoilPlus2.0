import { BufferAttribute, BufferGeometry, InstancedBufferAttribute } from "three";

/** Reads aul.bin, written by scripts/hero-aul/bake.mjs: quantised, delta-coded, gzipped. */

type Plane = { at: number; lo: number[]; size: number[] };
type Entry = { name: string; count: number; scale: number; pos: Plane; nor: number; mask: number; lit: number; day?: number; uv?: Plane; idx: { at: number; bytes: number; count: number } };
type Vec3 = [number, number, number];
type Header = {
  meshes: Entry[];
  grass: { count: number; scale: number; pos: Plane; look: number; lit: number };
  at: { probe: { p: Vec3; hang: number }; hearth: Vec3; chimney: Vec3 };
};
export type World = {
  meshes: { name: string; geometry: BufferGeometry }[];
  grass: { count: number; pos: InstancedBufferAttribute; look: InstancedBufferAttribute; lit: InstancedBufferAttribute };
  at: Header["at"];
};

export async function loadWorld(url: string, signal: AbortSignal): Promise<World> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`aul.bin: ${res.status}`);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const all = new Uint8Array(buf);
  const headLength = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + headLength))) as Header;
  const data = all.subarray(4 + headLength);

  const wide = (p: Plane, count: number) => {
    const comps = p.lo.length;
    const out = new Float32Array(count * comps);
    for (let c = 0; c < comps; c++) {
      const base = p.at + c * count * 2;
      const k = p.size[c] / 65535;
      let q = 0;
      for (let i = 0; i < count; i++) {
        q = (q + (data[base + i] | (data[base + count + i] << 8))) & 65535;
        out[i * comps + c] = p.lo[c] + q * k;
      }
    }
    return out;
  };
  const narrow = (at: number, count: number, comps: number, stride = comps) => {
    const out = new Uint8Array(count * stride);
    for (let c = 0; c < comps; c++) {
      let q = 0;
      for (let i = 0; i < count; i++) {
        q = (q + data[at + c * count + i]) & 255;
        out[i * stride + c] = q;
      }
    }
    return out;
  };

  const meshes = head.meshes.map((e) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(wide(e.pos, e.count), 3));
    // four bytes per vertex: octahedral normal, mask, encoding range
    const look = narrow(e.nor, e.count, 2, 4);
    const mask = narrow(e.mask, e.count, 1);
    for (let i = 0; i < e.count; i++) look[i * 4 + 2] = mask[i];
    g.setAttribute("look", new BufferAttribute(look, 4, true));
    g.setAttribute("lit", new BufferAttribute(narrow(e.lit, e.count, 3, 4), 4, true));
    if (e.day !== undefined) g.setAttribute("day", new BufferAttribute(narrow(e.day, e.count, 3, 4), 4, true));
    if (e.uv) g.setAttribute("uv", new BufferAttribute(wide(e.uv, e.count), 2));
    const index = e.count > 65535 ? new Uint32Array(e.idx.count) : new Uint16Array(e.idx.count);
    let at = e.idx.at;
    let last = 0;
    for (let i = 0; i < e.idx.count; i++) {
      let shift = 0;
      let v = 0;
      let b = 0;
      do {
        b = data[at++];
        v |= (b & 127) << shift;
        shift += 7;
      } while (b > 127);
      last += v & 1 ? -((v + 1) >> 1) : v >> 1;
      index[i] = last;
    }
    g.setIndex(new BufferAttribute(index, 1));
    g.computeBoundingSphere();
    return { name: e.name, geometry: g };
  });
  const n = head.grass.count;
  return {
    meshes,
    grass: {
      count: n,
      pos: new InstancedBufferAttribute(wide(head.grass.pos, n), 3),
      look: new InstancedBufferAttribute(narrow(head.grass.look, n, 4), 4, true),
      lit: new InstancedBufferAttribute(narrow(head.grass.lit, n, 3, 4), 4, true),
    },
    at: head.at,
  };
}
