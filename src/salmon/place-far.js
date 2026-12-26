// The Salmon Run: thin waterfalls that hang on the walls of the fjord after the rain of the night. They start at the edge of the snow and find their own way down.
import { ORD } from '../ocean/core.js';
import { ground, mid, wide, ease } from './ride.js';
import { geo, cull, vn } from './kit.js';

const V = /*glsl*/`in vec4 k;out vec3 P;out vec4 q;out vec4 a;void main(){P=position;q=k;vec3 v=P-eyeP();float D=length(v);a=airLight(eyeP(),v/D,D,12);gl_Position=proj(P);}`;
// q = across -1..1, metres down, steepness, how much of it is left at the sides
const F = /*glsl*/`in vec3 P;in vec4 q;in vec4 a;void main(){
  if(unseen(P)||MIRROR<.5&&wetOf(P)>.5)discard;float D=distance(P,eyeP()),px=pix(D),y=q.y-uTime*(7.+9.*q.z);
  vec4 n=textureLod(tN,vec3(P.z*.045,y*.0062,.3),max(log2(px*.045*64.),0.)),m=textureLod(tN,vec3(P.z*.21,y*.021,.6),max(log2(px*.21*64.),0.));
  float e=1.-smoothstep(.15,1.,abs(q.x)+.55*(n.r-.5)+.30*(m.r-.5)),A=e*q.w*(.35+.65*smoothstep(.30,.62,n.g*.6+m.g*.5));if(A<.01)discard;
  vec3 c=(ambient(vec3(-sign(P.x)*.6,.6,-.5))*.9+W[14].rgb*.16)*.3183*vec3(.86,.90,.92)*(.75+.5*m.b);A*=.85;o=vec4((c*a.a+a.rgb)*A,A);}`;
export function create(ctx) {
  const objects = [], jobs = [], mat = ctx.mat({ vs: V, fs: F, blend: 'mix', side: 'both' }), way = ctx.riverFar = [];
  // side, place along the valley, height it starts at, width, how far it falls before the wood takes it
  for (const [sd, z0, top, w, end] of [[-1, 330, 560, 5, 30], [1, -160, 640, 7, 4], [-1, -420, 700, 9, 4], [1, -900, 760, 12, 4], [1, 520, 600, 7, 40], [-1, 95, 520, 4, 60], [-1, -1500, 820, 16, 4], [1, 60, 600, 4, 90], [-1, 900, 640, 10, 40], [1, -2300, 860, 20, 4]]) {
    const m = ctx.mesh(ctx.empty(), mat, ORD.WATER + 1); m.userData.mirror = true; objects.push(m);
    jobs.push(() => {
      let s = 0; while (ground(mid(z0) + sd * (wide(z0, sd) + s), z0) < top && s < 2600) s += 6; let x = mid(z0) + sd * (wide(z0, sd) + s), z = z0, y = ground(x, z), dx = -sd, dz = 0, L = 0; const L0 = [];
      for (let i = 0; i < 400 && y > end; i++) { const e = 7, gx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), gz = (ground(x, z + e) - ground(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1e-3; dx = dx * .6 - gx / g * .4 - sd * .12; dz = dz * .6 - gz / g * .4; const l = Math.hypot(dx, dz), st = 9 / Math.hypot(1, g); L0.push([x, y, z, L, g, gx, gz]); x += dx / l * st; z += dz / l * st; const h = ground(x, z); L += Math.hypot(st, y - h); y = h; }
      const p = [], k = [], I = [], n = L0.length; L0.forEach((q, i) => { const g = Math.min(2.2, q[4]), l = Math.hypot(q[5], 1, q[6]), out = 1.2 + .8 * g, W = w * (.55 + .75 * i / n) * (.75 + .5 * vn(i * .21, z0, 1)) * (g > 1.2 ? .8 : 1.15), a = ease(0, 5, i) * ease(n - 1, n - 6, i) * (.55 + .45 * ease(.4, 1.1, g)); way.push([q[0], q[2], W]);
        for (let e = -1; e <= 1; e++) { const zz = q[2] + e * W, yy = Math.max(q[1], ground(q[0], zz)); p.push(q[0] - q[5] / l * out, yy + 1 / l * out, zz - q[6] / l * out); k.push(e, q[3], g, a); if (i < n - 1 && e < 1) { const v = p.length / 3 - 1; I.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); } } });
      if (n < 3) return; m.geometry = geo({ position: [p, 3], k: [k, 4] }, I, m.geometry); const A = L0[0], B = L0[n - 1]; cull(ctx, m, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / 2 + 60);
    });
  }
  return { objects, jobs };
}
