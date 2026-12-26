// The Salmon Run: the rainforest. Red cedars, Sitka spruce, hemlocks, alders and vine maples built branch by branch and hung with sprays (foliage.js); beyond a hundred metres the same trees
// as pictures taken of them from four sides, by the ten thousand up the walls of the fjord. Below them ferns, fallen trunks, roots, moss and hanging lichen.
import { InstancedBufferGeometry, InstancedBufferAttribute, WebGLRenderTarget, UnsignedByteType, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, Scene, Camera, Mesh, Color } from 'three';
import { ORD, rng, fix } from '../ocean/core.js';
import { ground, water, mid, wide, ease, ride, TREES, BARS } from './ride.js';
import { LIMBS } from './plan.js';
import { geo, cull, cl, vn } from './kit.js';
import { foliage, GLSL_LEAF, TILE } from './foliage.js';
import { patterns } from './place-land.js';
import { GLSL_ROCK } from './place-falls.js';

const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (a) => { const l = 1 / (Math.hypot(...a) || 1); return a.map((v) => v * l); }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
class Leaves { // sprays: bent sheets of six corners
  constructor() { this.p = []; this.n = []; this.k = []; this.h = []; this.i = []; }
  // b = foot, d = direction, s = sideways, L long, w wide, sag = metres its tip hangs, tile, ao, tone
  spray(b, d, s, L, w, sag, tile, ao, tone, flex = .5) {
    const v = this.p.length / 3, up = nz(X(d, s)); if (up[1] < 0) for (let i = 0; i < 3; i++) up[i] = -up[i];
    for (let r = 0; r < 3; r++) {
      const u = r / 2, c = add(add(b, d, L * u), [0, -1, 0], sag * u * u), nn = nz(add(up, d, 2 * sag / L * u));
      for (let e = -1; e < 2; e += 2) { const q = add(add(c, s, e * w / 2), up, -w * .10); this.p.push(...q); this.n.push(...nn); this.k.push(e * .5 + .5, u, tile, ao); this.h.push(tone, flex * (.4 + .6 * u), Math.min(L, w * 1.3)); }
    }
    for (let r = 0; r < 2; r++) { const o = v + r * 2; this.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  geo() { return geo({ position: [this.p, 3], normal: [this.n, 3], k: [this.k, 4], h: [this.h, 3] }, this.i); }
}
class Wood { // trunks and branches: round tubes. k = around 0..1, metres along, radius, kind (0 cedar bark, 1 scaly, 2 thin and mossy, 3 bleached dead wood)
  constructor() { this.p = []; this.n = []; this.k = []; this.i = []; }
  tube(P, sides, kind, shape) {
    const v0 = this.p.length / 3, n = P.length; let s = null, len = 0;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], t = nz([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (i) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      if (!s) s = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; s = nz(add(s, t, -d)); const q = X(t, s);
      for (let j = 0; j <= sides; j++) {
        const an = j / sides * 6.28318, c = Math.cos(an), e = Math.sin(an), r = P[i][3] * (shape ? shape(i, j == sides ? 0 : an, P[i]) : 1);
        this.p.push(P[i][0] + (s[0] * c + q[0] * e) * r, P[i][1] + (s[1] * c + q[1] * e) * r, P[i][2] + (s[2] * c + q[2] * e) * r); this.n.push(s[0] * c + q[0] * e, s[1] * c + q[1] * e, s[2] * c + q[2] * e); this.k.push(j / sides, len, P[i][3], kind);
        if (i < n - 1 && j < sides) { const o = v0 + i * (sides + 1) + j; this.i.push(o, o + 1, o + sides + 1, o + sides + 1, o + 1, o + sides + 2); }
      }
    }
    if (shape) { const w = sides + 1, Q = this.p; for (let i = 1; i < n - 1; i++) for (let j = 0; j < w; j++) {
      const o = (v0 + i * w + j) * 3, l = (v0 + i * w + (j + sides - 1) % sides) * 3, r = (v0 + i * w + (j + 1) % sides) * 3, u = (v0 + (i + 1) * w + j) * 3, d = (v0 + (i - 1) * w + j) * 3;
      const N = nz(X([Q[r] - Q[l], Q[r + 1] - Q[l + 1], Q[r + 2] - Q[l + 2]], [Q[u] - Q[d], Q[u + 1] - Q[d + 1], Q[u + 2] - Q[d + 2]])), sg = N[0] * this.n[o] + N[1] * this.n[o + 1] + N[2] * this.n[o + 2] < 0 ? -1 : 1; for (let c = 0; c < 3; c++) this.n[o + c] = N[c] * sg;
    } }
  }
  geo() { return geo({ position: [this.p, 3], normal: [this.n, 3], k: [this.k, 4] }, this.i); }
}
// ---- one tree. sp: 0 cedar 1 spruce 2 hemlock 3 alder 4 vine maple 5 snag; fine 0..1 how closely it is worked. Heights in metres at size 1
export const HEIGHT = [46, 48, 35, 15, 6, 20], RAD = [1.25, .95, .5, .2, .09, .42];
const SORT = [{ n: 118, u0: .15, len: 5.6, pw: .72, rise: .16, droop: .62, tip: .34, tile: (near) => near ? 0 : 8, sag: .5, w: .62 }, { n: 124, u0: .17, len: 4.9, pw: .86, rise: .20, droop: .40, tip: .10, tile: (near) => near ? 1 : 9, sag: .30, w: .60 }, { n: 104, u0: .13, len: 4.3, pw: .80, rise: .16, droop: .46, tip: 0, tile: (near) => near ? 2 : 10, sag: .34, w: .66 }];
function tree(sp, seed, fine) {
  const R = rng(seed * 131 + sp * 17 + 5), rr = (a, b) => a + (b - a) * R(), H = HEIGHT[sp], r0 = RAD[sp], L = new Leaves(), W = new Wood(), lean = [rr(-.012, .012), rr(-.012, .012)], ph = R() * 6, near = fine > .5;
  const axis = (y) => { const k = .22 * Math.min(1, y / 12) * (sp < 3 ? 1 : 1.6); return [lean[0] * y + k * Math.sin(y * .21 + ph), y, lean[1] * y + k * Math.sin(y * .17 + ph * 2)]; };
  if (sp == 4) { // several thin stems that lean out and hold their leaves in level layers
    const ns = 4 + (R() * 3 | 0);
    for (let s = 0; s < ns; s++) {
      const a = s / ns * 6.28 + rr(-.4, .4), out = rr(1.4, 3.2), top = rr(3.6, 6), P = [];
      for (let i = 0; i <= 9; i++) { const u = i / 9; P.push([Math.cos(a) * out * u * u + .12 * Math.sin(u * 7 + s), top * (u - .22 * u * u * u) * 1.1 - .3, Math.sin(a) * out * u * u + .12 * Math.sin(u * 6 + s * 2), .055 * (1 - .75 * u) + .008]); } W.tube(P, near ? 7 : 4, 2);
      const nb = near ? 14 : 8;
      for (let b = 0; b < nb; b++) {
        const u = .25 + .75 * (b + R()) / nb, q = P[Math.min(9, Math.round(u * 9))], an = a + rr(-2.2, 2.2), d = nz([Math.cos(an), rr(-.05, .28), Math.sin(an)]), l = rr(.7, 1.5); W.tube([[q[0], q[1], q[2], .016], [...add(q, d, l * .6), .009], [...add(add(q, d, l), [0, -1, 0], .1), .004]], 4, 2);
        const n = near ? 7 : 3, k = near ? 1 : 1.5; for (let c = 0; c < n; c++) { const t = .25 + .75 * c / n, f = add(q, d, l * t), ang = an + (c % 2 ? 1 : -1) * rr(.4, 1.1), e = nz([Math.cos(ang), rr(-.22, .12), Math.sin(ang)]), sd = nz([-Math.sin(ang), rr(-.3, .3), Math.cos(ang)]); L.spray(f, e, sd, rr(.55, .85) * k, rr(.55, .8) * k, .12, TILE.maple, .55 + .45 * u, R(), 1); }
      }
    }
    return { L, W };
  }
  // trunk: a flared foot with roots, bark in ridges
  const rows = near ? 30 : 12, sides = near ? 28 : 9, T = [], nr = 5 + (R() * 3 | 0), p2 = R() * 6;
  for (let i = 0; i <= rows; i++) { const y = H * Math.pow(i / rows, 1.7) * (sp == 5 ? 1 : .985) - (i ? 0 : .9), u = Math.max(0, y / H), a = axis(Math.max(0, y)); T.push([a[0], y, a[2], r0 * (sp == 5 ? 1 - .55 * u : Math.pow(1 - u, .8) * .96 + .03) + .01]); }
  W.tube(T, sides, sp == 0 ? 0 : sp == 5 ? 3 : sp == 3 ? 2 : 1, (i, an, q) => { const y = Math.max(0, q[1]), fl = Math.exp(-y / (r0 * 1.5)), root = Math.pow(.5 + .5 * Math.cos(an * nr + p2 + .4 * Math.sin(an * 2)), 2.2); return 1 + fl * (.18 + .95 * root) + (sp == 0 ? .10 * Math.sin(an * 7 + 3 * vn(y * .05, seed, 2)) * Math.exp(-y / 14) : 0) + .06 * vn(Math.cos(an) * 1.6 + seed, y * .35, Math.sin(an) * 1.6); });
  const at = (y) => { const a = axis(y), u = y / H; return [a[0], y, a[2], r0 * (Math.pow(1 - u, .8) * .96 + .03)]; };
  if (sp == 5) {
    for (let i = 0; i < 16; i++) { const y = H * rr(.35, .97), q = at(y), a = R() * 6.28, l = rr(.4, 2.2), c = Math.cos(a), s = Math.sin(a); W.tube([[q[0], y, q[2], .06], [q[0] + c * l * .6, y + rr(-.1, .2), q[2] + s * l * .6, .035], [q[0] + c * l, y + rr(-.3, .4), q[2] + s * l, .012]], 5, 3); if (i % 2) L.spray([q[0] + c * l * .5, y, q[2] + s * l * .5], [0, -1, 0], [-s, 0, c], rr(.4, .9), .4, 0, TILE.moss, .8, R(), .6); }
    return { L, W };
  }
  if (sp == 3) {
    const nb = near ? 40 : 22;
    for (let b = 0; b < nb; b++) {
      const u = .30 + .70 * (b + R()) / nb, y = H * u, q = at(y), an = b * 2.4 + rr(-.4, .4), l = H * .24 * Math.sqrt(1.03 - u) * rr(.7, 1.2), d = nz([Math.cos(an), rr(.35, .8), Math.sin(an)]); W.tube([[q[0], y, q[2], .045], [...add(q, d, l * .5), .025], [...add(add(q, d, l), [0, -1, 0], l * .12), .006]], 5, 2);
      const n = near ? 12 : 4, k = near ? 1 : 1.7; for (let c = 0; c < n; c++) { const t = .3 + .7 * c / n, f = add(q, d, l * t), ang = an + (c % 2 ? 1 : -1) * rr(.3, 1.3), e = nz([Math.cos(ang), rr(-.4, .5), Math.sin(ang)]), sd = nz([-Math.sin(ang), rr(-.6, .6), Math.cos(ang)]); L.spray(f, e, sd, rr(.7, 1.05) * k, rr(.65, .9) * k, .18, TILE.alder, .45 + .55 * t, R(), 1); }
    }
    return { L, W };
  }
  // conifers: branches all the way up, longest low down
  const S = SORT[sp], T1 = S.tile(near), nb = Math.round(S.n * (near ? 1 : .62)), gap = R() * 3, k = near ? 1 : 2;
  for (let b = 0; b < nb; b++) {
    const u = S.u0 + (1 - S.u0) * Math.pow((b + R() * .8) / nb, .92), q = at(H * u), y = q[1], an = b * 2.39996 + rr(-.5, .5), thin = .72 + .5 * vn(b * .3 + gap, seed, 1), l = Math.max(.35, S.len * Math.pow(1 - u, S.pw) * (.55 + .45 * Math.min(1, (u - S.u0) * 6)) * rr(.62, 1.22) * thin * 1.12), c = Math.cos(an), s = Math.sin(an), hi = u > .72 ? (u - .72) * 2.2 : 0;
    const P = (t) => { const o = q[3] * .6 + l * t, h = l * ((S.rise + hi) * t - S.droop * t * t + S.tip * t * t * t); return [q[0] + c * o, y + h, q[2] + s * o]; }, rb = .012 + .011 * l * (1 - .4 * u), way = (t, e) => { const f = P(t), g = P(t + e); return nz([g[0] - f[0], g[1] - f[1], g[2] - f[2]]); };
    { const pts = [], n = near ? 4 : 2; for (let i = 0; i <= n; i++) pts.push([...P(i / n * .92), rb * (1 - .85 * i / n)]); if (near || l > 1.6) W.tube(pts, near ? 4 : 3, sp == 0 ? 0 : 1); }
    const np = Math.max(2, Math.round(l * (near ? 3.8 : 1.35)));
    for (let i = 0; i < np; i++) {
      const t = .16 + .80 * (i + .35 * R()) / np, f = P(t), d = way(t, .06);
      for (const e of [-1, 1]) {
        const a2 = e * rr(.75, 1.15), ca = Math.cos(a2), sa = Math.sin(a2), dir = nz([d[0] * ca - s * sa, d[1] * ca - rr(-.02, .34), d[2] * ca + c * sa]), roll = rr(-.6, .6), sd0 = nz(X(dir, [0, 1, 0])), up = X(sd0, dir), sd = nz(add(sd0.map((v) => v * Math.cos(roll)), up, Math.sin(roll)));
        const Ls = Math.min(1.0, .40 + .20 * l * (1 - .62 * t)) * rr(.6, 1.3) * k * (sp == 0 ? 1.12 : 1); L.spray(f, dir, sd, Ls, Ls * S.w * rr(.85, 1.15), Ls * S.sag * rr(.5, 1.5), T1, .30 + .70 * Math.min(1, t * 1.15) * (.65 + .35 * u), R(), .35);
      }
    }
    { const Ls = Math.min(1.1, .45 + .16 * l) * k; L.spray(P(.80), way(.80, .2), [-s, 0, c], Ls, Ls * S.w, Ls * S.sag * .8, T1, 1, R(), .4); }
    if (u < .5 && near && R() < .8) for (let m = 0; m < 2; m++) { const a3 = an + rr(-1, 1); L.spray(P(rr(.2, .6)), [0, -1, 0], [Math.cos(a3), 0, Math.sin(a3)], rr(.5, 1.5), rr(.35, .7), 0, TILE.moss, .7, R(), .8); }
  }
  { const q = axis(H * .97); for (let i = 0; i < 5; i++) { const a = i * 1.26, c = Math.cos(a), s = Math.sin(a); L.spray([q[0], H * .955, q[2]], nz([c * .35, 1, s * .35]), [-s, 0, c], H * .04, H * .022, sp == 2 ? .7 : .1, T1, 1, R(), .5); } }
  return { L, W };
}

// ---- shaders. iA = place and size, iB = yaw as (sin, cos), size of the trunk, tone. Everything goes by distance and pix(), so that neighbouring faces of the film agree
const PUT = /*glsl*/`in vec4 iA,iB;vec3 turn(vec3 p){return vec3(p.x*iB.y+p.z*iB.x,p.y,p.z*iB.y-p.x*iB.x);}
`;
const V_LEAF = PUT + /*glsl*/`in vec4 k;in vec3 h;out vec3 P,N;out vec4 q;out vec3 c;
void main(){vec3 p=turn(position)*iA.w,w=vec3(sin(uTime*.9+iA.x+position.y*.6+position.x*1.3),sin(uTime*1.3+iA.z+position.z*1.7)*.6,cos(uTime*.7+iA.z+position.y*.5));P=iA.xyz+p+w*h.y*.028;N=turn(normal);q=vec4(k.xyz,h.z*iA.w);c=vec3(k.w,h.x,iB.w);gl_Position=proj(P);}`;
const F_CUT = GLSL_LEAF + /*glsl*/`in vec3 P,N;in vec4 q;in vec3 c;void main(){vec2 u=leafUV(q.xy,q.z);
#if CAST
  if(textureLod(tLA,u,2.).a<.45)discard;o=vec4(1);
#else
  if(unseen(P))discard;float l=leafLod(distance(P,eyeP()),q.w),a=cover(textureLod(tLA,u,l).a,l);if(a<.04)discard;o=vec4(0,0,0,a);
#endif
}`;
const LEAF_LIT = /*glsl*/`
vec3 leafTone(vec3 a,float t,float tree){return a*mix(vec3(.74,.80,.78),vec3(1.12,1.08,.90),t)*mix(.80,1.12,tree);}
`;
const F_LEAF = GLSL_LEAF + LEAF_LIT + /*glsl*/`in vec3 P,N;in vec4 q;in vec3 c;
void main(){
  vec3 V=eyeP()-P;float D=length(V);V/=D;vec2 u=leafUV(q.xy,q.z);float l=leafLod(D,q.w);vec4 a=textureLod(tLA,u,l),b=textureLod(tLB,u,l);vec3 n=facing(normalize(N),V),s=normalize(cross(n,vec3(.3,1.,.2)));n=normalize(n+(s*(b.x-.5)+cross(s,n)*(b.y-.5))*1.5);
  gAO=c.x*(.45+.65*b.a);gWrap=.30;gRim=.35;gLift=2.;o=vec4(shade(leafTone(a.rgb,c.y,c.z),P,n,V,.22,(q.z>2.5&&q.z<4.5?.85:.42)*b.z,vec3(0)),1);}`;
const V_BARK = PUT + /*glsl*/`in vec4 k;out vec3 P,N,L;out vec4 q;void main(){float r=mix(1.,iB.z,step(.09,k.z));vec3 p=vec3(position.x*r,position.y,position.z*r);L=p;P=iA.xyz+turn(p)*iA.w;N=turn(normal);q=k;gl_Position=proj(P);}`;
const F_BARK = GLSL_ROCK + /*glsl*/`in vec3 P,N,L;in vec4 q; // L = the tree's own metres
void main(){
  if(unseen(P))discard;vec3 V=eyeP()-P,n=normalize(N),t=normalize(cross(vec3(0,1,0),n)+1e-4);float D=length(V);V/=D;vec3 al;float big=smoothstep(.05,.16,q.z);vec2 g=big<.5?q.xy:vec2(q.x*6.2832*max(q.z,.12),L.y);
  if(q.w<.5){vec4 a=noid(vec3(g.x,g.y*.07,.3),1.6,D),b=noid(vec3(g.x,g.y*.13,.7),4.3,D),c=noid(vec3(g.x,g.y*.3,.1),9.,D);float r=.55*a.r+.35*b.r+.2*c.r;al=mix(vec3(.050,.034,.024),vec3(.215,.165,.125),smoothstep(.32,.72,r));al=mix(al,vec3(.25,.115,.060),smoothstep(.55,.75,b.b)*.5);n=normalize(n+t*((a.g-.45)*1.1+(b.g-.45)*.9)+vec3(0,(c.g-.5)*.25,0));}
  else if(q.w<1.5){vec4 a=noid(vec3(g,.3),2.6,D),b=noid(vec3(g*1.2,.6),7.,D);al=mix(vec3(.055,.044,.038),vec3(.23,.195,.17),smoothstep(.25,.75,a.g*.7+b.r*.4));al=mix(al,vec3(.20,.12,.085),smoothstep(.5,.7,b.b)*.4);n=normalize(n+t*(a.b-.5)*1.1+vec3(0,(a.a-.5)*.9+(b.g-.5)*.5,0));}
  else if(q.w<2.5){vec4 a=noid(vec3(g*vec2(1.,.8),.2),1.4,D);al=mix(vec3(.30,.29,.26),vec3(.11,.10,.075),smoothstep(.45,.6,a.r))*(.7+.5*a.b);}
  else{vec4 a=noid(vec3(g.x,g.y*.06,.3),2.1,D),b=noid(vec3(g.x,g.y*.2,.5),6.,D);al=mix(vec3(.10,.09,.08),vec3(.42,.39,.35),smoothstep(.3,.7,a.r*.6+b.r*.4));n=normalize(n+t*(a.g-.45)*1.2);}
  // moss climbs from the foot and lies on every branch; grey lichen above
  vec4 m0=noid(P,.55,D),m1=noid(P,3.3,D);float up=n.y,m=big*smoothstep(.50,.72,m0.r*.62+.30*m1.r+.34*exp(-max(L.y,0.)*.22)-.06*n.x)+(1.-big)*smoothstep(-.35,.45,up+.6*(m1.r-.5))*(q.w>2.5?.35:.85);m=sat(m);
  vec3 mc=mix(vec3(.040,.070,.012),vec3(.15,.185,.035),m1.r)*(.55+.8*m1.g);al=mix(al,mc,m);n=normalize(mix(n,normalize(n+(vec3(m1.b,m1.r,m1.a)-.5)*1.1),m));al=mix(al,vec3(.30,.32,.26),(1.-m)*smoothstep(.62,.72,m1.a*.6+m0.b*.4)*.55);
  gWrap=.22*m;gAO=mix(.55,1.,smoothstep(-.3,1.6,L.y))*(big>.5?1.:.75);gRim=.5;o=vec4(shade(al,P,n,V,.10,0.,vec3(0)),1);}`;

// ---- far trees: pictures of the near ones, 8 kinds across, 4 sides up, 288 x 448 each. Drawn through the shadow camera of the material, hence CAST
const IW = 2304, IH = 1792;
const F_SHOT = GLSL_LEAF + LEAF_LIT + /*glsl*/`uniform float what;in vec3 P,N;in vec4 q;in vec3 c;void main(){
#if CAST
  vec2 u=leafUV(q.xy,q.z);vec4 a=textureLod(tLA,u,4.),b=textureLod(tLB,u,4.);if(cover(a.a,4.)<.5)discard;vec3 n=normalize(N);if(n.z>0.)n=-n;o=what<.5?vec4(leafTone(a.rgb,c.y,.5),1):vec4(n*.5+.5,c.x);
#else
  o=vec4(0);
#endif
}`;
const F_SHOTB = /*glsl*/`uniform float what;in vec3 P,N,L;in vec4 q;void main(){
#if CAST
  o=what<.5?vec4(.085,.062,.045,1):vec4(normalize(N)*.5+.5,.6);
#else
  o=vec4(0);
#endif
}`;
// iA = foot and height, iB = kind, turn (0..1), tone, light under the crowns
const V_FAR = /*glsl*/`in vec4 iA,iB;out vec3 P;out vec2 u;out vec4 a;flat out vec4 c;flat out vec4 X;flat out vec3 Z;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 e=eyeP(),d=iA.xyz-e;d.y=0.;d=normalize(d);X=vec4(d.z,0.,-d.x,iA.w);Z=-d;
  P=iA.xyz+X.xyz*((q.x-.5)*iA.w*.36)+vec3(0,(q.y*1.04-.02)*iA.w,0);float ang=fract(iB.y+atan(d.x,d.z)/6.2831853)*4.;c=vec4(iB.x,mod(floor(ang+.5),4.),iB.zw);u=q;
  vec3 v=P-e;float R=length(v);a=airLight(e,v/R,R,12);gl_Position=proj(P);if(MIRROR>.5&&iA.y+iA.w<0.)gl_Position=vec4(2,2,2,1);}`;
const F_FAR = /*glsl*/`uniform sampler2D tIA,tIB;in vec3 P;in vec2 u;in vec4 a;flat in vec4 c;flat in vec4 X;flat in vec3 Z;
void main(){
  if(unseen(P)||MIRROR<.5&&wetOf(P)>.5)discard;vec2 w=(vec2(c.x,c.y)+clamp(u,.01,.99))/vec2(8.,4.);float l=max(log2(pix(distance(P,eyeP()))*448./X.w)-.1,0.);
  vec4 t=textureLod(tIA,w,l);float al=sat((t.a*(1.+.12*l)-.40)*2.+.5);if(al<.05)discard;vec4 b=textureLod(tIB,w,l);vec3 n=normalize(b.xyz*2.-1.);n=normalize(X.xyz*n.x+vec3(0,1,0)*(n.y+.15)+Z*abs(n.z));
  float nl=dot(n,L_SUN),h=u.y,ao=(.30+.70*b.a)*mix(.38,1.,smoothstep(-.05,.65,h)),sh=mix(c.w*smoothstep(.15,.75,h),1.,c.w*c.w);
  vec3 al0=t.rgb*mix(vec3(.72,.84,.86),vec3(1.06,1.02,.86),c.z),q=al0*(W[14].rgb*sh*(max((nl+.35)/1.35,0.)*.85+.5*max(dot(-Z,L_SUN),0.)*smoothstep(.2,.9,b.a))+ambient(n)*ao)*.3183;o=vec4(q*a.a+a.rgb,al);}`;

// ---- ferns and sedge: tufts of bent fronds
function tuft(R, n, len, tile, out, wid) { const L = new Leaves(); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + (R() - .5) * .6, l = len * (.7 + .5 * R()), up = out * (.7 + .6 * R()), c = Math.cos(a), s = Math.sin(a); L.spray([c * .05, 0, s * .05], nz([c, up, s]), [-s, 0, c], l, l * wid, l * (.45 + .25 * R()), tile, .55 + .45 * R(), R(), .8); } return L; }

export function create(ctx) {
  const fo = foliage(ctx), pt = patterns(ctx), objects = [], jobs = [...fo.jobs], uL = fo.uniforms, rnd = ctx.rnd;
  const cut = ctx.mat({ vs: V_LEAF, fs: F_CUT, blend: 'cut', uniforms: uL, cast: 'cut' }), leaf = ctx.mat({ vs: V_LEAF, fs: F_LEAF, uniforms: uL, side: 'both' }), bark = ctx.mat({ vs: V_BARK, fs: F_BARK, uniforms: pt.uniforms, cast: true });
  cut.userData.still = bark.userData.still = true; cut.colorWrite = false; leaf.depthFunc = 4; leaf.depthWrite = false; // 4 = equal: the leaves colour exactly what the cut has left standing
  // how close he ever comes to a tree decides how it is made, for good: nothing changes while one looks
  const WAY = [], V = [0, 0, 0]; for (let t = 34; t <= 140; t += 1) { ride(t, V); WAY.push([V[0], V[2]]); } const dist = (x, z) => { let m = 1e9; for (const p of WAY) m = Math.min(m, (p[0] - x) ** 2 + (p[1] - z) ** 2); return Math.sqrt(m); };
  const MODEL = {}, model = (sp, v, fine) => { const k = sp + '.' + v + '.' + fine; if (!MODEL[k]) { const o = MODEL[k] = {}; jobs.push(() => { const t = tree(sp, v + 1, fine); o.leaf = t.L.p.length ? t.L.geo() : null; o.wood = t.W.geo(); }); } return MODEL[k]; };
  const inst = (g, list, like) => { const o = new InstancedBufferGeometry(); o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.a)), 4)); o.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.b)), 4)); o.instanceCount = list.length; o.boundingSphere = like.boundingSphere; return o; };
  const trio = (n = 3, ord = 0) => { const m = [ctx.mesh(ctx.empty(), cut, ORD.SOLID - 6 + ord), ctx.mesh(ctx.empty(), leaf, ORD.CUT)]; if (n > 2) m.push(ctx.mesh(ctx.empty(), bark, ORD.SOLID)); for (const q of m) q.userData.mirror = true; objects.push(...m); return m; };
  const ballAround = (list, h, r) => { let x = 0, y = 0, z = 0, R = 0; const n = list.length; for (const l of list) { x += l.a[0] / n; y += (l.a[1] + h * l.a[3] / 2) / n; z += l.a[2] / n; } for (const l of list) R = Math.max(R, Math.hypot(l.a[0] - x, l.a[1] + h * l.a[3] / 2 - y, l.a[2] - z) + h * l.a[3] * .55 + r); return [x, y, z, R]; };
  const groups = new Map(), far = [];
  for (const t of TREES) {
    const d = dist(t.x, t.z), s = t.h / HEIGHT[t.kind], v = t.kind < 3 ? (t.seed * 3 | 0) : t.kind < 5 ? (t.seed * 2 | 0) : 0;
    if (d > 74 && t.kind != 5 || d > 46 && t.z < 128) { far.push([t.x, t.y, t.z, t.h, t.kind > 2 ? 6 : t.kind * 2 + v % 2, t.yaw / 6.283, t.seed, .35]); continue; }
    const fine = d < 21 ? 1 : .4, key = [t.kind, v, fine, t.x < mid(t.z) ? 0 : 1, Math.floor(t.z / (fine == 1 ? 22 : 40))].join(); if (!groups.has(key)) groups.set(key, { m: model(t.kind, v, fine), list: [], h: HEIGHT[t.kind] }); groups.get(key).list.push({ a: [t.x, t.y, t.z, s], b: [Math.sin(t.yaw), Math.cos(t.yaw), t.r / (RAD[t.kind] * s), t.seed] });
  }
  for (const g of groups.values()) { const [a, b, c] = trio(); jobs.push(() => { const B = ballAround(g.list, g.h, 3); c.geometry = inst(g.m.wood, g.list, c.geometry); cull(ctx, c, ...B); if (g.m.leaf) { a.geometry = b.geometry = inst(g.m.leaf, g.list, a.geometry); cull(ctx, a, ...B); cull(ctx, b, ...B); } }); }
  // single branches for the eagles, fallen trunks and roots: one skin of wood
  {
    const one = { a: [0, 0, 0, 1], b: [0, 1, 1, .5] }, W = new Wood(), L = new Leaves(), R = rng(515), rr = (a, b) => a + (b - a) * R();
    for (const l of LIMBS) {
      const t = l.tree, dx = l.x - t.x, dz = l.z - t.z, d = nz([dx, 0, dz]); W.tube([[t.x + .1 * dx, l.y - .5, t.z + .1 * dz, .11], [t.x + dx * .55, l.y - .12, t.z + dz * .55, .075], [l.x, l.y - .035, l.z, .045], [l.x + d[0] * .5, l.y + .10, l.z + d[2] * .5, .022], [l.x + d[0] * .8, l.y + .24, l.z + d[2] * .8, .008]], 7, t.kind == 5 ? 3 : 1);
      if (t.kind != 5) for (let i = 0; i < 3; i++) { const f = rr(.3, .8); L.spray([t.x + dx * f, l.y - .12, t.z + dz * f], [0, -1, 0], [d[0], 0, d[2]], rr(.4, 1), rr(.3, .5), 0, TILE.moss, .8, R(), .8); }
    }
    // trunks that fell long ago: on the forest floor, down the banks, some with their heads in the water
    const log = (x, z, a, len, r, kind, tip) => {
      const P = [], n = 14, c = Math.cos(a), s = Math.sin(a), y0 = ground(x, z) + r * .7, y1 = tip != null ? tip : ground(x + s * len, z + c * len) + r * .5;
      if (tip == null && Math.abs(y1 - y0) > .28 * len) return;
      for (let i = 0; i <= n; i++) { const u = i / n; P.push([x + s * len * u + .15 * Math.sin(u * 5), Math.max(y0 + (y1 - y0) * u, ground(x + s * len * u, z + c * len * u) + (tip != null ? -.1 : r * .35)), z + c * len * u, r * (1 - .5 * u) * (i == n ? .5 : 1)]); }
      W.tube(P, 16, kind, (i, an) => 1 + .10 * vn(Math.cos(an) * 2 + x, i * .8, Math.sin(an) * 2));
      if (kind != 3) for (let i = 0; i < len * 1.4; i++) { const p = P[1 + (R() * (n - 2) | 0)], a2 = R() * 6.28; L.spray([p[0] + rr(-.2, .2), p[1] + r * .8, p[2] + rr(-.2, .2)], nz([Math.cos(a2), rr(.5, 1.2), Math.sin(a2)]), [-Math.sin(a2), 0, Math.cos(a2)], rr(.35, .7), rr(.12, .2), .25, TILE.fern, .8, R(), .6); }
    };
    for (const l of [[15.5, 168, -2.0, 11.5, .42, 3, water(0, 164) + .05], [-15, 194, 2.35, 9.5, .38, 0, water(0, 190) - .15], [17, 215, -2.2, 8.6, .5, 0, water(0, 210) + .15], [-15.5, 256, 2.5, 8, .46, 0, water(0, 250) - .1], [15.5, 239, -1.2, 6.5, .33, 3, water(0, 240) + .1], [-27, 148, 1.2, 12, .45, 3], [20, 151, -.8, 9, .35, 3], [-13, 164, .15, 10, .30, 3]]) log(mid(l[1]) + l[0], ...l.slice(1));
    for (let i = 0; i < 46; i++) { const z = 150 + 130 * R(), sd = R() < .5 ? -1 : 1, x = mid(z) + sd * (wide(z, sd) + rr(6, 30)); if (Math.abs(z - 230) < 5) continue; log(x, z, R() * 6.28, rr(7, 17), rr(.22, .62), R() < .7 ? 0 : 1); }
    const [a, b, c] = trio(); jobs.push(() => { c.geometry = inst(W.geo(), [one], c.geometry); a.geometry = b.geometry = inst(L.geo(), [one], a.geometry); });
  }
  // ferns under the trees, sedge at the mouth of the river and between the stones
  {
    const F = [], kinds = [[13, 1.25, TILE.fern, .95, .27], [10, .95, TILE.fern, 1.2, .27], [7, .85, TILE.sedge, 2.6, .8], [16, .95, TILE.alder, 1.1, .85], [15, .85, TILE.hemlock, 1.3, .62], [14, 1.0, TILE.maple, 1.0, .85]], cells = new Map(); kinds.forEach((k, i) => jobs.push(() => { F[i] = tuft(rng(77 + i), ...k).geo(); }));
    const putT = (k, x, z, s) => { const key = k + '.' + Math.floor(z / 16) + (x < mid(z) ? 'l' : 'r'), y = rnd() * 6.283; if (!cells.has(key)) cells.set(key, { k, list: [] }); cells.get(key).list.push({ a: [x, ground(x, z) - .04, z, s], b: [Math.sin(y), Math.cos(y), 1, rnd()] }); };
    for (let i = 0; i < 7200; i++) { const z = 146 + 140 * rnd(), sd = rnd() < .5 ? -1 : 1, s = .5 + 20 * rnd() ** 1.7, x = mid(z) + sd * (wide(z, sd) + s); if (vn(x * .14, 3, z * .14) < -.15 || Math.abs(z - 229) < 3 && s < 3) continue; const q = rnd(); putT(q < .42 ? 0 : q < .66 ? 1 : q < .80 ? 3 : q < .96 ? 4 : 5, x, z, (.6 + .8 * rnd() ** 1.5) * (q > .66 ? .8 + .7 * rnd() : 1)); }
    for (let i = 0; i < 5200; i++) {
      const z = 134 + 130 * rnd() ** 2.2, sd = rnd() < .5 ? -1 : 1, s = -3 + 22 * rnd() ** 1.5, x = mid(z) + sd * (wide(z, sd) + s), up = ground(x, z) - water(x, z), off = Math.abs(x - mid(z)); if (up < .22 || up > 2.2 || z > 162 && s > 2.4 || vn(x * .3, 9, z * .3) < -.1) continue;
      if (BARS.some((b) => z > b[0] + 2 && z < b[1] - 2 && b[2] == sd && off < b[4] - 1.2 && off > b[3] - 2)) continue; putT(2, x, z, .7 + .6 * rnd());
    }
    for (const g of cells.values()) { const [a, b] = trio(2, 1); a.userData.mirror = b.userData.mirror = false; jobs.push(() => { const B = ballAround(g.list, 0, 1.6); a.geometry = b.geometry = inst(F[g.k], g.list, a.geometry); cull(ctx, a, ...B); cull(ctx, b, ...B); }); }
  }

  // ---- far trees
  const T = () => new WebGLRenderTarget(IW, IH, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: true }), IA = T(), IB = T(), what = { value: 0 };
  const sL = ctx.mat({ vs: V_LEAF, fs: F_SHOT, uniforms: { ...uL, what }, cast: 'cut' }).userData.cast, sB = ctx.mat({ vs: V_BARK, fs: F_SHOTB, uniforms: { what }, cast: 'cut' }).userData.cast; for (const m of [sL, sB]) m.polygonOffset = false; IA.texture.mipmapsAutoUpdate = IB.texture.mipmapsAutoUpdate = false;
  const SHOT = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [2, 2]], src = SHOT.map(([sp, v]) => model(sp, v, .4)), sc = new Scene(), cam = new Camera(); sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  SHOT.forEach(([sp], i) => {
    const f = () => {
      const rr = ctx.rr, W = ctx.water.W, keep = W.slice(44, 56), H = HEIGHT[sp], w = H * .18, col = new Color();
      for (let v = 0; v < 4; v++) {
        const a = -v / 4 * 6.2831853, it = [{ a: [0, 0, 0, 1], b: [Math.sin(a), Math.cos(a), 1, .5] }], m = [src[i].leaf, src[i].wood].map((g, j) => fix(new Mesh(inst(g, it, ctx.empty()), j ? sB : sL), j ? 0 : 1)); sc.children = m;
        W.set([1 / w, 0, 0, 0, 0, 2 / (H * 1.04), 0, -1 + .04 / 1.04, 0, 0, 1 / 30, 0], 44); // seen from -z: right = +x, near = -z
        for (const t of [IA, IB]) { what.value = t == IA ? 0 : 1; t.viewport.set(i * IW / 8, v * IH / 4, IW / 8, IH / 4); t.scissor.copy(t.viewport); t.scissorTest = true; t.texture.mipmapsAutoUpdate = i == 7 && v == 3; rr.setRenderTarget(t); if (t == IA) rr.setClearColor(col.setRGB(...(sp == 0 ? [.12, .16, .035] : sp == 3 ? [.24, .25, .05] : [.085, .13, .06])), 0); else rr.setClearColor(col.setRGB(.5, .6, .3), .5); rr.clear(true, true, false); rr.render(sc, cam); }
        for (const q of m) q.geometry.dispose();
      }
      rr.setRenderTarget(null); rr.setClearColor(0, 0); W.set(keep, 44);
    };
    f.heavy = 1; jobs.push(f);
  });
  // the walls: rows of trees as thick as they grow, thinner towards the rock and the snow
  const cells = new Map(), putF = (l) => { const key = Math.floor(l[0] / 160) + '.' + Math.floor(l[2] / 160); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(l); }; for (const l of far) putF(l);
  const FR = rng(9091); jobs.push(...[-2, -1, 0, 1, 2, 3].map((q) => () => {
    const z0 = q * 400 - 100; // a slice of the valley
    for (const sd of [-1, 1]) for (let s = 6, ds = 6; s < 1500; s += ds) {
      const D = Math.max(s, z0 < -200 ? -z0 - 200 : z0 > 300 ? z0 - 300 : 0); ds = D < 260 ? 5.6 : D < 600 ? 9 : 14;
      for (let z = z0; z < z0 + 400; z += ds) {
        const zz = z + ds * FR(), s1 = s + ds * FR(), x = mid(zz) + sd * (wide(zz, sd) + s1), k = FR(), k2 = FR(), k3 = FR(), turn = FR(), tone = FR(); if (zz > 84 && zz < 420 && s1 < 84 && !(zz < 142 && s1 > 42) && (s1 < 26 || TREES.some((t) => Math.abs(t.x - x) < 6.5 && Math.abs(t.z - zz) < 6.5) || dist(x, zz) < 46)) continue; if (zz > -62 && zz < 102 && s1 < 46) continue;
        const y = ground(x, zz), e = 5, sl = Math.hypot(ground(x + e, zz) - y, ground(x, zz + e) - y) / e; if (y > 640 + 160 * k3 || sl > 2.3 + 1.4 * k2 || vn(x * .012, 1, zz * .012) + .35 * k3 > (y < 300 ? .92 : .62)) continue;
        if (D < 900 && ctx.riverFar.some((f) => Math.abs(f[1] - zz) < f[2] + 4 && Math.abs(f[0] - x) < 9)) continue;
        const kind = k < .22 ? 0 : k < .56 ? 1 : k < .93 ? 2 : 3, h = (kind == 3 ? 15 : kind == 2 ? 30 : 38) * (.55 + .55 * k2) * (1 - .55 * ease(260, 760, y)) * (D > 600 ? 1.15 : 1); putF([x, y - 1.2 - sl * 1.5, zz, h, kind == 3 ? 6 : kind * 2 + (k3 < .5 ? 0 : 1), turn, tone, .35 + .5 * vn(x * .01, 4, zz * .01) + .25 * k3]);
      }
    }
  }));
  const fm = ctx.mat({ vs: V_FAR, fs: F_FAR, blend: 'cut', uniforms: { tIA: { value: IA.texture }, tIB: { value: IB.texture } } }), slots = []; for (let i = 0; i < 240; i++) { const m = ctx.mesh(ctx.empty(), fm, ORD.CUT + 1 + i * .001); m.userData.mirror = true; m.visible = false; slots.push(m); objects.push(m); }
  jobs.push(() => {
    const L = [...cells.values()].map((l) => { const c = [0, 0, 0]; for (const t of l) for (let k = 0; k < 3; k++) c[k] += t[k] / l.length; let r = 0; for (const t of l) r = Math.max(r, Math.hypot(t[0] - c[0], t[1] + t[3] / 2 - c[1], t[2] - c[2]) + t[3] * .7); return { l, c, r, d: Math.hypot(c[0], c[2] - 150) }; }).sort((a, b) => a.d - b.d); if (L.length > slots.length) console.log('trees: more cells than slots', L.length); let n = 0;
    L.forEach((q, i) => { const m = slots[i]; if (!m) return; q.l.sort((a, b) => Math.hypot(a[0], a[2] - 150) - Math.hypot(b[0], b[2] - 150)); n += q.l.length; const g = new InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(q.l.flatMap((t) => t.slice(0, 4))), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(q.l.flatMap((t) => [t[4], t[5], t[6], cl(t[7], 0, 1)])), 4)); g.instanceCount = q.l.length; g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; m.visible = true; cull(ctx, m, ...q.c, q.r); }); ctx.farTrees = n;
  });
  return { objects, jobs };
}
