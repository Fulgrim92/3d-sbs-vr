// Large things of the land cut into pieces with a ball round each: what a picture does not show is not drawn, near pieces come first. World frame.
// The recorder asks before each of its faces (film/FORMAT.md); without it the rule of the other scenes holds.
import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, Sphere } from 'three';
import { inView } from '../ocean/core.js';

const inFace = (c, x, y, z, r) => { const f = 1.04 * (x * c[3] + y * c[4] + z * c[5]) + r * 1.45 + .2; return Math.abs(x * c[6] + y * c[7] + z * c[8]) < f && Math.abs(x * c[9] + y * c[10] + z * c[11]) < f; };
export class Parts {
  constructor(G) { this.G = G; this.list = []; }
  add(o, x, y, z, r) { this.list.push({ o, x, y, z, r, on: true }); }
  show(on, cam) { const s = this.G.value[0]; globalThis.filmParts?.add(this); for (const p of this.list) p.o.visible = p.on = !!on && inView(cam, p.x - s, p.y, p.z, p.r); }
  face(c) { const s = this.G.value[0]; for (const p of this.list) p.o.visible = p.on && (!c || inFace(c, p.x - s - c[0], p.y - c[1], p.z - c[2], p.r)); }
}
const EYE = [320, 330]; // the middle of his way
const ball = (g, P, ids, w) => { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const k of ids) for (let e = 0; e < 3; e++) { const v = P[k * 3 + e]; if (v < a[e]) a[e] = v; if (v > b[e]) b[e] = v; } return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2]; };
// an indexed mesh, by squares of `size` metres. mk() makes an empty mesh, pre-made so that the list of objects is known at once: n of them
export function cut(parts, meshes, geo, size) {
  const P = geo.attributes.position.array, I = geo.index.array, cells = new Map();
  for (let i = 0; i < I.length; i += 3) { const k = I[i] * 3, key = Math.floor(P[k] / size) * 4096 + Math.floor(P[k + 2] / size); let c = cells.get(key); if (!c) cells.set(key, c = []); c.push(I[i], I[i + 1], I[i + 2]); }
  let L = [...cells.values()].map((ids) => ({ ids, b: ball(geo, P, ids) })); L.sort((p, q) => Math.hypot(p.b[0] - EYE[0], p.b[2] - EYE[1]) - Math.hypot(q.b[0] - EYE[0], q.b[2] - EYE[1]));
  while (L.length > meshes.length) { const q = L.pop(), p = L[L.length - 1]; for (const k of q.ids) p.ids.push(k); p.b = ball(geo, P, p.ids); }
  L.forEach(({ ids, b }, i) => { const g = new BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new BufferAttribute(new Uint32Array(ids), 1)); g.boundingSphere = new Sphere(); meshes[i].geometry = g; parts.add(meshes[i], ...b); });
}
// many copies of one thing (rows of 8 numbers, the first three are the place), by stretches along the coast
export function herd(parts, meshes, geo, list, tall) {
  list.sort((a, b) => a[2] - b[2]); const n = meshes.length, m = Math.ceil(list.length / n);
  meshes.forEach((o, i) => { const L = list.slice(i * m, i * m + m); if (!L.length) return; const g = new InstancedBufferGeometry(); g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    const a = new Float32Array(L.length * 4), b = new Float32Array(L.length * 4), P = []; L.forEach((q, i) => { a.set(q.slice(0, 4), i * 4); b.set(q.slice(4, 8), i * 4); P.push(q[0], q[1], q[2]); });
    g.setAttribute('aP', new InstancedBufferAttribute(a, 4)); g.setAttribute('aS', new InstancedBufferAttribute(b, 4)); g.instanceCount = L.length; g.boundingSphere = new Sphere(); o.geometry = g; const s = ball(null, P, L.map((_, i) => i)); parts.add(o, s[0], s[1], s[2], s[3] + tall); });
}
