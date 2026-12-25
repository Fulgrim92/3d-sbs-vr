// Sea birds of the South Pacific: brown boobies that glide along the wave, great frigatebirds, white terns.
// The way they are built (real separate feathers on an arm with shoulder, elbow and wrist) and the rig that moves them are those of peak/birds.js, with other
// measures: brown booby .72 m long, span 1.40 m; great frigatebird .95 m, span 2.2 m, tail forked over half its length; white tern .30 m, span .76 m (field-guide
// sizes from memory). Wing beats after Pennycuick's formula for steady flight: booby about 3.4 Hz, frigatebird 2.3 Hz, tern 5 Hz.
//   iC = beat phase, beat strength, fold 0..1, load (lift / weight)     iD = head yaw, pitch, roll, tail steering
import { BufferAttribute } from 'three';
import { loft, fin, ball, merge, n as num, smooth as ss } from '../ocean/mesh.js';
import { TAU, GR, cl, Way, face, drift } from './life-kit.js';

const BODY = 0, EYE = 2, BILL = 3, SKIN = 4, SEC = 5, PRI = 6, TAIL = 7, LEG = 8, COV = 9, mix = (a, b, t) => a + (b - a) * t;
// one feather: root [x, y, z], angle a, length, half width w, rows along it; out = share of the narrow outer vane, notch = where the outer half gets slimmer
function feather({ at, a, len, w, rows = 8, id, g = 0, out = .36, notch = 0, slim = .6, tip = .8, crown = .1, tilt = .06, droop = 0, base = .5 }) {
  const p = [], q = [], i = [], r = [], sa = Math.sin(a), ca = Math.cos(a);
  for (let k = 0; k <= rows; k++) {
    let t = k / rows; t = 1 - Math.pow(1 - t, 1.35); const cut = notch ? 1 - (1 - slim) * ss(notch, notch + .14, t) : 1;
    const W = w * 2 * (base + (1 - base) * ss(0, .35, t)) * (t > tip ? Math.pow(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2), .62) : 1);
    for (let c = -1; c <= 1; c++) {
      const e = c < 0 ? -W * (1 - out) * cut : c > 0 ? W * out * (notch ? .5 + .5 * cut : 1) : 0, l = t * len;
      p.push(at[0] + sa * l + ca * e, at[1] + (c ? 0 : w * crown) + e * tilt + droop * t * t * len, at[2] - ca * l + sa * e); q.push(t, c, id, g); r.push(at[0], at[1], at[2], a);
    }
  }
  for (let k = 0; k < rows; k++) for (let c = 0; c < 2; c++) { const v = k * 3 + c; i.push(v, v + 1, v + 3, v + 1, v + 4, v + 3); }
  return { p, q, i, r };
}
const own = (part) => { part.r = []; for (let v = 0; v < part.p.length; v += 3) part.r.push(part.p[v], part.p[v + 1], part.p[v + 2], 0); return part; };
function flip(a) { const m = { p: a.p.slice(), q: a.q, i: a.i.slice(), r: a.r.slice() }; for (let v = 0; v < m.p.length; v += 3) m.p[v] = -m.p[v]; for (let v = 0; v < m.r.length; v += 4) m.r[v] = -m.r[v]; for (let k = 0; k < m.i.length; k += 3) { const s = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = s; } return m; }
function finish(parts) { let n = 0; for (const a of parts) n += a.p.length / 3; const R = new Float32Array(n * 4); let k = 0; for (const a of parts) { R.set((a.r || own(a).r), k); k += a.r.length; } const g = merge(parts); g.setAttribute('rt', new BufferAttribute(R, 4)); return g; }
// a wing from a table: x = [body, wrist, end of the hand], le(x) = leading edge z, arm = depth of the covered part, sec / pri = lists of feathers
function wing(s, k, parts) {
  const add = (f) => parts.push(f, flip(f)), [x0, xw, x1] = s.x, y = s.y, fine = k > .6, low = k < .3, e = k * (s.res || 1);
  const q = (x) => s.le(x) - s.arm(x) * .55; // where the quills are rooted
  const skin = own(fin({ id: SKIN, seg: [num(16, e, low ? 3 : 4), num(6, e, 2)], thick: s.thick, tip: .3, lead: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y; o[2] = s.le(x); return o; }, trail: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y - s.thick * .1; o[2] = s.le(x) - s.arm(x) * (low ? 1.5 : 1); return o; }, cup: (t, c) => -s.thick * .55 * Math.sin(Math.PI * Math.pow(c, .7)) * (1 - .6 * t) }));
  add(skin);
  const nS = num(s.nS, k, low ? 2 : 5), nP = num(s.nP, Math.sqrt(k), low ? 3 : 6), dS = s.nS / nS, dP = Math.sqrt(s.nP / nP);
  for (let i = 0; i < nS; i++) { const u = i / (nS - 1), x = mix(x0 + .02 * xw, xw * .98, u); add(feather({ at: [x, y - s.thick * .18, q(x)], a: mix(-.06, .13, u), len: s.secL(u) - (s.le(x) - q(x)), w: s.secW * dS, rows: num(6, e, low ? 1 : 2), id: SEC, g: u, out: .42, tip: .84, droop: -.02, tilt: .05 })); }
  for (let i = 0; i < nP; i++) {
    const g = i / (nP - 1), x = mix(xw, x1 * .985, Math.pow(g, .9)), a = s.priA(g);
    add(feather({ at: [x, y - s.thick * (.12 + .16 * g), mix(q(xw), s.le(x1) - s.arm(x1) * .35, g)], a, len: s.priL(g), w: s.priW * mix(1.05, .8, g) * dP, rows: num(10, e, low ? 2 : 3), id: PRI, g, out: mix(.42, .27, g), notch: 0, slim: .62, tip: .74, base: .62, tilt: .05 }));
  }
  if (fine) for (const up of [1, -1]) { // greater coverts lie over the roots of the flight feathers, above and below
    for (let i = 0; i < s.nC; i++) { const u = i / (s.nC - 1), x = mix(x0 + .05 * xw, x1 * .97, u), h = Math.max(0, (x - xw) / (x1 - xw)); add(feather({ at: [x, y + s.thick * (up > 0 ? .16 : -.34) * (1 - .5 * h), s.le(x) - s.arm(x) * .62], a: h > 0 ? mix(.12, 1.05, h) : .02 + .1 * u, len: s.covL * (1 - .1 * h), w: s.covW, rows: 3, id: COV, g: up > 0 ? 1 : 0, out: .45, tip: .6, tilt: .05 * up, droop: -.05 * up })); }
  }
}
function tail(s, k, parts) { const N = num(s.n || 12, k < .3 ? .2 : Math.sqrt(k), 2); for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, m = Math.abs(u); parts.push(feather({ at: [u * s.r + 1e-5, s.y - m * s.w * .10, s.z], a: u * s.fan, len: s.L(m), w: s.w * Math.sqrt((s.n || 12) / N) * 1.1, rows: num(8, k * (s.n ? .6 : 1), 3), id: TAIL, g: m, out: .5, tip: s.tip, base: .6, tilt: -.07 * Math.sign(u) })); } }
const RIG = /*glsl*/`in vec4 rt;
void rot(inout vec2 p,inout vec2 n,vec2 at,float a){float c=cos(a),s=sin(a);p-=at;p=at+vec2(c*p.x-s*p.y,s*p.x+c*p.y);n=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}
void rig(inout vec3 p,inout vec3 n,vec4 C,vec4 D){
  int id=partId(part);float s=rt.x<0.?-1.:1.,am=C.y*(1.-smoothstep(.55,.95,C.z)),dn=sin(C.x),up=max(-dn,0.),load=C.w+am*1.5*dn;
  if(id==4||id==5||id==6||id==9){
    vec3 r=vec3(abs(rt.x),rt.yz);p.x*=s;n.x*=s;float f=clamp(C.z+am*.26*up,0.,1.),full=smoothstep(.45,1.,f),b=1.42*f,h=smoothstep(WRX*.84,WRX*1.02,r.x),w=clamp((r.x-SHX)/(WRX-SHX),0.,1.);
    if(id!=4){
      // the feather bends under its load, the outermost most, and closes up as the hand folds
      vec2 d=p.xz-r.xz;float k=load*BEND*(id==6?.35+part.w:.18);if(id==9)k=load*BEND*.1;p.y+=k*dot(d,d)/FEA;n.xz-=d*2.*k/FEA;n=nrm(n);
      rot(p.xz,n.xz,r.xz,h*b*(1.-rt.w/1.42)+(id==6?.05*(load-1.)*(part.w-.4):0.));
    }
    // wrist: sweeps back, and lags behind the arm in the stroke
    rot(p.xz,n.xz,vec2(WRX,WRZ),-b*h);
    rot(p.xy,n.xy,vec2(WRX,SHY),h*(-.07+.035*load+am*(HAND*cos(C.x-1.)-.45*up)-.05*f));
    // arm: brings the wrist forward for a fast glide, folds up at rest
    rot(p.xz,n.xz,vec2(SHX,.0),smoothstep(0.,.4,w)*.55*f*(1.-full));p.x-=(min(r.x,WRX)-SHX)*.86*full;
    // twist: the leading edge goes down in the downstroke; when steering one wing gets more lift than the other
    rot(p.yz,n.yz,vec2(SHY,WRZ*.6),w*(.26*am*dn+TWIST));
    float a=FLAP*am*(cos(C.x)+.12)+DIH+.02*(load-1.);
    rot(p.xy,n.xy,vec2(SHX,SHY),a*smoothstep(SHX*.7,SHX*2.,r.x)*(1.-full)-full*1.12*smoothstep(.0,.3,w+.3));
    p.x*=s;n.x*=s;
  }else if(id==7){
    float a=abs(rt.w);rot(p.xz,n.xz,rt.xz,rt.w*SPREAD);vec2 d=p.xz-rt.xz;p.y+=.10*load*dot(d,d)*BEND/FEA;
    rot(p.xy,n.xy,vec2(0.,rt.y),STEER);
  }else if(id==8){
    #ifdef LEGS
    float e=LEGS;p=mix(vec3(s*.010,-.012,-.030)+(p-vec3(s*.014,-.022,-.018))*.55,p,e);rot(p.yz,n.yz,vec2(-.022,-.018),(1.-e)*1.62+sin(C.x+(s>0.?0.:3.1416))*.5*C.y*smoothstep(.9,1.,C.z)*e);
    #endif
  }else{
    // neck: turned over its whole length, so nothing breaks
    float w=smoothstep(NECK.y,NECK.z,position.z);vec2 z=vec2(0,NECK.x);
    rot(p.xy,n.xy,z,-D.z*w);rot(p.yz,n.yz,NECK.xy,-D.y*w);rot(p.zx,n.zx,vec2(NECK.y,0),D.x*w);
  }
  p.y-=.05*FLAP*WRX*am*cos(C.x);
}
`;

const V_BIRD = RIG + /*glsl*/`out vec3 P,N,M;out vec4 q;out vec3 R;flat out vec3 B;
void main(){vec3 p=position,n=normal;q=part;M=p;R=vec3(rt.w,normal.y,abs(rt.x));rig(p,n,iC,iD);P=toWorld(p);N=qrot(iB,n);B=qrot(iB,vec3(0,0,-1));gl_Position=proj(P);}`;
// overlapping feathers: u.x across, u.y towards the tail. Gives place along the feather (0 root .. 1 tip), across (-1..1), a random number
const F_PLUME = /*glsl*/`in vec3 P,N,M,R;in vec4 q;flat in vec3 B;
vec3 plume(vec2 u){
  float r=floor(u.y),y=u.y-r,x=fract(u.x+.5*mod(r+1.,2.))-.5;
  if(y<.62*(1.-4.*x*x)){r-=1.;y+=1.;}else x=fract(u.x+.5*mod(r,2.))-.5;
  return vec3(y/(1.+.62*(1.-4.*x*x)),x*2.,h11(floor(u.x+.5*mod(r,2.))*7.13+r*157.7+300.));
}
// every small feather is a little roof: raised at its tip, sloping to both sides. B = the way to the tail in the world
vec3 roof(vec3 n,vec3 f,float k){vec3 t=nrm(B-n*dot(B,n));return nrm(n+k*(t*(smoothstep(.75,1.,f.x)*.9-.22)+cross(n,t)*f.y*.45));}
`;

const loftOf = (L, z0, z1, K, k, id, seg, nose, tl) => loft({ len: L, id, from: .5 - z0 / L, to: .5 - z1 / L, nose, tail: tl, crowd: .15, seg: [num(seg[0], k, 5), num(seg[1], k, 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) });
const KIND = {
  booby: { L: .72, body: [[.265, .012, .030, .004], [.25, .021, .040, -.005], [.225, .027, .047, -.014], [.195, .028, .044, -.020], [.16, .030, .040, -.030], [.11, .044, .046, -.046], [.04, .058, .054, -.060], [-.04, .058, .052, -.061], [-.12, .044, .042, -.047], [-.19, .026, .026, -.027], [-.25, .010, .012, -.010]],
    bill: [[.365, .0015, .014, .008], [.35, .0045, .020, .006], [.32, .0085, .027, .003], [.285, .0125, .033, .002], [.258, .0165, .037, .001]], eye: [.0225, .024, .247, .0062],
    wing: { x: [.045, .325, .475], y: .026, thick: .026, nS: 20, nP: 10, nC: 14, covL: .062, covW: .015, secW: .0135, priW: .026, le: (x) => .075 + .075 * ss(.04, .32, x) - .045 * ss(.33, .48, x), arm: (x) => .105 - .022 * ss(.05, .3, x) - .055 * ss(.29, .47, x), secL: (u) => .160 - .012 * u - .02 * ss(.25, 0, u), priA: (g) => .16 + 1.24 * Math.pow(g, .72), priL: (g) => .140 + .150 * Math.pow(Math.sin(Math.min(1, g / .92) * Math.PI / 2), 1.1) },
    tail: { n: 12, r: .020, y: .006, z: -.19, w: .015, fan: .10, tip: .62, L: (m) => .215 - .105 * Math.pow(m, 1.1) } },
  frigate: { L: .95, body: [[.255, .010, .024, .004], [.24, .018, .034, -.004], [.215, .024, .040, -.012], [.185, .023, .036, -.018], [.15, .027, .034, -.030], [.10, .046, .044, -.052], [.03, .058, .052, -.064], [-.06, .052, .046, -.056], [-.14, .034, .032, -.036], [-.22, .014, .014, -.014]],
    bill: [[.375, .003, .008, -.010], [.367, .0045, .017, -.004], [.35, .005, .019, .004], [.31, .0065, .021, .005], [.27, .010, .026, .002], [.25, .013, .030, .001]], eye: [.0195, .021, .236, .0060],
    wing: { x: [.045, .46, .70], y: .030, thick: .028, nS: 22, nP: 10, nC: 16, covL: .080, covW: .020, secW: .020, priW: .036, le: (x) => .085 + .135 * ss(.04, .46, x) - .115 * ss(.47, .72, x), arm: (x) => .130 - .030 * ss(.05, .4, x) - .062 * ss(.42, .70, x), secL: (u) => .205 - .025 * u - .02 * ss(.25, 0, u), priA: (g) => .20 + 1.16 * Math.pow(g, .74), priL: (g) => .185 + .265 * Math.pow(Math.sin(Math.min(1, g / .94) * Math.PI / 2), 1.1) },
    tail: { n: 12, r: .024, y: .004, z: -.18, w: .021, fan: .20, tip: .60, L: (m) => .17 + .27 * Math.pow(m, 1.5) } },
  tern: { L: .32, body: [[.103, .006, .018, .004], [.095, .0125, .025, -.001], [.080, .0165, .028, -.006], [.062, .0155, .024, -.011], [.040, .019, .021, -.018], [.010, .023, .021, -.024], [-.030, .021, .018, -.022], [-.065, .012, .012, -.013], [-.095, .005, .005, -.005]],
    bill: [[.150, .0006, .0125, .0105], [.140, .0018, .014, .009], [.120, .0036, .0165, .0065], [.100, .0058, .019, .004]], eye: [.0128, .0138, .087, .0050],
    wing: { x: [.018, .150, .230], y: .011, thick: .011, nS: 14, nP: 10, nC: 0, covL: .03, covW: .009, secW: .0095, priW: .0135, res: .8, le: (x) => .036 + .036 * ss(.02, .15, x) - .032 * ss(.155, .235, x), arm: (x) => .046 - .010 * ss(.03, .14, x) - .026 * ss(.13, .23, x), secL: (u) => .082 - .008 * u, priA: (g) => .18 + 1.18 * Math.pow(g, .74), priL: (g) => .074 + .092 * Math.pow(Math.sin(Math.min(1, g / .94) * Math.PI / 2), 1.1) },
    tail: { n: 12, r: .009, y: .003, z: -.072, w: .0085, fan: .22, tip: .70, L: (m) => .072 + .034 * Math.pow(m, 1.4) } }
};
export function bird(kind, k) {
  const s = KIND[kind], K = s.body, B = s.bill, L = s.L, P = [loftOf(L, K[0][0], K[K.length - 1][0], K, k, BODY, [30, 18], .04, .08), loftOf(L, B[0][0], B[B.length - 1][0], B, k, BILL, [12, 9], .15, .02)];
  if (k > .25) for (const e of [1, -1]) P.push(ball({ r: s.eye[3], sub: 1, id: EYE, at: [e * s.eye[0], s.eye[1], s.eye[2]], squash: [.6, 1, 1] }));
  tail(s.tail, k, P); wing(s.wing, k, P); return finish(P);
}
const DEF = (o) => Object.entries(o).map(([a, b]) => '#define ' + a + ' ' + b + '\n').join(''), COMMON = { TWIST: 'D.w*s*.10', SPREAD: '(.10*(load-1.)-.3*C.z)', STEER: 'D.w*.4' };
const DEFS = {
  booby: DEF({ SP: 0, SHX: '.05', SHY: '.026', WRX: '.325', WRZ: '.135', FEA: '.27', BEND: '.13', NECK: 'vec3(.0,.10,.23)', FLAP: '.58', HAND: '.40', DIH: '.02', ...COMMON }),
  frigate: DEF({ SP: 1, SHX: '.05', SHY: '.030', WRX: '.46', WRZ: '.20', FEA: '.42', BEND: '.13', NECK: 'vec3(.0,.10,.22)', FLAP: '.52', HAND: '.38', DIH: '.10', ...COMMON, SPREAD: '(.9*D.w-.1)' }),
  tern: DEF({ SP: 2, SHX: '.020', SHY: '.011', WRX: '.150', WRZ: '.062', FEA: '.15', BEND: '.12', NECK: 'vec3(.004,.03,.085)', FLAP: '.80', HAND: '.45', DIH: '.10', ...COMMON })
};
const F_BIRD = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=0.,tl=0.,z=M.z;bool wing=id==4||id==5||id==6||id==9,feath=id==5||id==6||id==7||id==9;
  float under=id==4?step(R.y,0.):id==9?1.-q.w:step(dot(n,V),0.);
  if(id==2){c=vec3(.012,.010,.008);gl=1.;}
  #if SP==0
  else if(id==3){c=mix(vec3(.60,.52,.24),vec3(.40,.47,.44),smoothstep(.28,.25,z));gl=.45;}
  else{
    vec3 br=mix(vec3(.062,.040,.026),vec3(.085,.058,.038),h11(floor(z*60.)));float cut=.118+.010*sin(atan(M.y,abs(M.x))*3.);
    if(id==0)c=mix(br,vec3(.80,.78,.73),smoothstep(-.004,.004,-(M.y+.012))*smoothstep(cut+.002,cut-.002,z));
    else if(id==7)c=mix(br,br*.75,under);
    else{c=br;float ax=abs(R.z);if(under>.5){float w=smoothstep(.05,.09,ax)*smoothstep(.43,.36,ax);c=mix(br*1.1,vec3(.72,.70,.65),(id==4||id==9)?w*smoothstep(.150,.118,z-(id==4?0.:.0)):id==5?w*smoothstep(.72,.45,q.x)*.8:0.);}}
  }
  #elif SP==1
  else if(id==3){c=vec3(.30,.31,.33);gl=.4;}
  else{c=vec3(.020,.019,.021);if(id==0)c=mix(c,vec3(.74,.72,.68),smoothstep(-.002,.004,-(M.y+.004))*smoothstep(.155,.145,z+.03*M.y/.05)*smoothstep(-.02,.0,z));else if(wing&&under<.5&&(id==4||id==9))c=mix(c,vec3(.10,.085,.07),.7*smoothstep(.10,.2,abs(R.z)));}
  #else
  else if(id==3){c=mix(vec3(.02,.02,.024),vec3(.05,.10,.20),smoothstep(.115,.100,z));gl=.4;}
  else{c=vec3(.86,.87,.88);if(id==0)c=mix(c,vec3(.02),.85*(1.-smoothstep(.0055,.0075,length(vec2(z-.088,M.y-.0138)))));if(id==6)c=mix(c,vec3(.42,.40,.40),.5*(1.-smoothstep(.0,.10,abs(q.y))));}
  #endif
  if(feath){c*=1.-.28*smoothstep(.15,1.,abs(q.y))-.10*under;tl=SP==2?.75:.30;n=facing(n,V);n=nrm(n+V*.25);gRim=.35;}
  else if(id==0||id==4){float S=SP==0?1.:SP==1?.8:2.2;vec2 u=id==4?vec2(M.x*70.,q.y*7.)*vec2(S,1.):vec2(atan(M.y,abs(M.x))*6.,(.3-z)*70.*S);vec3 f=plume(u+9.);float k=1.-smoothstep(.0012/S,.005/S,px);c*=1.-k*.32*smoothstep(.7,1.,f.x);n=roof(n,f,k*.30);n=facing(n,V);gRim=.5;}
  else n=facing(n,V);
  o=vec4(shade(c,P,n,V,gl,tl,vec3(0)),1);
}`;
export function flock(ctx, kind, n, jobs, dist, cap = []) {
  const s = ctx.swarm({ n, radius: { booby: .75, frigate: 1.2, tern: .42 }[kind], dist, cap, mat: ctx.mat({ vs: V_BIRD, fs: F_BIRD, swarm: true, side: 'both', defs: DEFS[kind] }) }), g = []; s.A.fill(0); for (const k of [1, .5, .22]) jobs.push(() => { g.push(bird(kind, k)); if (g.length == 3) s.setGeo(g); }); return s;
}
// ---- one bird on its way: nose along its own way through the air, bank and load from the turn it flies (tan(bank) = sideways / 9.81), beats when on(t) > 0
const a0 = [0, 0, 0], a1 = [0, 0, 0], a2 = [0, 0, 0];
export class Flyer {
  constructor(swarm, i, o) { Object.assign(this, { swarm, i, scale: 1, hz: 3.4, on: () => .5, fold: () => 0, drift: .45, off: i * .37, look: null, attack: .06 }, o); const w = this.way, F = this.F = new Float32Array(w.n); let s = this.off * TAU; for (let k = 0; k < w.n; k++) { F[k] = s; s += TAU * this.hz / 40 * (.85 + .15 * this.on(w.a + k / 40)); } this.d = 99; }
  update(t, cam) {
    const w = this.way, { A, Q, C, D } = this.swarm, k = this.i * 4; if (t < w.a || t > w.b) { A[k + 3] = 0; this.d = 99; return; }
    const h = .16; w.at(t - h, a0); w.at(t, a1); w.at(t + h, a2); const vx = (a2[0] - a0[0]) / (2 * h) + this.drift * drift(t), vy = (a2[1] - a0[1]) / (2 * h), vz = (a2[2] - a0[2]) / (2 * h), v = Math.hypot(vx, vy, vz) + 1e-4, fx = vx / v, fy = vy / v, fz = vz / v;
    let ax = (a2[0] + a0[0] - 2 * a1[0]) / (h * h), ay = (a2[1] + a0[1] - 2 * a1[1]) / (h * h) + GR, az = (a2[2] + a0[2] - 2 * a1[2]) / (h * h); const m = ax * fx + ay * fy + az * fz; ax -= fx * m; ay -= fy * m; az -= fz * m; const load = Math.hypot(ax, ay, az) / GR, fo = this.fold(t);
    ay += fo * 6; const l = Math.hypot(ax, ay, az) + 1e-4, ux = ax / l, uy = ay / l, uz = az / l, s = this.attack * (1 - fo); face(Q, k, fx + ux * s, fy + uy * s, fz + uz * s, ux - fx * s, uy - fy * s, uz - fz * s);
    const q = cl((t - w.a) * 40, 0, w.n - 1.001), i = q | 0; A[k] = a1[0]; A[k + 1] = a1[1]; A[k + 2] = a1[2]; A[k + 3] = this.scale; C[k] = (this.F[i] + (this.F[i + 1] - this.F[i]) * (q - i)) % TAU; C[k + 1] = this.on(t); C[k + 2] = .10 + fo * .9; C[k + 3] = cl(load, 0, 2.2);
    const px = cam[0] - a1[0], py = cam[1] - a1[1], pz = cam[2] - a1[2], d = this.d = Math.hypot(px, py, pz), hl = Math.hypot(fx, fz) + 1e-4, near = cl(1.6 - d / 9, 0, 1), side = (px * fz - pz * fx) / hl, ahead = (px * fx + pz * fz) / hl; D[k] = cl(Math.atan2(side, Math.max(ahead, d * .4)), -.8, .8) * near * .8; D[k + 1] = cl(py / d, -.5, .4) * near; D[k + 2] = 0; D[k + 3] = cl(-(ax * fz - az * fx) / GR * .3, -.5, .5);
  }
}
