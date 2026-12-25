// Boulders for animals to stand on: a height field, so that hoof and paw touch exactly what is seen. rock({ x, z, r: [rx, rz], h, seed }) -> { top(x, z), geometry(), x, z }
import { BufferGeometry, BufferAttribute } from 'three';
import { ORD } from '../ocean/core.js';
import { ground, noise } from './ride.js';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function rock({ x, z, r, h, seed }) {
  // crag: a rough back, broken ledges down the sides, the uphill side higher, drifted snow round the foot
  const y0 = ground(x, z), top = (X, Z) => { const u = (X - x) / r[0], v = (Z - z) / r[1], a = Math.atan2(v, u), ca = Math.cos(a), sa = Math.sin(a);
    const q = Math.pow(Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6), 1 / 2.6) * (1 + .26 * (noise(2.2 * ca + seed, 2.2 * sa + 5) - .5) + .16 * (noise(6.1 * ca + 9, 6.1 * sa + seed) - .5)); if (q > 1.4) return -1e4;
    const k = sm(.5, .8, q), n = noise(X * 1.7 + seed, Z * 1.7), m = noise(X * 5.3 + 7, Z * 5.3 + seed), s = q + k * (.16 * (n - .5) + .09 * (m - .5)), c = .10 * (noise(3.4 * ca + 21, 3.4 * sa + seed) - .5), d = .55 + .5 * noise(1.7 * ca + 4, 1.7 * sa + seed + 8);
    const st = .46 * sm(.94 + c, .80 + c, s) + .24 * d * sm(1.06 - c, .97 - c, s) + (.18 + .24 * (1 - d)) * sm(1.19 + c, 1.09 + c, s) + .12 * sm(1.38, 1.1, q), g = ground(X, Z);
    return g + (y0 - g) * .66 * st + h * st + (.42 * (noise(X * .9 + 3, Z * .9 + seed) - .5) + .02 * (m - .5)) * sm(1.05, .7, q) - .35 * sm(1.22, 1.4, q); };
  return { x, z, top, geometry() {
    const N = 96, M = 56, p = [], n = [], I = [], H = (X, Z) => Math.max(top(X, Z), ground(X, Z) - .35); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, q = 1.42 * Math.pow(j / M, .66), c = Math.cos(a), s = Math.sin(a), k = q / Math.pow(Math.pow(Math.abs(c), 2.6) + Math.pow(Math.abs(s), 2.6), 1 / 2.6), X = x + c * k * r[0], Z = z + s * k * r[1], y = H(X, Z), e = .04, gx = (H(X + e, Z) - H(X - e, Z)) / (2 * e), gz = (H(X, Z + e) - H(X, Z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); p.push(X, y, Z); n.push(-gx / l, 1 / l, -gz / l); if (i < N && j < M) { const b = j * (N + 1) + i; I.push(b, b + 1, b + N + 1, b + N + 1, b + 1, b + N + 2); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(I); g.computeBoundingSphere(); return g; } };
}
export function rocks(ctx, list, jobs) {
  const mat = ctx.mat({ side: 'both', cast: true, vs: 'out vec3 P,N;void main(){P=position;N=normal;gl_Position=proj(P);}', fs: /*glsl*/`in vec3 P,N;void main(){
    vec3 n=nrm(N),V=nrm(eyeP()-P);if(dot(n,V)<0.&&!gl_FrontFacing)n=n;float D=distance(P,uC.xyz);vec4 a=noid(P*vec3(1.,1.8,1.),.7,D),b=noid(P*vec3(1.,2.4,1.),3.1,D);
    n=nrm(n+(a.rgb-.5)*.9+(b.rgb-.5)*.7);float s=smoothstep(.55,.78,normalize(N).y+(a.r-.5)*.35+(b.g-.5)*.22);
    float bed=noid(vec3(P.x*.12,P.y*2.6+a.r*1.2,P.z*.12),2.,D).g;vec3 c=mix(vec3(.055,.050,.047),vec3(.130,.112,.095),bed);c*=.55+.8*b.r;c=mix(c,vec3(.20,.15,.075),smoothstep(.66,.80,b.b+a.r*.3)*.35);
    c=mix(c,vec3(.84,.86,.90),s);n=nrm(mix(n,normalize(N)+(a.rgb-.5)*.10,s));gWrap=.2*s;gAO=mix(.55+.45*a.b,1.,s);o=vec4(shade(c,P,n,V,mix(.12,.05,s),0.,vec3(0)),1);}` });
  return list.map((r) => { const m = ctx.mesh(ctx.empty(), mat, ORD.SOLID); jobs.push(() => { m.geometry = r.geometry(); }); return m; });
}
