// Birds of The Salmon Run: bald eagle (old and young), glaucous-winged gull, raven, dipper; the great blue heron, which only stands and walks, is at the end.
//
// The feather-by-feather wings, the table-driven builder, the rig and flight as a function of time are those of ski/life-birds.js (The Descent) and surf/life-birds.js, copied.
// New: legs that swing from the belly to the front for the strike, and birds that sit.
//   iC = beat phase, beat strength, fold 0..1 + 2 * round(20 * legs), load     iD = head yaw, pitch, roll, tail steering.   legs: 0 drawn in, 1 straight down, 1.4 thrown forward
//
// Sources. Bald eagle: span 1.8 to 2.3 m, length .8 to 1 m; glaucous-winged gull: length .65 m, span 1.4 m; raven: .62 m, span 1.25 m; American dipper .18 m; great blue heron: 1.1 to 1.3 m tall
// (the usual handbooks). Beats: Pennycuick 1996. Colours and everything else by eye: estimates.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, DynamicDrawUsage } from 'three';
import { ORD } from '../ocean/core.js';
import { loft, ball, tube, merge, n as num, smooth } from '../ocean/mesh.js';
import { GLSL_LIFE, headed, inFace, mirrored, mark } from './life-kit.js';
import { BODY, EYE, BILL, mix, finish, wing, tail, legs, mac, V_BIRD, F_PLUME } from '../ocean/bird.js';

const G = 9.81, TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sat = (x) => cl(x, 0, 1), ss = smooth;

// ---- building
const hyp2 = (a, b) => Math.sqrt(a * a + b * b), hyp3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c); // Math.hypot boxes its arguments: garbage in every frame

const K6 = (L, K) => K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], r[4] ?? 2, r[5] ?? .5]);
const E = { // bald eagle: long plank of a wing, seven deep fingers, big head and bill, tail of middling length. Lengths of body and wing parts after skins and photographs from the side and from below
  wing: { x: [.055, .50, .71], y: .044, thick: .046, nS: 17, nP: 10, nC: 17, covL: .140, covW: .026, secW: .034, priW: .038, slot: [.28, .50], alu: .13, le: (x) => .140 + .048 * ss(.07, .46, x) - .040 * ss(.52, .73, x), arm: (x) => .230 - .050 * ss(.1, .42, x) - .125 * ss(.42, .71, x),
    secL: (u) => .432 + .018 * Math.sin(u * 3.1) - .030 * ss(.3, 0, u), priA: (g) => .13 + 1.25 * Math.pow(g, .80), priL: (g) => .372 + .178 * Math.pow(Math.sin(Math.min(1, g / .74) * Math.PI / 2), 1.2) - .130 * ss(.74, 1, g) },
  tail: { r: .036, y: .010, z: -.215, w: .036, fan: .36, tip: .86, L: (m) => .300 - .030 * m * m } };
export function eagle(k) {
  const L = .92, P = [loft({ len: L, id: BODY, from: .5 - .385 / L, to: .5 + .30 / L, nose: .05, tail: .06, crowd: .2, seg: [num(46, k, 9), num(24, k, 6)], keys: K6(L, [[.385, .013, .046, .008], [.370, .028, .060, -.006], [.345, .0385, .070, -.018], [.315, .0435, .074, -.027], [.285, .047, .073, -.037], [.25, .057, .072, -.053], [.20, .079, .077, -.081], [.13, .099, .083, -.108], [.04, .105, .085, -.121], [-.05, .097, .078, -.113], [-.14, .076, .061, -.089], [-.22, .049, .041, -.056], [-.30, .022, .022, -.026]]) })];
  P.push(loft({ len: L, id: BILL, from: .5 - .437 / L, to: .5 - .365 / L, nose: .1, tail: .02, seg: [num(16, k, 4), num(12, k, 5)], keys: K6(L, [[.437, .0032, .004, -.020], [.430, .0068, .023, -.021], [.416, .0108, .038, -.006], [.396, .0148, .0475, .002], [.365, .0190, .053, .002]]) }));
  if (k > .5) { for (const s of [1, -1]) { P.push(ball({ r: .0125, sub: 2, id: EYE, at: [s * .0318, .043, .347], squash: [.55, 1, 1] })); P.push(tube({ id: BODY, seg: [6, 6], pts: [[s * .024, .054, .372, .0010], [s * .0345, .0560, .352, .0050], [s * .037, .053, .318, .002]] })); } }
  if (k > .3) legs(P, .044, -.078, -.040, .205, .0098, .068, 1, .56, 3.3);
  tail(E.tail, k, P); wing(E.wing, k, P); return finish(P);
}
// the smaller ones from tables, all lengths in metres
const KIND = {
  gull: { L: .64, body: [[.262, .012, .034, .006], [.248, .022, .044, -.004], [.225, .028, .050, -.013], [.195, .028, .046, -.020], [.165, .031, .042, -.030], [.11, .050, .050, -.050], [.04, .064, .056, -.066], [-.04, .062, .052, -.064], [-.12, .044, .040, -.046], [-.19, .022, .022, -.022], [-.23, .010, .012, -.010]],
    bill: [[.325, .002, .014, .002], [.315, .005, .022, -.002], [.300, .0065, .026, .001], [.275, .0085, .029, .003], [.255, .012, .034, .003]], eye: [.0245, .027, .243, .0058], leg: [.026, -.046, -.020, .090, .0042, .040, 0, .35, 2.4],
    wing: { x: [.045, .330, .500], y: .028, thick: .026, nS: 18, nP: 10, nC: 14, covL: .070, covW: .018, secW: .0165, priW: .026, le: (x) => .085 + .070 * ss(.04, .32, x) - .055 * ss(.33, .50, x), arm: (x) => .115 - .022 * ss(.05, .3, x) - .062 * ss(.30, .49, x), secL: (u) => .185 - .010 * u - .02 * ss(.25, 0, u), point: [.70, -.045, .006] },
    tail: { n: 12, r: .020, y: .006, z: -.17, w: .017, fan: .16, tip: .84, L: (m) => .165 - .012 * m } },
  raven: { L: .62, body: [[.235, .014, .034, .004], [.222, .025, .046, -.008], [.198, .032, .051, -.018], [.170, .033, .047, -.028], [.14, .038, .044, -.040], [.09, .050, .050, -.054], [.03, .058, .052, -.062], [-.04, .054, .046, -.058], [-.11, .036, .034, -.040], [-.18, .018, .018, -.018]],
    bill: [[.310, .002, .008, .000], [.298, .006, .020, -.003], [.275, .0090, .030, -.004], [.250, .0110, .035, -.003], [.225, .0150, .037, -.004]], eye: [.0255, .027, .215, .0056], leg: [.024, -.044, -.020, .090, .0046, .036, 1, .45, 2.8],
    wing: { x: [.040, .270, .420], y: .026, thick: .026, nS: 12, nP: 10, nC: 12, slot: [.35, .55], alu: .06, covL: .070, covW: .019, secW: .022, priW: .023, le: (x) => .070 + .055 * ss(.04, .26, x) - .040 * ss(.28, .43, x), arm: (x) => .110 - .020 * ss(.05, .25, x) - .065 * ss(.25, .42, x), secL: (u) => .200 - .005 * u, priA: (g) => .14 + 1.20 * Math.pow(g, .82), priL: (g) => .180 + .150 * Math.pow(Math.sin(Math.min(1, g / .80) * Math.PI / 2), 1.2) - .075 * ss(.76, 1, g) },
    tail: { n: 12, r: .018, y: .004, z: -.14, w: .019, fan: .20, tip: .80, L: (m) => .245 - .085 * m * m } },
  dipper: { L: .17, body: [[.066, .006, .012, .002], [.060, .012, .017, -.004], [.050, .0165, .020, -.010], [.036, .020, .020, -.018], [.016, .026, .022, -.028], [-.010, .028, .021, -.030], [-.034, .021, .015, -.022], [-.054, .009, .008, -.008]],
    bill: [[.084, .0008, .0085, .006], [.078, .0018, .010, .005], [.068, .0032, .0125, .004], [.062, .0045, .014, .004]], eye: [.0125, .0090, .057, .0024], leg: [.012, -.018, -.004, .036, .0015, .017, 0, .35, 3],
    wing: { x: [.014, .070, .105], y: .008, thick: .009, nS: 8, nP: 9, nC: 0, covL: .02, covW: .007, secW: .008, priW: .008, res: .6, le: (x) => .026 + .012 * ss(.015, .07, x) - .012 * ss(.072, .107, x), arm: (x) => .032 - .006 * ss(.02, .065, x) - .016 * ss(.06, .105, x), secL: (u) => .055, priA: (g) => .14 + 1.18 * Math.pow(g, .85), priL: (g) => .050 + .026 * Math.pow(Math.sin(Math.min(1, g / .80) * Math.PI / 2), 1.2) - .012 * ss(.76, 1, g) },
    tail: { n: 8, r: .006, y: .002, z: -.044, w: .0075, fan: .14, tip: .82, L: (m) => .042 } }
};
export const small = (kind) => (k) => { const s = KIND[kind], L = s.L, P = [[s.body, BODY, [34, 20], .04, .08], [s.bill, BILL, [14, 10], .15, .02]].map(([K, id, seg, nose, tl]) => loft({ len: L, id, from: .5 - K[0][0] / L, to: .5 - K[K.length - 1][0] / L, nose, tail: tl, crowd: .15, seg: [num(seg[0], k, 5), num(seg[1], k, 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) }));
  if (k > .25) for (const e of [1, -1]) P.push(ball({ r: s.eye[3], sub: 1, id: EYE, at: [e * s.eye[0], s.eye[1], s.eye[2]], squash: [.6, 1, 1] })); if (k > .4) legs(P, ...s.leg); tail(s.tail, k, P); wing(s.wing, k, P); return finish(P); };

const COM = { TWIST: 'D.w*s*.13', SPREAD: '(.34*(load-1.)-.38*C.z)', STEER: 'D.w*.55' }, EA = { ...COM, SHX: '.068', SHY: '.042', WRX: '.50', WRZ: '.175', FEA: '.5', BEND: '.15', NECK: 'vec3(.0,.16,.31)', FLAP: '.56', HAND: '.36', DIH: '.01', HND: '-.02', FLEX: '.42', BOB: '.032', HIP: 'vec2(-.078,-.040)', ANK: 'vec2(-.283,-.030)' };
export const DEF = { eagle: mac({ ...EA, WHO: 0 }), young: mac({ ...EA, WHO: 1 }),
  gull: mac({ ...COM, SHX: '.05', SHY: '.028', WRX: '.330', WRZ: '.140', FEA: '.30', BEND: '.08', NECK: 'vec3(.0,.10,.22)', FLAP: '.58', HAND: '.34', DIH: '.17', HND: '-.24', FLEX: '.34', BOB: '.022', HIP: 'vec2(-.046,-.020)', ANK: 'vec2(-.136,-.016)', WHO: 2 }),
  raven: mac({ ...COM, SHX: '.045', SHY: '.026', WRX: '.270', WRZ: '.115', FEA: '.28', BEND: '.11', NECK: 'vec3(.0,.08,.19)', FLAP: '.62', HAND: '.40', DIH: '.05', HND: '-.07', FLEX: '.44', BOB: '.013', HIP: 'vec2(-.044,-.020)', ANK: 'vec2(-.134,-.015)', WHO: 3 }),
  dipper: mac({ ...COM, SHX: '.016', SHY: '.008', WRX: '.070', WRZ: '.034', FEA: '.08', BEND: '.12', NECK: 'vec3(.0,.02,.05)', FLAP: '.8', HAND: '.4', DIH: '.05', HND: '-.07', FLEX: '.5', BOB: '.002', HIP: 'vec2(-.018,-.004)', ANK: 'vec2(-.054,-.003)', WHO: 4 }) };
const F_BIRD = GLSL_LIFE + F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=.25,tl=0.;gWrap=.15;gRim=.35;
  bool sheer=id==5||id==6||id==7||id==9;float side=sheer?dot(n,V):R.y;bool under=side<0.;float t=q.x,x=q.y,ax=abs(R.z);
  if(id==5||id==6||id==7){
    vec4 z=noid(vec3(t*2.+q.w*7.,x*.35,q.w*3.),1.6,D);float w=id==6?.036:.032,sh=max(.045,.6*px/w),shaft=smoothstep(sh*1.6,sh*.6,abs(x))*min(1.,.05/sh);tl=.45;
#if WHO==0
    // old bald eagle: dark brown wings, white tail
    c=id==7?vec3(.84,.83,.79):mix(vec3(.070,.050,.037),vec3(.040,.029,.022),smoothstep(.3,.9,t));if(id!=7&&under)c=mix(c*1.5,vec3(.13,.11,.09),.3*(1.-smoothstep(.4,.8,t)));c=mix(c,c*1.8,shaft*.4);
#elif WHO==1
    // young: brown, mottled with dirty white under the wing and in the tail
    float mo=smoothstep(.42,.62,z.r+.25*z.g-.10*t);c=mix(vec3(.080,.056,.040),vec3(.045,.032,.024),smoothstep(.4,.95,t));c=mix(c,vec3(.50,.45,.37),mo*(under?.75:id==7?.6:.12)*smoothstep(.95,.6,t));c=mix(c,c*1.8,shaft*.4);
#elif WHO==2
    // glaucous-winged gull: grey above, white edge behind, tips hardly darker
    c=id==7?vec3(.84):under?mix(vec3(.80),vec3(.52,.53,.54),smoothstep(.4,.9,t)*(id==6?.7:.2)):mix(vec3(.36,.38,.40),id==6?vec3(.24,.25,.265):vec3(.86),smoothstep(id==6?.55:.80,id==6?.85:.86,t));if(id==6)c=mix(c,vec3(.85),smoothstep(.93,.96,t));tl=.65;
#elif WHO==3
    c=mix(vec3(.013,.013,.017),vec3(.024,.024,.034),z.r);gl=.62;tl=.08;
#else
    c=vec3(.055,.054,.054);
#endif
    c*=.80+.4*z.r;c*=1.-(under?.18:.34)*smoothstep(.1,1.,under?x:-x);float bb=sin((t*190.+abs(x)*9.)*3.);n=nrm(n+.05*bb*(1.-smoothstep(.0004,.0018,px))*V.yzx);gl=max(gl,.2);tl*=thin(x);
  }else if(id==4||id==9){
    vec3 f=id==9?vec3(t,x,h11(R.z*911.)):plume(vec2(M.x*(WHO==4?80.:26.)+3.,pow(q.y,.85)*6.2));if(id==9)under=q.w<.5;float k=1.-smoothstep(.004,.022,px);
#if WHO==0
    c=mix(vec3(.050,.035,.026),vec3(.125,.090,.062),smoothstep(.55,1.,f.x)*(.4+.6*f.z));if(under)c*=.8;
#elif WHO==1
    c=mix(vec3(.060,.042,.030),vec3(.16,.115,.075),smoothstep(.5,1.,f.x)*(.3+.7*f.z));if(under)c=mix(c,vec3(.58,.53,.45),step(.45,h11(f.z*77.))*.8);
#elif WHO==2
    c=under?vec3(.82):vec3(.37,.39,.41);
#elif WHO==3
    c=vec3(.016,.016,.021);gl=.38;
#else
    c=vec3(.060,.059,.060);
#endif
    c*=1.-(WHO==2?.10:.40)*smoothstep(.72,1.,f.x)*k;c*=.86+.28*f.z;if(id==4)n=roof(n,f,k*(WHO==2?.3:.8));else tl=.35;gRim=.4;
  }else if(id==3){
#if WHO==0
    c=mix(vec3(.72,.47,.075),vec3(.64,.38,.055),noi(M*9.,0.).r);c=mix(c,vec3(.35,.20,.03),smoothstep(.004,.0,abs(M.y-.002-.12*(M.z-.36)))*step(M.z,.41));gl=.62;
#elif WHO==1
    c=mix(vec3(.50,.36,.10),vec3(.050,.050,.056),smoothstep(.365,.390,M.z));gl=.55;
#elif WHO==2
    c=mix(vec3(.80,.55,.07),vec3(.70,.05,.02),smoothstep(.009,.005,length(vec2(M.z-.303,M.y-.004))));gl=.5;
#else
    c=vec3(.016,.016,.018);gl=.6;
#endif
  }else if(id==8){c=WHO<2?vec3(.72,.48,.05):WHO==2?vec3(.62,.28,.25):WHO==3?vec3(.02):vec3(.45,.36,.30);c*=.8+.4*noi(M*vec3(9.,30.,9.),0.).r;gl=.35;}
  else if(id==11){c=vec3(.018);gl=.7;}
  else if(id==2){
#if WHO<2
    float r=length(M.zy-vec2(.347,.043))/.0125;c=mix(vec3(.003),WHO==0?vec3(.62,.47,.13):vec3(.24,.14,.05),smoothstep(.44,.52,r));c=mix(c,vec3(.015),smoothstep(.76,.88,r));
#else
    c=vec3(.010);
#endif
    gl=.6;gWrap=gRim=0.;}
  else{
    float z=M.z,L0=WHO==4?.09:.5;float a=atan(M.y+.02,abs(M.x));vec4 w=noid(vec3(a*.55,M.x*2.,z*.8),1.7,D);vec3 f=plume(vec2(a*5.2+9.,(L0-z)*(WHO<2?26.:WHO==4?110.:34.))+(w.gb-.5));float k=1.-smoothstep(.003,.018,px);
#if WHO==0
    float hd=smoothstep(.198,.216,z+.020*(w.r-.5)-.022*f.x-.15*max(-M.y,0.)),tl0=smoothstep(-.20,-.215,z+.01*f.x);c=mix(vec3(.050,.036,.027),vec3(.105,.075,.052),f.z*.6+.4*smoothstep(.55,1.,f.x));c=mix(c,vec3(.78,.77,.73),max(hd,tl0));{vec2 e=vec2(z-.347,M.y-.043);c=mix(c,vec3(.17,.14,.09),hd*smoothstep(.021,.0135,length(e*vec2(.85,1.)))*.8);}c=mix(c,vec3(.42,.32,.12),smoothstep(.026,.014,length(vec2(z-.360,(M.y-.030)*1.4)))*.5);
#elif WHO==1
    c=mix(vec3(.060,.042,.030),vec3(.140,.098,.062),f.z*.6+.4*smoothstep(.5,1.,f.x));c=mix(c,vec3(.50,.44,.35),step(.62,f.z)*smoothstep(.05,-.03,M.y)*smoothstep(.22,.1,z)*.7);
#elif WHO==2
    c=mix(vec3(.86),vec3(.37,.39,.41),smoothstep(.010,.020,M.y)*smoothstep(.115,.10,z)*smoothstep(-.17,-.15,z));
#elif WHO==3
    c=mix(vec3(.013,.013,.017),vec3(.022,.021,.032),f.z);
#else
    c=mix(vec3(.058,.055,.055),vec3(.085,.070,.060),smoothstep(.025,.05,z));
#endif
    c*=1.-k*(WHO==2?.07:.28)*smoothstep(.66,1.,f.x);c*=(.84+.32*w.r)*(.90+.2*f.z);n=roof(n,f,k*(WHO==2?.12:.5));gWrap=.32;gl=WHO==3?.34:.08;
  }
  n=facing(n,V);if(sheer){n=nrm(n+V*.25);gRim=.4;}if(WHO==2)gWrap=.3;vec3 em=vec3(0); // white in the shade: less blue than sky and water make it
#if WHO==0||WHO==2
  if(c.b>.2){vec3 A=ambient(n);em=c*(dot(A,vec3(.35,.5,.15))-A)*.22*open(P);}
#endif
  o=vec4(shade(c,P,n,V,gl,tl,em),1);
}`;

// ---- flight. A Bird: { kind, scale, t0, t1, at(t, o3) place, hz beats a second, beat(t) 0..1, fold(t) 0..1, look(t, o4) -> x y z weight, seed, legs(t) 0..1.4, wind 0..1 }, or { sit: [x, y, z, yaw], rise: how upright }
const U = new Float64Array(7); // nose, back, pitch: handed over in a typed register, for a call that is not inlined boxes its doubles
function pose(Q, k) {
  const fx = U[0], fy = U[1], fz = U[2], ux = U[3], uy = U[4], uz = U[5], c = Math.cos(U[6]), s = Math.sin(U[6]), zx = fx * c + ux * s, zy = fy * c + uy * s, zz = fz * c + uz * s, yx = ux * c - fx * s, yy = uy * c - fy * s, yz = uz * c - fz * s, xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, t = xx + yy + zz;
  let x, y, z, w; if (t > 0) { const q = Math.sqrt(t + 1) * 2; w = q / 4; x = (yz - zy) / q; y = (zx - xz) / q; z = (xy - yx) / q; } else if (xx > yy && xx > zz) { const q = Math.sqrt(1 + xx - yy - zz) * 2; w = (yz - zy) / q; x = q / 4; y = (yx + xy) / q; z = (zx + xz) / q; } else if (yy > zz) { const q = Math.sqrt(1 + yy - xx - zz) * 2; w = (zx - xz) / q; x = (yx + xy) / q; y = q / 4; z = (zy + yz) / q; } else { const q = Math.sqrt(1 + zz - xx - yy) * 2; w = (xy - yx) / q; x = (zx + xz) / q; y = (zy + yz) / q; z = q / 4; }
  Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = w;
}
const P0 = [0, 0, 0], P1 = [0, 0, 0], P2 = [0, 0, 0], Q4 = [0, 0, 0, 0];
const HIPS = { eagle: [-.078, -.040, .215], young: [-.078, -.040, .215], gull: [-.046, -.020, .094], raven: [-.044, -.020, .094], dipper: [-.018, -.004, .038] }; // hip above and ahead of the middle, length of the leg
const LOD = [[1, 7], [.5, 17], [.22, 1e9]], KILO = { eagle: [1, .5, .24], young: [1, .5, .24], gull: [1, .5, .26], raven: [1, .55, .28], dipper: [1, .5, .3] };
export class Birds { // all birds of one kind; three models, the finer ones for the near
  constructor(ctx, kind, list, jobs) {
    this.ctx = ctx; this.kind = kind; this.list = list; this.all = new Float32Array(list.length * 16); this.objects = []; this.L = []; this.n = 0; const mat = ctx.mat({ vs: V_BIRD, fs: mirrored(F_BIRD), swarm: true, side: 'both', defs: DEF[kind], cast: true });
    for (let l = 0; l < 3; l++) { const buf = new InstancedInterleavedBuffer(new Float32Array(list.length * 16), 16), mesh = ctx.mesh(ctx.empty(), mat, ORD.SOLID); buf.setUsage(DynamicDrawUsage); mesh.visible = false; mesh.userData.mirror = true; this.objects.push(mesh); const o = { buf, mesh, n: 0 }; this.L.push(o);
      jobs.push(() => { const src = { eagle, young: eagle, gull: small('gull'), raven: small('raven'), dipper: small('dipper') }[kind](KILO[kind][l]), g = new InstancedBufferGeometry(); g.setIndex(src.index); for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); ['iA', 'iB', 'iC', 'iD'].forEach((a, i) => g.setAttribute(a, new InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0; g.boundingSphere = src.boundingSphere; mesh.geometry = g; o.ready = true; }); }
  }
  face(c) { const A = this.all, e = this.cam; for (const o of this.L) o.n = 0; for (let i = 0; i < this.n; i++) { const j = i * 16, x = A[j], y = A[j + 1], z = A[j + 2], s = A[j + 3]; if (c && !inFace(c, x, y, z, 1.25 * s)) continue; const d = Math.hypot(x - e[0], y - e[1], z - e[2]) / s; let l = 0; while (d > LOD[l][1]) l++; const o = this.L[l]; o.buf.array.set(A.subarray(j, j + 16), o.n++ * 16); }
    for (const o of this.L) { o.mesh.visible = o.n > 0 && !!o.ready; if (o.ready) o.mesh.geometry.instanceCount = o.n; if (o.n) o.buf.needsUpdate = true; } }
  // a bird that sits: body upright, wings folded, legs straight down, head turning now and then, or towards look(t, o4)
  seated(b, t, n) {
    const B = this.all, o = n * 16, [x, y, z, yaw] = b.sit, s = b.scale || 1, H = HIPS[this.kind], th = (b.rise ?? 1.08) + .03 * Math.sin(t * .7 + b.seed * 9), c = Math.cos(th), S = Math.sin(th), up = H[0] * c + H[1] * S, fw = -H[0] * S + H[1] * c, lq = Math.round(20 * (1 - th / 1.5)), leg = H[2] * (.75 + .0125 * lq), lo = [0, 0, 0, 0], sy = Math.sin(yaw), cy = Math.cos(yaw), bob = b.bob ? b.bob(t) : 0;
    B[o] = x - sy * fw * s; B[o + 1] = y + (leg - up) * s + bob; B[o + 2] = z - cy * fw * s; B[o + 3] = s; headed(B, o + 4, sy * c, S, cy * c, 0);
    let pi = -th * .92; const f = t * .45 + b.seed * 5, u = f - Math.floor(f), tu = (i) => .55 * Math.sin(i * 2.4 + b.seed * 11); let ya = mix(tu(Math.floor(f) - 1), tu(Math.floor(f)), ss(0, .16, u));
    if (b.look) { b.look(t, lo); if (lo[3] > 0) { const dx = lo[0] - x, dy = lo[1] - B[o + 1] - .35 * s, dz = lo[2] - z, A = Math.atan2(dx, dz) - yaw, w = cl(lo[3], 0, 1); ya = mix(ya, cl(A - Math.round(A / TAU) * TAU, -1.4, 1.4), w); pi = mix(pi, -th + Math.atan2(dy, Math.hypot(dx, dz)), w); } }
    B[o + 8] = b.seed * 7; B[o + 9] = 0; B[o + 10] = 1 + 2 * lq; B[o + 11] = 1; B[o + 12] = ya; B[o + 13] = cl(pi, -1.5, .8); B[o + 14] = 0; B[o + 15] = 0;
  }
  update(t, cam) {
    this.cam = cam; globalThis.filmParts?.add(this); const B = this.all, wd = this.ctx.water.windDir || [0, 0]; let n = 0;
    for (const b of this.list) {
      if (t < b.t0 || t > b.t1) continue; if (b.sit) { this.seated(b, t, n++); continue; } const h = b.h || .16, o = n * 16; b.at(t - h, P0); b.at(t, P1); b.at(t + h, P2); const w = (b.wind ?? 1) * 5;
      let vx = (P2[0] - P0[0]) / (2 * h) - wd[0] * w, vy = (P2[1] - P0[1]) / (2 * h), vz = (P2[2] - P0[2]) / (2 * h) - wd[1] * w; const v = hyp3(vx, vy, vz) + 1e-6; vx /= v; vy /= v; vz /= v;
      let fx = (P2[0] + P0[0] - 2 * P1[0]) / (h * h), fy = Math.max(1.5, (P2[1] + P0[1] - 2 * P1[1]) / (h * h) + G), fz = (P2[2] + P0[2] - 2 * P1[2]) / (h * h); const al = fx * vx + fy * vy + fz * vz; fx -= vx * al; fy -= vy * al; fz -= vz * al; let l = hyp3(fx, fy, fz) + 1e-6; const load = cl(l / G, .2, 2.4); fx /= l; fy /= l; fz /= l;
      const r = b.roll ? b.roll(t) : .03 * Math.sin(t * 1.9 + b.seed); if (r) { const rx = fy * vz - fz * vy, ry = fz * vx - fx * vz, rz = fx * vy - fy * vx, c = Math.cos(r), s = Math.sin(r); fx = fx * c + rx * s; fy = fy * c + ry * s; fz = fz * c + rz * s; }
      const am = b.beat ? cl(b.beat(t), 0, 1) : 0, ph = t * TAU * b.hz + b.seed * 7; B[o] = P1[0]; B[o + 1] = P1[1]; B[o + 2] = P1[2]; B[o + 3] = b.scale || 1; U[0] = vx; U[1] = vy; U[2] = vz; U[3] = fx; U[4] = fy; U[5] = fz; U[6] = (b.nose ? b.nose(t) : 0) + .04 + .05 * (load - 1); pose(B, o + 4);
      B[o + 8] = ph % TAU; B[o + 9] = am; B[o + 10] = (b.fold ? cl(b.fold(t), 0, 1) : .08 + .05 * Math.sin(t * .7 + b.seed)) + 2 * Math.round(20 * (b.legs ? b.legs(t) : 0)); B[o + 11] = load + .10 * Math.sin(t * 2.3 + b.seed);
      let yaw = 0, pit = 0; if (b.look) { b.look(t, Q4); const dx = Q4[0] - P1[0], dy = Q4[1] - P1[1], dz = Q4[2] - P1[2], xx = fy * vz - fz * vy, xy = fz * vx - fx * vz, xz = fx * vy - fy * vx, X = dx * xx + dy * xy + dz * xz, Y = dx * fx + dy * fy + dz * fz, Z = dx * vx + dy * vy + dz * vz; yaw = cl(Math.atan2(X, Z), -(b.turn || 1.3), b.turn || 1.3) * Q4[3]; pit = cl(Math.atan2(Y, hyp2(X, Z)), -.8, .6) * Q4[3]; }
      B[o + 12] = yaw; B[o + 13] = pit; B[o + 14] = b.level ? cl(-Math.atan2(fy * vz - fz * vy > 9 ? 0 : (fz * vx - fx * vz), Math.max(fy, .1)) * -.6, -.7, .7) * Math.cos(yaw) : 0; B[o + 15] = .25 * Math.sin(t * 1.3 + b.seed) * .3; n++;
    }
    this.n = n; this.face(null);
  }
}

// ---- great blue heron: an S of a neck that can shoot forward, stilts for legs. iC = step phase, stride 0..1, neck 0 drawn in .. 1 stretched, seed   iD = yaw and pitch of the head, water height, seed
const V_HERON = /*glsl*/`out vec3 P,N,M;out vec4 q;
void turn(inout vec2 a,float w){float c=cos(w),s=sin(w);a=vec2(c*a.x-s*a.y,s*a.x+c*a.y);}
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;M=p;
  if(id==1||id==3||id==2||id==9){ // neck and head on a curve of four points
    float u=part.w,k=iC.z;vec3 a=vec3(0.,.86,.20),b=mix(vec3(0.,.98,.46),vec3(0.,1.00,.50),k),c=mix(vec3(0.,1.20,.02),vec3(0.,1.22,.42),k),d=mix(vec3(0.,1.24,.24),vec3(0.,1.16,.86),k);
    float v=1.-u;vec3 C=a*v*v*v+3.*b*v*v*u+3.*c*v*u*u+d*u*u*u,T=nrm(3.*v*v*(b-a)+6.*v*u*(c-b)+3.*u*u*(d-c));
    if(id==1){vec3 Y=vec3(0.,T.z,-T.y);p=C+vec3(p.x,0,0)+Y*p.y;n=nrm(vec3(n.x,0,0)+Y*n.y+T*n.z);}
    else{if(id==9){float d=max(.02-p.z,0.);p.x+=.03*d*sin(uTime*1.7+p.x*90.);}turn(p.yz,-iD.y);turn(n.yz,-iD.y);turn(p.zx,iD.x);turn(n.zx,iD.x);p+=d;}
  }else if(id==8){float s=p.x<0.?0.:3.1416,w=iC.x+s,lift=max(sin(w),0.)*iC.y,sw=cos(w)*iC.y*.30;float h=sat((.66-p.y)/.66);p.z+=sw*h*.9+.10*lift*(1.-abs(2.*h-1.));p.y+=lift*.16*h*h;}
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F_HERON = /*glsl*/`in vec3 P,N,M;in vec4 q;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),gl=.12;vec4 a=noid(M*vec3(1.,1.,.4),6.,D),b=noid(M*vec3(3.,3.,.6),9.,D);
  if(id==0){float st=noid(M*vec3(9.,14.,1.3),9.,D).r;c=mix(vec3(.13,.165,.21),vec3(.27,.31,.36),st*.7+.3*a.r);c=mix(c,vec3(.022,.026,.034),smoothstep(.080,.020,length((vec3(abs(M.x),M.yz)-vec3(.085,.880,.205))*vec3(.6,1.5,.85))+.03*(st-.5))*.85);c=mix(c,vec3(.050,.055,.065),smoothstep(-.30,-.42,M.z)*.8);c=mix(c,vec3(.62,.62,.60),smoothstep(-.55,-.9,n.y)*.5);c*=.75+.5*b.r;gWrap=.25;}
  else if(id==1){c=mix(vec3(.36,.35,.36),vec3(.48,.45,.43),a.g);c=mix(c,vec3(.78,.76,.72),smoothstep(.2,.9,-q.y));c=mix(c,vec3(.035,.035,.042),smoothstep(.45,.75,-q.y)*smoothstep(.98,.85,-q.y)*smoothstep(.45,.6,noi(vec3(M.x*60.,q.x*16.,2.),0.).r)*smoothstep(1.,.85,q.x));c*=.8+.4*b.r;gWrap=.25;}
  else if(id==9)c=vec3(.018,.021,.030);
  else if(id==10)c=mix(vec3(.26,.30,.35),vec3(.55,.56,.56),q.x*.7+.3*b.r);
  else if(id==2){float e=length(vec2(M.z-.055,M.y-.014));c=M.y>.022?(abs(M.x)<.012&&M.y>.030?vec3(.80):vec3(.03,.035,.05)):vec3(.80,.79,.75);if(e<.0085)c=vec3(.75,.55,.05);if(e<.0045)c=vec3(.004);gl=.3;}
  else if(id==3){c=mix(vec3(.62,.42,.08),vec3(.20,.17,.11),smoothstep(.0,.012,M.y));gl=.45;}
  else c=vec3(.16,.13,.085);
  o=vec4(shade(c,P,n,V,gl,.05,vec3(0)),1);}`;
export function heron(ctx, N, jobs) {
  const s = ctx.swarm({ n: N, radius: 1, dist: [60], mat: ctx.mat({ vs: V_HERON, fs: mirrored(F_HERON), swarm: true, cast: true }) }); s.A.fill(0); mark(s);
  jobs.push(() => { const P = [loft({ len: 1.0, id: 0, seg: [36, 20], nose: .1, tail: .08, keys: [[0, .035, .92, .80], [.1, .075, .94, .73], [.25, .115, .945, .69], [.45, .115, .92, .68], [.65, .085, .86, .68], [.82, .050, .79, .67], [1, .020, .71, .65]] }), tube({ id: 1, seg: [40, 10], flex: 1, pts: [[0, 0, 0, .062], [0, 0, .12, .038], [0, 0, .3, .028], [0, 0, .5, .025], [0, 0, .8, .026], [0, 0, 1, .030]] }),
    loft({ len: .34, id: 2, from: .10, to: .60, nose: .2, tail: .1, seg: [14, 12], keys: [[.1, .012, .024, -.004], [.22, .022, .036, -.018], [.38, .027, .040, -.026], [.6, .020, .030, -.022]] }), loft({ len: .34, id: 3, from: -.12, to: .16, nose: .03, tail: .02, seg: [12, 8], keys: [[-.12, .001, .006, .004], [0, .007, .013, .000], [.16, .013, .022, -.006]] })];
    // two long black plumes behind the eye, loose plumes over the breast and the back
    for (const s of [1, -1]) P.push(tube({ id: 9, seg: [9, 4], pts: [[s * .016, .026, .035, .005], [s * .017, .030, -.02, .006], [s * .013, .022, -.09, .0035], [s * .010, .004, -.17, .0008]] }));
    for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1, r = Math.sin(i * 5.1) * .5 + .5; P.push(tube({ id: 10, seg: [5, 3], pts: [[u * .040, .83 - .02 * r, .205 - .02 * u * u, .008], [u * .050, .75, .225 - .03 * u * u, .006], [u * .046, .64 - .05 * r, .195 + .02 * r, .001]] }), tube({ id: 10, seg: [5, 3], pts: [[u * .06, .930 - .035 * u * u, .04 - .06 * r, .008], [u * .075, .866 - .035 * u * u, -.16, .008], [u * .062, .760 - .03 * r, -.38 - .05 * r, .001]] })); }
    for (const m of [0, 1]) for (const f of [[[.045, .72, -.06, .020], [.048, .60, -.04, .012], [.048, .42, -.075, .0095], [.048, .38, -.07, .0105], [.048, .20, -.03, .0070], [.048, .012, 0, .0072]], [[.048, .010, 0, .006], [.030, .008, .07, .005], [.018, .004, .13, .002]], [[.048, .010, 0, .006], [.050, .008, .08, .005], [.050, .004, .15, .002]], [[.048, .010, 0, .006], [.070, .008, .06, .005], [.085, .004, .12, .002]], [[.048, .010, 0, .006], [.048, .006, -.07, .002]]]) P.push(tube({ id: 8, seg: [f.length * 3, 6], pts: f.map((p) => [m ? -p[0] : p[0], p[1], p[2], p[3]]) }));
    for (const i of [2, 3, 4, 5]) for (let v = 0; v < P[i].q.length; v += 4) P[i].q[v + 3] = 1;
    s.setGeo([merge(P)]); }); return s;
}
