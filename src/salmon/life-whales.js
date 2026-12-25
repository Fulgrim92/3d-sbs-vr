// The whales of the inlet: resident orcas (ocean/orca.js) and humpbacks, whose body and skin are borrowed from ocean/giants.js and learn to open their mouths.
//
// Orca: shape and skin live in ocean/orca.js
// Humpback: lower jaw and throat are turned and blown up in the vertex shader; an inner skin (palate, tongue side, baleen) is made from the borrowed body.
//   The mouth opens to about 80 degrees in a lunge (Goldbogen et al. 2006, 2007 for fin and humpback whales; angles here by eye).  iD = mouth 0..1.3 rad, height of the water, throat 0..1, seed (.25 adult, 1.25 other)
import { BufferGeometry, BufferAttribute } from 'three';
import { create as giants } from '../ocean/giants.js';
import { rng } from '../ocean/core.js';
import { sheet, curve, mirror, merge } from '../ocean/mesh.js';
import { orca, V_ORCA, F_ORCA, OL } from '../ocean/orca.js';
import { GLSL_LIFE, mirrored, mark } from './life-kit.js';

export { OL }; export const HL = 14;
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const orcaSwarm = (ctx, N, jobs) => { const s = ctx.swarm({ n: N, radius: 4, dist: [30, 90], mat: ctx.mat({ vs: V_ORCA, fs: mirrored(GLSL_LIFE + F_ORCA), swarm: true, cast: true, defs: `#define LO ${OL.toFixed(2)}\n#define AIR 1` }) }); s.A.fill(0); mark(s); const G = []; for (const k of [1, .5, .2]) jobs.push(() => { G.push(orca(k)); }); jobs.push(() => s.setGeo(G)); return s; };

// ---- humpback
const GAPE = /*glsl*/`
// J = opening of the mouth in rad, E = throat filled 0..1. y = q.y of the body: below 0 the lower jaw. Fades out behind the corner of the mouth
void gape(inout vec3 p,inout vec3 n,float s,float y,float J,float E){
  float f=smoothstep(.275,.20,s);vec3 h=vec3(0.,-.036*14.,(.5-.240)*14.);
  float pr=smoothstep(.0,.16,s)*smoothstep(.60,.34,s)*smoothstep(-.02,-.45,y);p.y-=1.15*E*pr;p.x*=1.+.32*E*pr;p.x*=1.+.16*min(J,1.)*f*smoothstep(.0,.10,s)*step(y,-.012);
  if(J>.001&&f>0.){float a=(y<-.012?J*.86:-J*.14)*f;hinge(p,n,h,vec3(1,0,0),a);}
}
`;
const V_MAW = GAPE + /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p;gape(p,n,part.x,id==9?-1.:1.,iD.x,iD.z);if(iD.x<.02)p=vec3(0,0,3);vec4 pt=part;pt.w=0.;swimUp(p,n,pt,14.,iC,CETACEA,1.35,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_MAW = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){gTop=t.y;vec3 V=nrm(eyeP()-P),n=facing(nrm(N),V);int id=partId(q);float D=distance(P,uC.xyz),s=q.x,g=.7;vec4 a=noid(M,1.6,D),b=noid(M,7.,D);vec3 c;
  if(id==11){ // baleen: dark plates side by side, frayed and paler at the hanging edge
    float u=M.z*26.,k=1.-smoothstep(.2,.7,pix(D)*26.),r=.5+.5*sin(u*6.2832);if(q.y>.90+.10*b.r)discard;c=mix(vec3(.050,.048,.046),vec3(.24,.21,.16),smoothstep(.45,1.,q.y+(b.g-.5)*.4))*mix(1.,.45+.75*r,k);n=nrm(n+vec3(0,0,cos(u*6.2832)*.5*k));g=.4;gAO=.45+.55*q.y;}
  else{c=mix(vec3(.30,.15,.13),vec3(.42,.24,.20),a.r)*(.75+.5*b.r);if(id==9)c=mix(c,vec3(.20,.13,.125),smoothstep(.3,.7,a.g));gAO=mix(1.,.10,smoothstep(.12,.30,s))*(id==10?.7:1.);}
  o=vec4(shade(c,P,n,V,g,.05,vec3(0)),1);}`;
function maw(body) { // inner skin from the borrowed body: part.x, part.y and positions of its fine model
  const P = body.getAttribute('position').array, Q = body.getAttribute('part'), I = body.index.array, q = Q.array, K = 1 / 32767, p = [], qq = [], idx = [], map = new Map();
  const N = body.getAttribute('normal').array, put = (v) => { let r = map.get(v); if (r != null) return r; r = p.length / 3; map.set(v, r); const s = q[v * 4] * K, y = q[v * 4 + 1] * K, f = 1 - sm(.24, .325, s), i = .055 / 127; let x = P[v * 3] - N[v * 4] * i, yy = P[v * 3 + 1] - N[v * 4 + 1] * i; const z = P[v * 3 + 2] - N[v * 4 + 2] * i;
    if (y >= 0) yy = -.03 * 14 + (yy + .03 * 14) * (.55 + .3 * (1 - f)); x *= f; yy = -.045 * 14 + (yy + .045 * 14) * f; p.push(x, yy, z); qq.push(s, y, y < 0 ? 9 : 10, 0); return r; };
  for (let k = 0; k < I.length; k += 3) { const v = [I[k], I[k + 1], I[k + 2]]; if (v.some((i) => q[i * 4 + 2] != 0 || q[i * 4] * K > .33)) continue; const s = v.map((i) => q[i * 4 + 1] * K < -.0126); if (s[0] != s[1] || s[1] != s[2]) { if (v.every((i) => q[i * 4] * K < .25)) continue; } idx.push(put(v[0]), put(v[2]), put(v[1])); }
  const lip = curve([[0, .014, -.016], [.02, .025, -.015], [.06, .038, -.013], [.11, .049, -.015], [.16, .058, -.022], [.195, .067, -.034], [.225, .076, -.043]]), h = curve([[.02, .06], [.05, .22], [.10, .44], [.16, .62], [.20, .56], [.225, .30]]), o = [], u = [];
  const bal = sheet(40, 5, false, (a, b) => { const s = .02 + .205 * a; lip(s, o); h(s, u); return [(o[0] - .010 * b) * HL * .95, o[1] * HL + .03 - u[0] * b, (.5 - s) * HL, s, b, 0]; }, 11), pack = [{ p, q: qq, i: idx }, bal, mirror(bal)];
  return merge(pack);
}
export function humpback(ctx, N, jobs) { // the borrowed animal: giants.js sets up its own scene with a make-believe context, which is never shown
  const got = [], rnd = rng(77), fake = { dive: 1, seed: 1, quality: 1, rnd, range: (a, b) => a + (b - a) * rnd(), shy: 0, ground: null, surf: 8, nSolids: 0, solids: new Float32Array(1024), addSolid() { fake.nSolids++; }, water: { sun: new Float32Array(3), uniforms: {} }, empty: () => ({}), mat: (o) => ({ ...o }), mesh: () => ({ material: {}, geometry: {} }),
    swarm(o) { const m = o.n, s = { o, objects: [], A: new Float32Array(m * 4), Q: new Float32Array(m * 4), C: new Float32Array(m * 4), D: new Float32Array(m * 4), setGeo(g) { s.geo = g; }, commit() {} }; got.push(s); return s; } };
  const g = giants(fake); jobs.push(...g.jobs); const s = got.find((x) => x.o.radius == 8.6), m = s.o.mat;
  const vs = m.vs.replace('void main(){', 'flat out vec4 wD;' + GAPE + 'void main(){wD=iD;').replace('vec4 pt=part;if(id>5)pt.w=0.;', 'if(id==0||id==5||id==6||id==7||id==8)gape(p,n,part.x,id==5||id==6?1.:part.y,iD.x,iD.z);vec4 pt=part;if(id>5)pt.w=0.;');
  const i = m.fs.lastIndexOf('void main(){'), fs = m.fs.slice(0, i).replace(/\bwUp\b/g, 'kUp') + 'flat in vec4 wD;vec3 kUp=vec3(0);\nvoid main(){gTop=wD.y;kUp=P.y<gTop?wUp:vec3(.10,.13,.17);if(partId(q)==0&&wD.x>.02&&q.x<.236&&q.y>-.0245&&q.y<-.0008)discard;' + m.fs.slice(i + 12).replace(/\bwUp\b/g, 'kUp').replace(/t\.rgb/g, 'vec3(1)');
  const sw = ctx.swarm({ n: N, radius: 9, dist: [70, 160], mat: ctx.mat({ ...m, vs, fs: mirrored(fs), cast: true }) }), mw = ctx.swarm({ n: N, radius: 9, dist: [200], mat: ctx.mat({ vs: V_MAW, fs: F_MAW, side: 'both', swarm: true }) }); sw.A.fill(0); mw.A.fill(0); mark(sw);
  sw.G = m.uniforms.G.value; jobs.push(() => sw.setGeo(s.geo)); jobs.push(() => mw.setGeo([maw(s.geo[0])]));
  // flippers: how far they hang, sweep, twist, bend; look, blink. Three sets, chosen by iD.w * 2
  for (const k of [0, 4, 8]) { sw.G.set([-.55, .35, .1, .25], k * 4); sw.G.set([-.55, .35, .1, .25], k * 4 + 4); sw.G.set([.6, -.2, .7, .9], k * 4 + 8); }
  return { objects: [...sw.objects, ...mw.objects], body: sw, commit(cam) { mw.A.set(sw.A); for (let i = 0; i < N; i++) if (sw.D[i * 4] < .03) mw.A[i * 4 + 3] = 0; mw.Q.set(sw.Q); mw.C.set(sw.C); mw.D.set(sw.D); sw.commit(cam); mw.commit(cam); } };
}
