// Placeholder: the bare run, so that others can place things on it. Replaced by the real one.
import { BufferGeometry, BufferAttribute } from 'three';
import { ground, mid, END } from './ride.js';
export function create(ctx) {
  ctx.ground = ground; const m = ctx.mesh(ctx.empty(), ctx.mat({ vs: 'out vec3 P,N;void main(){P=position;N=normal;gl_Position=proj(P);}', fs: 'in vec3 P,N;void main(){gWrap=.2;o=vec4(shade(vec3(.86,.88,.92),P,normalize(N),normalize(eyeP()-P),.1,0.,vec3(0)),1);}', side: 'both' }), 0);
  return { objects: [m], jobs: [() => { const W = 80, L = 480, p = [], n = [], I = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= W; i++) { const z = -60 + (END + 260) * j / L, u = i / W * 2 - 1, x = mid(z) + Math.sign(u) * Math.pow(Math.abs(u), 1.7) * 220, h = ground(x, z), a = ground(x + .5, z) - h, b = ground(x, z + .5) - h, l = Math.hypot(a, .5, b); p.push(x, h, z); n.push(-a / l, .5 / l, -b / l); if (i < W && j < L) { const q = j * (W + 1) + i; I.push(q, q + 1, q + W + 1, q + W + 1, q + 1, q + W + 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(I); g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; }] };
}
