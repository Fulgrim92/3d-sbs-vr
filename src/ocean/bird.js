// What all birds of the project share (salmon/life-birds.js, ski/life-birds.js, surf/life-birds.js, peak/birds.js): the wing of real, separate feathers and the rig that moves it.
//
// BUILDING. The arm of the wing is an aerofoil covered with small feathers; on it sit the secondaries, ten primaries, the greater coverts and the alula, each a cambered strip that knows its
// root (attribute rt = root x, y, z and its angle, 0 = straight back, 1.57 = straight out).
//
// THE RIG moves them in the order of the real joints: feather, wrist, elbow, shoulder.
//   iC = beat phase (0 wings up, .5 pi in the middle of the downstroke, pi down), beat strength, fold 0..1 + 2 * round(20 * legs), load (lift / weight)     iD = head yaw, pitch, roll, tail steering
//   legs: 0 drawn in, 1 straight down, 1.4 thrown forward for the strike or the landing; past 1 the wings go up into a V, the alula lifts and the tail opens and tips down.
// What the stroke does, after films and the usual descriptions (Tobalske 2007, J. Exp. Biol. 210, 3135; numbers are estimates): in the downstroke the wing is stretched and twisted leading edge down, the primaries
// bend upwards and part; in the upstroke the elbow and the wrist bend, the wing gets shorter by a quarter to a third, the hand trails below the arm and closes, then flicks open at the top.
// Over one beat the body sinks and rises by about g / (2 pi f)^2, about 3 cm in a bird the size of an eagle; the neck takes that up and the head goes through the air on a rail.
// Macros of each species: SHX SHY shoulder, WRX WRZ wrist, FEA feather length that sets the bend, BEND how soft the feathers are, NECK (pivot height, from z, to z), FLAP and HAND stroke of arm and hand in radians,
// DIH angle of the held arm and HND of the held hand against it, FLEX how much the wing closes on the upstroke, BOB rise and fall of the body in metres, TWIST, SPREAD (tail), STEER (tail).
import { BufferAttribute } from 'three';
import { fin, merge, tube, n as num, smooth as ss } from './mesh.js';

export const BODY = 0, EYE = 2, BILL = 3, SKIN = 4, SEC = 5, PRI = 6, TAIL = 7, LEG = 8, COV = 9, BEARD = 10;
export const mix = (a, b, t) => a + (b - a) * t;
// one feather: root [x, y, z], angle a, length, half width w, rows along it; out = share of the narrow outer vane, notch = where the outer half gets slimmer
export function feather({ at, a, len, w, rows = 8, id, g = 0, out = .36, notch = 0, slim = .6, tip = .8, crown = .1, tilt = .06, droop = 0, base = .5 }) {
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
export const own = (part) => { part.r = []; for (let v = 0; v < part.p.length; v += 3) part.r.push(part.p[v], part.p[v + 1], part.p[v + 2], 0); return part; };
export function flip(a) { const m = { p: a.p.slice(), q: a.q, i: a.i.slice(), r: a.r.slice() }; for (let v = 0; v < m.p.length; v += 3) m.p[v] = -m.p[v]; for (let v = 0; v < m.r.length; v += 4) m.r[v] = -m.r[v]; for (let k = 0; k < m.i.length; k += 3) { const s = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = s; } return m; }
export function finish(parts) { let n = 0; for (const a of parts) n += a.p.length / 3; const R = new Float32Array(n * 4); let k = 0; for (const a of parts) { R.set((a.r || own(a).r), k); k += a.r.length; } const g = merge(parts); g.setAttribute('rt', new BufferAttribute(R, 4)); return g; }

// a wing from a table: x = [body, wrist, end of the hand], le(x) = leading edge z, arm = depth of the covered part, sec / pri = lists of feathers, 
// slot = [first g with a slot, share of the width left], point = [x, z, bulge] for a pointed wing: the tips of the primaries lie on a line from the last secondary to this point; otherwise priA, priL = angle and length; alu = length of the alula
export function wing(s, k, parts) {
  const add = (f) => parts.push(f, flip(f)), [x0, xw, x1] = s.x, y = s.y, fine = k > .6, low = k < .3, e = k * (s.res || 1), [sl, slim] = s.slot || [2, 1];
  const q = (x) => s.le(x) - s.arm(x) * .55; // where the quills are rooted
  const skin = own(fin({ id: SKIN, seg: [num(16, e, low ? 3 : 4), num(6, e, 2)], thick: s.thick, tip: .3, lead: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y; o[2] = s.le(x); return o; }, trail: (t, o = []) => { const x = mix(x0, x1, t); o[0] = x; o[1] = y - s.thick * .1; o[2] = s.le(x) - s.arm(x) * (low ? 1.5 : 1); return o; }, cup: (t, c) => -s.thick * .55 * Math.sin(Math.PI * Math.pow(c, .7)) * (1 - .6 * t) }));
  add(skin);
  const nS = num(s.nS, k, low ? 2 : 5), nP = num(s.nP, Math.sqrt(k), low ? 3 : 6), dS = s.nS / nS, dP = Math.sqrt(s.nP / nP);
  for (let i = 0; i < nS; i++) { const u = i / (nS - 1), x = mix(x0 + .02 * xw, xw * .98, u); add(feather({ at: [x, y - s.thick * .18, q(x)], a: mix(-.06, .13, u), len: s.secL(u) - (s.le(x) - q(x)), w: s.secW * dS, rows: num(6, e, low ? 1 : 2), id: SEC, g: u, out: .42, tip: .84, droop: -.02, tilt: .05 })); }
  for (let i = 0; i < nP; i++) {
    const g = i / (nP - 1), x = mix(xw, x1 * .985, Math.pow(g, .9)), z = mix(q(xw), s.le(x1) - s.arm(x1) * .35, g); let a, len;
    if (s.point) { const [X, Z, b] = s.point, v = Math.pow(g, .92), dx = mix(xw * 1.01, X, v) - x, dz = mix(s.le(xw) - s.secL(1), Z, v) - b * Math.sin(Math.PI * v) - z; a = Math.atan2(dx, -dz); len = Math.hypot(dx, dz); } else { a = s.priA(g); len = s.priL(g); }
    add(feather({ at: [x, y - s.thick * (.12 + .16 * g), z], a, len, w: s.priW * mix(1.05, .8, g) * dP, rows: num(10, e, low ? 2 : 3), id: PRI, g, out: mix(.42, .27, g), notch: g > sl ? mix(.62, .40, (g - sl) / (1 - sl)) : 0, slim, tip: .74, base: .62, tilt: .05 }));
  }
  if (fine) { for (const up of [1, -1]) { // greater coverts lie over the roots of the flight feathers, above and below
    for (let i = 0; i < s.nC; i++) { const u = i / (s.nC - 1), x = mix(x0 + .05 * xw, x1 * .97, u), h = Math.max(0, (x - xw) / (x1 - xw)); add(feather({ at: [x, y + s.thick * (up > 0 ? .16 : -.34) * (1 - .5 * h), s.le(x) - s.arm(x) * .62], a: h > 0 ? mix(.12, 1.05, h) : .02 + .1 * u, len: s.covL * (1 - .1 * h), w: s.covW, rows: 3, id: COV, g: up > 0 ? 1 : 0, out: .45, tip: .6, tilt: .05 * up, droop: -.05 * up })); }
  }
  if (s.alu) for (let i = 0; i < 3; i++) add(feather({ at: [xw * 1.02 + i * s.alu * .10, y + s.thick * (.30 - .06 * i), s.le(xw) - s.alu * .10], a: 1.05 + .10 * i, len: s.alu * (.72 + .14 * i), w: s.alu * .12, rows: 3, id: COV, g: .5, out: .3, tip: .6 })); }
}
export function tail(s, k, parts) { const N = num(s.n || 12, k < .3 ? .2 : Math.sqrt(k), 2); for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, m = Math.abs(u); parts.push(feather({ at: [u * s.r + 1e-5, s.y - m * s.w * .10, s.z], a: u * s.fan, len: s.L(m), w: s.w * Math.sqrt((s.n || 12) / N) * 1.1, rows: num(8, k * (s.n ? .6 : 1), 3), id: TAIL, g: m, out: .5, tip: s.tip, base: .6, tilt: -.07 * Math.sign(u) })); } }

// a leg: feathered shin (id 12, coloured like the body) from the hip, bare foot, toes that spread and close about the ankle (rt.w = 1 marks them)
export const legs = (P, x, y, z, len, r, toe, claw = 1, shin = .4, fat = 3) => { const m1 = [], add = (o, w) => { own(o); for (let v = 3; v < o.r.length; v += 4) o.r[v] = w; m1.push(o); };
  add(tube({ id: 12, seg: [num(5, claw ? 1 : .6), 9], pts: [[x, y + len * shin * .45, z + r, r * fat * .8], [x, y - len * shin * .15, z, r * fat], [x, y - len * shin * .75, z - r * .5, r * fat * .62], [x, y - len * (shin + .10), z, r * 1.25]] }), 0);
  add(tube({ id: LEG, seg: [4, 7], end: 'open', pts: [[x, y - len * shin, z, r * 1.05], [x, y - len * (shin + .2), z, r], [x, y - len * .95, z, r], [x, y - len, z + r, r * 1.15]] }), 0);
  for (const [a, l] of [[-.5, 1], [0, 1.15], [.5, .95], [3.14, .75]]) { const sx = Math.sin(a), cz = Math.cos(a), f = (d, h, q) => [x + sx * d * toe, y - len + h, z + r + cz * d * toe, q]; add(tube({ id: LEG, seg: [6, 6], pts: [f(0, 0, r * .95), f(.4 * l, .16 * toe * claw, r * .85), f(.8 * l, .02 * toe, r * .8), f(l, 0, r * .55)] }), 1); if (claw) add(tube({ id: LEG + 3, seg: [5, 5], pts: [f(l * .95, .002, r * .55), f(l * 1.18, .05 * toe, r * .46), f(l * 1.38, -.05 * toe, r * .28), f(l * 1.42, -.20 * toe, r * .06)] }), 1); }
  for (const p of m1) P.push(p, flip(p)); };

export const mac = (o) => Object.entries(o).map(([k, v]) => '#define ' + k + ' ' + v).join('\n') + '\n';
export const RIG = /*glsl*/`in vec4 rt;
void rot(inout vec2 p,inout vec2 n,vec2 at,float a){float c=cos(a),s=sin(a);p-=at;p=at+vec2(c*p.x-s*p.y,s*p.x+c*p.y);n=vec2(c*n.x-s*n.y,s*n.x+c*n.y);}
void rig(inout vec3 p,inout vec3 n,vec4 C,vec4 D){
  float lg=floor(C.z*.5+.001);C.z-=2.*lg;lg*=.05;
  int id=partId(part);float st=clamp(lg*2.5-2.5,0.,1.),s=rt.x<0.?-1.:1.,am=C.y*(1.-smoothstep(.55,.95,C.z)),dn=sin(C.x),up=max(-dn,0.),load=C.w+am*1.2*dn,rise=BOB*am*(dn+.8*cos(C.x));
  if(id==4||id==5||id==6||id==9){
    vec3 r=vec3(abs(rt.x),rt.yz);p.x*=s;n.x*=s;float f=clamp(C.z+am*FLEX*up,0.,1.),full=smoothstep(.55,1.,f),b=1.42*f,h=smoothstep(WRX*.84,WRX*1.02,r.x),w=clamp((r.x-SHX)/(WRX-SHX),0.,1.);
    if(id!=4){
      // the feather bends under its load, the outermost most, and closes up as the hand folds
      vec2 d=p.xz-r.xz;float k=load*BEND*(id==6?.25+1.1*part.w*part.w:.18);if(id==9)k=load*BEND*.1+(abs(part.w-.5)<.2?st*.9:0.);p.y+=k*dot(d,d)/FEA;n.xz-=d*2.*k/FEA;n=nrm(n);
      rot(p.xz,n.xz,r.xz,h*b*(1.-rt.w/1.42)+(id==6?.05*(load-1.)*(part.w-.4):0.));
    }
    // wrist: sweeps back, and lags behind the arm in the stroke
    rot(p.xz,n.xz,vec2(WRX,WRZ),-b*h);
    rot(p.xy,n.xy,vec2(WRX,SHY),h*(HND+.035*load+am*HAND*(cos(C.x-1.)-.9*up)*(1.-st)-.05*f));
    // elbow: the wing comes forward on its way down; the bend brings the wrist forward and in, the arm gets shorter and the secondaries slide over each other
    rot(p.xz,n.xz,vec2(SHX,.0),smoothstep(0.,.4,w)*(.50*f-.13*am*cos(C.x))*(1.-full));p.x-=(min(r.x,WRX)-SHX)*mix(.36*f,.86,full);
    rot(p.xy,n.xy,vec2(mix(SHX,WRX,.42),SHY),smoothstep(.30,.55,w)*(1.-full)*am*(.16*dn-.22*up));
    // twist: the leading edge goes down in the downstroke, up in the strike; when steering one wing gets more lift than the other
    rot(p.yz,n.yz,vec2(SHY,WRZ*.6),w*(.26*am*dn-.16*am*up-.35*st+TWIST));
    float a=FLAP*am*(1.-.4*st)*(cos(C.x)+.12)+DIH+.62*st+.02*(load-1.);
    rot(p.xy,n.xy,vec2(SHX,SHY),a*smoothstep(SHX*.7,SHX*2.,r.x)*(1.-full)-full*1.12*smoothstep(.0,.3,w+.3));
    p.x*=s;n.x*=s;
  }else if(id==7){
    float k=.10*load*BEND/FEA;rot(p.xz,n.xz,rt.xz,rt.w*(SPREAD+1.9*st));vec2 d=p.xz-rt.xz;p.y+=k*dot(d,d);
    rot(p.xy,n.xy,vec2(0.,rt.y),STEER);rot(p.yz,n.yz,rt.yz,-.38*st+.05*am*dn);
  }else if(id==8||id>10){
    #ifdef LEGS
    float e=LEGS;p=mix(vec3(s*.010,-.012,-.030)+(p-vec3(s*.014,-.022,-.018))*.55,p,e);rot(p.yz,n.yz,vec2(-.022,-.018),(1.-e)*1.62+sin(C.x+(s>0.?0.:3.1416))*.5*C.y*smoothstep(.9,1.,C.z)*e);
    #endif
    #ifdef HIP
    if(rt.w>0.)rot(p.yz,n.yz,ANK,1.25*(1.-smoothstep(0.,.22,lg)));p=vec3(p.x,HIP.xy+(p.yz-HIP.xy)*mix(.75,1.,min(lg,1.))*(1.+.18*st));rot(p.yz,n.yz,HIP.xy,(1.-lg)*1.5);
    #endif
  }else{
    // neck: turned over its whole length, so nothing breaks
    float w=smoothstep(NECK.y,NECK.z,position.z);vec2 z=vec2(0,NECK.x);
    rot(p.xy,n.xy,z,-D.z*w);rot(p.yz,n.yz,NECK.xy,-D.y*w);rot(p.zx,n.zx,vec2(NECK.y,0),D.x*w);p.y+=rise*w;
  }
  p.y-=rise;
}
`;
export const V_BIRD = RIG + /*glsl*/`out vec3 P,N,M;out vec4 q;out vec3 R;flat out vec3 B;
void main(){vec3 p=position,n=normal;q=part;M=p;R=vec3(rt.w,normal.y,abs(rt.x));rig(p,n,iC,iD);P=toWorld(p);N=qrot(iB,n);B=qrot(iB,vec3(0,0,-1));gl_Position=proj(P);}`;
// overlapping feathers: u.x across, u.y towards the tail. Gives place along the feather (0 root .. 1 tip), across (-1..1), a random number
export const F_PLUME = /*glsl*/`in vec3 P,N,M,R;in vec4 q;flat in vec3 B;
vec3 plume(vec2 u){
  float r=floor(u.y),y=u.y-r,x=fract(u.x+.5*mod(r+1.,2.))-.5;
  if(y<.62*(1.-4.*x*x)){r-=1.;y+=1.;}else x=fract(u.x+.5*mod(r,2.))-.5;
  return vec3(y/(1.+.62*(1.-4.*x*x)),x*2.,h11(floor(u.x+.5*mod(r,2.))*7.13+r*157.7+300.));
}
// light comes through a flight feather best where no neighbour lies over it: towards its edges
float thin(float x){return .55+.85*smoothstep(.15,1.,abs(x));}
// every small feather is a little roof: raised at its tip, sloping to both sides. B = the way to the tail in the world
vec3 roof(vec3 n,vec3 f,float k){vec3 t=nrm(B-n*dot(B,n));return nrm(n+k*(t*(smoothstep(.75,1.,f.x)*.9-.22)+cross(n,t)*f.y*.45));}
`;
