// Dev only: a plain snow ground so that modules can be tried before (or without) terrain.js.
import { BufferGeometry, BufferAttribute } from 'three';
import { ORD } from '../ocean/core.js';
import { ground } from './site.js';
export function create(ctx) {
  ctx.ground = ground; const N = 160, p = new Float32Array((N + 1) ** 2 * 3), I = new Uint32Array(N * N * 6); let k = 0;
  const at = (i) => { const t = i / N * 2 - 1; return t * 12 + t * t * t * 28; };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = at(i), z = at(j); p.set([x, ground(x, z), z], (j * (N + 1) + i) * 3); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = j * (N + 1) + i; I.set([v, v + 1, v + N + 1, v + N + 1, v + 1, v + N + 2], k); k += 6; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(I, 1)); g.computeVertexNormals();
  const m = ctx.mat({ side: 'both', vs: 'out vec3 P,N;void main(){P=position;N=normal;gl_Position=proj(P);}', fs: 'in vec3 P,N;void main(){vec3 V=normalize(eyeP()-P),n=normalize(N);n=n.y<0.?-n:n;gWrap=.25;o=vec4(shade(vec3(.86,.88,.92),P,n,V,.3,0.,vec3(0)),1);}' });
  return { objects: [ctx.mesh(g, m, ORD.SOLID)], jobs: [], update() {}, dive: 4 };
}
