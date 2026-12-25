// The sea floor under the ride: pale coral sand with ripples, coral heads and patches of reef on it, 5 to 7 m down; a drop-off on the ocean side, and deeper
// water where he comes to rest, where the Coral Garden takes over (land-garden.js). Seen from above through the moving skin of the water (wave.js).
// World frame. Built in stretches along his way; only those near him are drawn. Depths and the look of the heads are estimates after photographs of
// Polynesian outer reefs.
import { ORD, rng } from '../ocean/core.js';
import { ball, merge, place, paint, sheet, branch, revolve } from '../ocean/mesh.js';
import { shore, ride, END, LEN } from './ride.js';
import { Parts } from './land-parts.js';
import { fbm, vn } from './land-isle.js';

const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const XE = shore(LEN) + END[0], ZE = END[2];
export function bed(x, z) {
  let y = -6.0 + .75 * fbm(x / 34, z / 34, 3) + 1.1 * vn(x / 95 + 3, z / 95);
  const ch = Math.abs(vn(x / 60 + 9, z / 38 + 4)); y -= .9 * ss(.16, .02, ch); // winding channels of sand
  y += .85 * ss(.18, .5, vn(x / 23 + 40, z / 23)) ; y = Math.max(-7.4, Math.min(-4.6, y));
  y -= 26 * ss(-25, -190, x); // the outer slope
  const d = Math.hypot(x - XE, z - ZE); y -= 5.4 * ss(95, 30, d) ; return y;
}
const V = /*glsl*/`uniform vec4 G;out vec3 P,N;void main(){P=position-vec3(G.x,0,0);N=normal;gl_Position=proj(P);}`;
const F = /*glsl*/`uniform vec4 G;in vec3 P,N;
void main(){vec3 X=P+vec3(G.x,0,0),n=nrm(N);float D=distance(P,eyeP()),px=pix(D);
  // what is finer than the picture is left out before it is worked out: most of the floor is far away and seen at a slant
  vec4 a=noid(X,.043,D),b=noid(X,.21,D),c=vec4(.5),e=c;float reef=smoothstep(.47,.60,a.r*.6+b.g*.42),f=1.-smoothstep(.05,.3,px*6.);
  if(reef>0.&&px<.09){c=noid(X,.9,D);if(px<.03)e=noid(X,2.7,D);}
  vec3 k=mix(vec3(.60,.55,.43),vec3(.78,.73,.60),a.b*.6+b.b*.4)*.90;
  if(f>0.&&reef<1.){float rp=X.x*5.2+X.z*2.1+(a.b-.5)*22.+(b.r-.5)*5.;f*=1.-reef;k*=1.+.18*sin(rp)*f;n+=vec3(.93,0,.37)*cos(rp)*.16*f;}
  // low growth: heads and crusts of ochre, olive, violet and pale blue
  if(reef>0.){float h=c.r+.4*b.b;vec3 g=mix(vec3(.16,.115,.050),vec3(.24,.21,.075),b.r);g=mix(g,vec3(.18,.095,.15),smoothstep(.58,.66,h-.15*b.g));g=mix(g,vec3(.12,.20,.19),smoothstep(.60,.72,a.g*.5+c.b*.5));g=mix(g,vec3(.42,.38,.24),smoothstep(.62,.70,c.g)*.6);
    g*=.45+.9*c.g*(.6+.6*e.g);n+=((c.rbr-.5)*1.5+(e.rbr-.5)*.8+(b.rbr-.5)*.9)*reef;k=mix(k,g,reef);}
  // matt ground: the light of shade() without its highlights
  n=nrm(n);float ao=mix(1.,.45+.6*c.g,reef),nl=dot(n,wL),u=n.y*.5+.5;vec3 S=sunAt(P)*caustic(P,0.)*(.35+.65*smoothstep(-.1,.6,nl));
  o=vec4(haze(k*mix(wDown,wUp,u*u*(3.-2.*u))*exp(wK*(P.y-gTop+8.)*.8)*ao+S*k*max(nl,0.)*.55*(.4+.6*ao),P),1);}`;
const VI = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position;M=p*iA.w+iD.w*7.;P=toWorld(p);N=qrot(iB,normal);q=vec4(color.rgb,p.y);t=vec4(0,iD.w,0,0);gl_Position=proj(P);}`;
const FI = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 E=nrm(eyeP()-P),n=nrm(N);float D=distance(P,eyeP());vec4 b=noid(M,.7,D),c=noid(M,3.1,D),e=noid(M,9.,D);
  vec3 h=t.y<.28?vec3(.30,.23,.075):t.y<.48?vec3(.30,.16,.06):t.y<.64?vec3(.15,.20,.08):t.y<.78?vec3(.22,.13,.24):t.y<.9?vec3(.16,.25,.30):vec3(.44,.40,.25);
  vec3 k=h*q.r*(.55+.75*b.g)*(.65+.7*c.g);n=nrm(n+(c.rbr-.5)*.9+(e.rbr-.5)*.7);gAO=q.g*(.5+.6*c.g);gRim=.8;o=vec4(shade(k,P,facing(n,E),E,.15,.1,vec3(0)),1);}`;

export function createBed(ctx, G) {
  const objects = [], jobs = [], rnd = rng(5), S = 24, R = 60, pieces = new Parts(G), m = ctx.mat({ vs: V, fs: F, uniforms: { G } }), mi = ctx.mat({ vs: VI, fs: FI, side: 'both', swarm: true }), way = [], q = [0, 0, 0];
  for (let t = 0; t <= LEN; t += .5) { ride(t, q); way.push([shore(t) + q[0], q[2]]); }
  const off = (x, z) => { let m = 1e9; for (const p of way) m = Math.min(m, Math.hypot(p[0] - x, p[1] - z)); return m; };
  const up = (g) => { for (let k = 0; k < g.i.length; k += 3) { const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3, p = g.p; if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) < 0) { const s = g.i[k + 1]; g.i[k + 1] = g.i[k + 2]; g.i[k + 2] = s; } } return g; };
  // six kinds of coral head: massive, lobed, table, thicket, plates, low cushion; colour = shade, sky
  const col = (f) => (x, y, z, s, w, nx, ny) => f(x, y, z, ny), CAP = [90, 70, 60, 70, 60], geos = [[], [], [], [], []], sw = CAP.map((n) => ctx.swarm({ n, radius: 1.3, dist: [11], mat: mi, order: ORD.SOLID + 3 })); for (const s of sw) objects.push(...s.objects);
  for (const f of [1, 0]) jobs.push(() => {
    const g = f ? (a, b) => a : (a, b) => b, rnd = rng(8);
    geos[0].push(merge([paint(ball({ sub: g(4, 2), squash: [1, .78, 1], disp: (x, y, z) => 1 + .10 * vn(x * 3 + 4, z * 3 + y * 2) + .05 * vn(x * 8, z * 8 + y * 7) }), col((x, y, z, ny) => [1, .35 + .65 * ss(-.3, .5, y), 0, 1]))]));
    const lob = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .62 * Math.sqrt(i / 11), h = .55 + .25 * rnd() - .3 * r; lob.push(paint(ball({ sub: g(3, 1), r: .26 + .08 * rnd(), at: [Math.cos(a) * r, h * .5, Math.sin(a) * r], squash: [1, 1.5, 1], disp: (x, y, z) => 1 + .14 * vn(x * 4 + i, z * 4 + y * 3) }), col((x, y) => [.8 + .4 * ss(.2, .8, y), .25 + .75 * ss(0, .7, y), 0, 1]))); } geos[1].push(merge(lob));
    geos[2].push(merge([paint(revolve({ prof: [[.20, -.2], [.12, .25], [.30, .42], [.95, .52], [1, .55], [.92, .575], [.3, .53], [0, .52]], seg: [g(26, 9), g(44, 16)], ridge: (a, t) => 1 + .10 * Math.sin(a * 5 + 1) + .05 * Math.sin(a * 11) }), col((x, y, z, ny) => [ny > 0 ? 1.1 : .5, ny > 0 ? 1 : .3, 0, 1]))]));
    const th = []; for (let i = 0; i < 9; i++) th.push(branch({ rnd, root: [(rnd() - .5) * .9, -.1, (rnd() - .5) * .9], len: .34, r: .05, levels: 3, around: g(5, 3), seg: g(2, 1), spread: .8 })); for (const p of th) paint(p, (x, y, z, s) => [.7 + .7 * s, .3 + .7 * s, 0, 1]); geos[3].push(merge(th));
    const pl = []; for (let i = 0; i < 7; i++) { const a = i * 1.1, h = .12 + .1 * i; pl.push(paint(place(revolve({ prof: [[.05, 0], [.35, .10], [.62, .16], [.60, .18], [.3, .13], [0, .06]], seg: [g(10, 5), g(24, 10)], ridge: (b) => 1 + .25 * Math.sin(b * 2 + i) }), { move: [Math.cos(a) * .33, h, Math.sin(a) * .33], rot: [.2 * Math.sin(a), 0, .2 * Math.cos(a)] }), (x, y, z, s, w, nx, ny) => [ny > 0 ? 1.1 : .5, ny > 0 ? .4 + .1 * i : .25, 0, 1])); } geos[4].push(merge(pl));
    if (!f) sw.forEach((s, i) => s.setGeo(geos[i]));
  });
  // stretches of floor, fine near the way and coarse far from it
  const list = new Map(), key = (i, j) => i + ',' + j; for (const [x, z] of way) for (let i = Math.floor((x - R) / S); i <= Math.floor((x + R) / S); i++) for (let j = Math.floor((z - R) / S); j <= Math.floor((z + R) / S); j++) list.set(key(i, j), [i, j]);
  const heads = [[], [], [], [], []];
  for (const [i, j] of list.values()) { const o = ctx.mesh(ctx.empty(), m, ORD.SOLID + 6); o.visible = false; objects.push(o); jobs.push(() => {
    const cx = (i + .5) * S, cz = (j + .5) * S, d = off(cx, cz), n = d < 20 ? 48 : d < 36 ? 24 : 12, g = merge([up(sheet(n, n, false, (u, v) => { const x = (i + u) * S, z = (j + v) * S, e = Math.max(Math.abs(u - .5), Math.abs(v - .5)) > .4999; const y = bed(x, z) + (n > 24 ? .16 * vn(x * 1.1, z * 1.1) * ss(.0, .1, .5 - Math.max(Math.abs(u - .5), Math.abs(v - .5))) : 0); return [x, y - (e && n < 48 ? .05 : 0), z]; }))]); o.geometry = g; pieces.add(o, cx, bed(cx, cz), cz, S * .71 + 1);
    if (d < 48) for (let k = 0; k < 46; k++) { const x = (i + rnd()) * S, z = (j + rnd()) * S; if (fbm(x / 17 + 60, z / 17, 2) < -.05 + .5 * rnd() - .1) continue; const y = bed(x, z), t = rnd(), kd = t < .3 ? 0 : t < .5 ? 1 : t < .68 ? 2 : t < .88 ? 3 : 4; let s = kd == 3 ? .5 + .9 * rnd() : .3 + 1.1 * rnd() ** 2; s = Math.min(s, (-3.75 - y) / .9); if (s < .2) continue; if (Math.hypot(x - XE, z - ZE) < 34) continue; heads[kd].push([x, y - .06, z, s, rnd() * 6.283, rnd()]); }
  }); }
  // everything farther out, down to the horizon: one coarse sheet. Near him the stretches above cover the ground (all of it within R), and the sheet's big triangles are left out there:
  // the film camera bends every face by its corners, so a triangle wider than 15 degrees lies elsewhere in each face, and where the ground dips it would even come up through the stretches
  const mw = ctx.mat({ vs: V, fs: F.replace('void main(){', 'void main(){if(distance(P.xz,uC.xz)<54.)discard;'), uniforms: { G } });
  const wide = ctx.mesh(ctx.empty(), mw, ORD.SOLID + 6); objects.push(wide); jobs.push(() => { wide.geometry = merge([up(sheet(160, 160, false, (u, v) => { const a = (u * 2 - 1), b = (v * 2 - 1), x = 360 + Math.sign(a) * Math.abs(a) ** 2.2 * 4000, z = 320 + Math.sign(b) * Math.abs(b) ** 2.2 * 6000, d = off(x, z); return [x, Math.min(bed(x, z), -5) - .6 - (d < 60 ? 4 : 0), z]; }))]); });
  return { objects, jobs, update(X, Z, sh, cam, hide) { // X, Z = his place in the world
    pieces.G.value[0] = sh; for (const p of pieces.list) p.near = Math.hypot(p.x - X, p.z - Z) < R + p.r; pieces.show(!hide, cam); for (const p of pieces.list) p.o.visible = p.on = p.on && p.near; wide.visible = !hide;
    for (let k = 0; k < 5; k++) { const s = sw[k]; let n = 0; if (!hide) for (const h of heads[k]) { const d = Math.hypot(h[0] - X, h[2] - Z); if (d > 40 || n >= CAP[k]) continue; const o = n++ * 4; s.A[o] = h[0] - sh; s.A[o + 1] = h[1]; s.A[o + 2] = h[2]; s.A[o + 3] = h[3] * ss(40, 34, d); s.Q[o] = s.Q[o + 2] = 0; s.Q[o + 1] = Math.sin(h[4] / 2); s.Q[o + 3] = Math.cos(h[4] / 2); s.D[o + 3] = h[5]; } for (; n < CAP[k]; n++) s.A[n * 4 + 3] = 0; s.commit(cam); }
  } };
}
