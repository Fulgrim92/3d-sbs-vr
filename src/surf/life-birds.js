// Sea birds of the South Pacific: brown boobies that glide along the wave, great frigatebirds, white terns.
// The way they are built (real separate feathers on an arm with shoulder, elbow and wrist) and the rig that moves them are those of peak/birds.js, with other
// measures: brown booby .72 m long, span 1.40 m; great frigatebird .95 m, span 2.2 m, tail forked over half its length; white tern .30 m, span .76 m (field-guide
// sizes from memory). Wing beats after Pennycuick's formula for steady flight: booby about 3.4 Hz, frigatebird 2.3 Hz, tern 5 Hz.
//   iC = beat phase, beat strength, fold 0..1, load (lift / weight)     iD = head yaw, pitch, roll, tail steering
import { loft, ball, n as num, smooth as ss } from '../ocean/mesh.js';
import { TAU, GR, cl, Way, face, drift } from './life-kit.js';
import { BODY, EYE, BILL, finish, wing, tail, mac as DEF, V_BIRD, F_PLUME } from '../ocean/bird.js';


const loftOf = (L, z0, z1, K, k, id, seg, nose, tl) => loft({ len: L, id, from: .5 - z0 / L, to: .5 - z1 / L, nose, tail: tl, crowd: .15, seg: [num(seg[0], k, 5), num(seg[1], k, 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) });
const KIND = {
  booby: { L: .72, body: [[.265, .012, .030, .004], [.25, .021, .040, -.005], [.225, .027, .047, -.014], [.195, .028, .044, -.020], [.16, .030, .040, -.030], [.11, .044, .046, -.046], [.04, .058, .054, -.060], [-.04, .058, .052, -.061], [-.12, .044, .042, -.047], [-.19, .026, .026, -.027], [-.25, .010, .012, -.010]],
    bill: [[.365, .0015, .014, .008], [.35, .0045, .020, .006], [.32, .0085, .027, .003], [.285, .0125, .033, .002], [.258, .0165, .037, .001]], eye: [.0225, .024, .247, .0062],
    wing: { x: [.045, .325, .475], y: .026, thick: .026, nS: 20, nP: 10, nC: 14, covL: .062, covW: .015, secW: .0135, priW: .026, le: (x) => .075 + .075 * ss(.04, .32, x) - .045 * ss(.33, .48, x), arm: (x) => .105 - .022 * ss(.05, .3, x) - .055 * ss(.29, .47, x), secL: (u) => .160 - .012 * u - .02 * ss(.25, 0, u), point: [.705, -.070, -.004] },
    tail: { n: 12, r: .020, y: .006, z: -.19, w: .015, fan: .10, tip: .62, L: (m) => .215 - .105 * Math.pow(m, 1.1) } },
  frigate: { L: .95, body: [[.255, .010, .024, .004], [.24, .018, .034, -.004], [.215, .024, .040, -.012], [.185, .023, .036, -.018], [.15, .027, .034, -.030], [.10, .046, .044, -.052], [.03, .058, .052, -.064], [-.06, .052, .046, -.056], [-.14, .034, .032, -.036], [-.22, .014, .014, -.014]],
    bill: [[.375, .003, .008, -.010], [.367, .0045, .017, -.004], [.35, .005, .019, .004], [.31, .0065, .021, .005], [.27, .010, .026, .002], [.25, .013, .030, .001]], eye: [.0195, .021, .236, .0060],
    wing: { x: [.045, .46, .70], y: .030, thick: .028, nS: 22, nP: 10, nC: 16, covL: .080, covW: .020, secW: .020, priW: .036, le: (x) => .085 + .135 * ss(.04, .46, x) - .115 * ss(.47, .72, x), arm: (x) => .130 - .030 * ss(.05, .4, x) - .062 * ss(.42, .70, x), secL: (u) => .205 - .025 * u - .02 * ss(.25, 0, u), point: [1.10, -.125, -.006] },
    tail: { n: 12, r: .024, y: .004, z: -.18, w: .021, fan: .20, tip: .60, L: (m) => .17 + .27 * Math.pow(m, 1.5) } },
  tern: { L: .32, body: [[.103, .006, .018, .004], [.095, .0125, .025, -.001], [.080, .0165, .028, -.006], [.062, .0155, .024, -.011], [.040, .019, .021, -.018], [.010, .023, .021, -.024], [-.030, .021, .018, -.022], [-.065, .012, .012, -.013], [-.095, .005, .005, -.005]],
    bill: [[.150, .0006, .0125, .0105], [.140, .0018, .014, .009], [.120, .0036, .0165, .0065], [.100, .0058, .019, .004]], eye: [.0128, .0138, .087, .0050],
    wing: { x: [.018, .150, .230], y: .011, thick: .011, nS: 14, nP: 10, nC: 0, covL: .03, covW: .009, secW: .0095, priW: .0135, res: .8, le: (x) => .036 + .036 * ss(.02, .15, x) - .032 * ss(.155, .235, x), arm: (x) => .046 - .010 * ss(.03, .14, x) - .026 * ss(.13, .23, x), secL: (u) => .082 - .008 * u, point: [.38, -.062, 0] },
    tail: { n: 12, r: .009, y: .003, z: -.072, w: .0085, fan: .22, tip: .70, L: (m) => .072 + .034 * Math.pow(m, 1.4) } }
};
export function bird(kind, k) {
  const s = KIND[kind], K = s.body, B = s.bill, L = s.L, P = [loftOf(L, K[0][0], K[K.length - 1][0], K, k, BODY, [30, 18], .04, .08), loftOf(L, B[0][0], B[B.length - 1][0], B, k, BILL, [12, 9], .15, .02)];
  if (k > .25) for (const e of [1, -1]) P.push(ball({ r: s.eye[3], sub: 1, id: EYE, at: [e * s.eye[0], s.eye[1], s.eye[2]], squash: [.6, 1, 1] }));
  tail(s.tail, k, P); wing(s.wing, k, P); return finish(P);
}
const COMMON = { TWIST: 'D.w*s*.10', SPREAD: '(.10*(load-1.)-.3*C.z)', STEER: 'D.w*.4' };
export const DEFS = {
  booby: DEF({ SP: 0, SHX: '.05', SHY: '.026', WRX: '.325', WRZ: '.135', FEA: '.27', BEND: '.07', NECK: 'vec3(.0,.10,.23)', FLAP: '.56', HAND: '.32', DIH: '.10', HND: '-.17', FLEX: '.30', BOB: '.020', ...COMMON }),
  frigate: DEF({ SP: 1, SHX: '.05', SHY: '.030', WRX: '.46', WRZ: '.20', FEA: '.42', BEND: '.08', NECK: 'vec3(.0,.10,.22)', FLAP: '.52', HAND: '.32', DIH: '.18', HND: '-.24', FLEX: '.36', BOB: '.040', ...COMMON, SPREAD: '(.9*D.w-.1)' }),
  tern: DEF({ SP: 2, SHX: '.020', SHY: '.011', WRX: '.150', WRZ: '.062', FEA: '.15', BEND: '.08', NECK: 'vec3(.004,.03,.085)', FLAP: '.76', HAND: '.36', DIH: '.12', HND: '-.12', FLEX: '.32', BOB: '.010', ...COMMON })
};
const F_BIRD = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=0.,tl=0.,z=M.z;bool wing=id==4||id==5||id==6||id==9,feath=id==5||id==6||id==7||id==9;
  float under=id==4?step(R.y,0.):id==9?1.-q.w:step(dot(n,V),0.);
  if(id==2){c=vec3(.006,.005,.004);gl=.5;gRim=0.;}
  #if SP==0
  else if(id==3){c=mix(vec3(.56,.52,.36),vec3(.36,.41,.37),smoothstep(.29,.25,z));gl=.35;}
  else{
    vec3 br=mix(vec3(.062,.040,.026),vec3(.085,.058,.038),h11(floor(z*60.)));float cut=.118+.010*sin(atan(M.y,abs(M.x))*3.);
    if(id==0){c=mix(br,vec3(.80,.78,.73),smoothstep(-.004,.004,-(M.y+.012))*smoothstep(cut+.002,cut-.002,z));c=mix(c,vec3(.15,.165,.15),max(smoothstep(.247,.253,z),smoothstep(.0115,.0085,length(vec2(z-.247,M.y-.024)))));}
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
  if(feath){c*=1.-.28*smoothstep(.15,1.,abs(q.y))-.10*under;tl=(SP==2?.75:.30)*thin(q.y);n=facing(n,V);n=nrm(n+V*.25);gRim=.35;}
  else if(id==0||id==4){float S=SP==0?1.:SP==1?.8:2.2;vec2 u=id==4?vec2(M.x*70.,q.y*7.)*vec2(S,1.):vec2(atan(M.y,abs(M.x))*6.,(.3-z)*70.*S);vec3 f=plume(u+9.);float k=1.-smoothstep(.0012/S,.005/S,px);c*=1.-k*(SP==2?.07:.17)*smoothstep(.7,1.,f.x);n=roof(n,f,k*(SP==2?.06:.14));n=facing(n,V);gRim=.5;}
  else n=facing(n,V);
  c*=mix(vec3(1.),vec3(1.14,1.,.88),smoothstep(.3,-.3,dot(n,L_SUN))*smoothstep(.3,.6,c.b)); // white in the shade: a little less blue than sea and sky make it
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
