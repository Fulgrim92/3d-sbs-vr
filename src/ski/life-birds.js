// Birds of The Descent: golden eagle, snowy owl, whooper swans, snow pigeons.
//
// The feather-by-feather wings, the table-driven builder and the rig (feather, wrist, elbow, shoulder; folding; bending under load) are those of peak/birds.js, which stays as it is.
// New: four other species, and flight as a function of time alone: a Bird is given its place P(t); heading comes from the path through the air (wind taken off),
// bank and load from its acceleration, tan(bank) = sideways / (g + upwards), so that it leans into every turn as much as it must.
//   iC = beat phase, beat strength, fold 0..1, load     iD = head yaw, pitch, roll, tail steering (owl, eagle) or legs out 0..1 (pigeon, swan)
//
// Sources. Golden eagle: span 1.8 to 2.3 m, length .7 to .95 m; snowy owl: span 1.3 to 1.6 m, length .55 to .65 m; whooper swan: span 2.1 to 2.4 m, length 1.45 m, about 3 to 4 beats a second;
// snow pigeon: length .35 m (all from the usual handbooks). Beats: Pennycuick 1996. Colours and everything else by eye: estimates.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, DynamicDrawUsage } from 'three';
import { ORD } from '../ocean/core.js';
import { seen } from './life-pack.js';
import { loft, ball, tube, n as num, smooth } from '../ocean/mesh.js';
import { BODY, EYE, BILL, LEG, mix, finish, wing, tail, legs, mac, V_BIRD, F_PLUME } from '../ocean/bird.js';

const G = 9.81, TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sat = (x) => cl(x, 0, 1), ss = smooth;

// ---- building
const hyp2 = (a, b) => Math.sqrt(a * a + b * b), hyp3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c); // Math.hypot boxes its arguments: garbage in every frame

const K6 = (L, K) => K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], r[4] ?? 2, r[5] ?? .5]);
const E = { // golden eagle: the hand slimmer than the arm, the arm bulging behind and drawn in at the body, a longer tail and a smaller head than those of the bald eagle
  wing: { x: [.055, .49, .70], y: .044, thick: .046, nS: 17, nP: 10, nC: 17, covL: .140, covW: .026, secW: .034, priW: .038, slot: [.28, .50], alu: .13, le: (x) => .130 + .062 * ss(.07, .46, x) - .050 * ss(.50, .72, x), arm: (x) => .235 - .050 * ss(.1, .42, x) - .130 * ss(.42, .70, x),
    secL: (u) => .395 + .062 * Math.sin(Math.min(1, .12 + u) * 2.6), priA: (g) => .13 + 1.23 * Math.pow(g, .78), priL: (g) => .385 + .165 * Math.pow(Math.sin(Math.min(1, g / .74) * Math.PI / 2), 1.2) - .130 * ss(.74, 1, g) },
  tail: { r: .036, y: .010, z: -.215, w: .036, fan: .31, tip: .86, L: (m) => .345 - .030 * m * m } };
export function eagle(k) {
  const L = .92, P = [loft({ len: L, id: BODY, from: .5 - .372 / L, to: .5 + .30 / L, nose: .05, tail: .06, crowd: .2, seg: [num(46, k, 9), num(24, k, 6)], keys: K6(L, [[.372, .012, .042, .008], [.357, .0255, .055, -.005], [.332, .0350, .065, -.015], [.302, .0400, .069, -.024], [.27, .044, .067, -.034], [.23, .057, .067, -.052], [.18, .079, .075, -.083], [.11, .097, .083, -.108], [.03, .101, .085, -.118], [-.06, .093, .077, -.108], [-.15, .071, .059, -.082], [-.23, .043, .037, -.048], [-.30, .020, .020, -.022]]) })];
  P.push(loft({ len: L, id: BILL, from: .5 - .417 / L, to: .5 - .352 / L, nose: .1, tail: .02, seg: [num(16, k, 4), num(12, k, 5)], keys: K6(L, [[.417, .0030, .002, -.018], [.411, .0060, .019, -.019], [.398, .0092, .032, -.004], [.380, .0124, .040, .003], [.352, .0165, .0445, .002]]) }));
  if (k > .5) for (const s of [1, -1]) { P.push(ball({ r: .0120, sub: 2, id: EYE, at: [s * .0292, .040, .334], squash: [.55, 1, 1] })); P.push(tube({ id: BODY, seg: [6, 6], pts: [[s * .022, .050, .358, .0010], [s * .0320, .0520, .338, .0046], [s * .0335, .049, .306, .002]] })); }
  if (k > .3) legs(P, .042, -.078, -.040, .195, .0098, .064, 1, .86, 3.2);
  tail(E.tail, k, P); wing(E.wing, k, P); return finish(P);
}
const O_ = { // snowy owl: broad round wings, short tail, a face like a dish
  wing: { x: [.052, .34, .50], y: .030, thick: .036, nS: 13, nP: 10, nC: 13, slot: [.5, .62], alu: .09, covL: .085, covW: .022, secW: .027, priW: .029, le: (x) => .085 + .055 * ss(.06, .32, x) - .050 * ss(.36, .51, x), arm: (x) => .140 - .03 * ss(.1, .3, x) - .085 * ss(.3, .50, x),
    secL: (u) => .245 - .018 * ss(.3, 0, u), priA: (g) => .12 + 1.20 * Math.pow(g, .80), priL: (g) => .215 + .150 * Math.pow(Math.sin(Math.min(1, g / .76) * Math.PI / 2), 1.2) - .085 * ss(.74, 1, g) },
  tail: { r: .030, y: .006, z: -.165, w: .026, fan: .26, tip: .80, L: (m) => .205 - .03 * m * m } };
export function owl(k) {
  const L = .60, P = [loft({ len: L, id: BODY, from: .5 - .232 / L, to: .5 + .22 / L, nose: .16, tail: .08, crowd: .1, seg: [num(44, k, 9), num(28, k, 6)], keys: K6(L, [[.232, .058, .076, -.030], [.222, .066, .084, -.040], [.200, .073, .090, -.046], [.165, .075, .090, -.048], [.130, .073, .080, -.056], [.09, .080, .068, -.076], [.03, .090, .066, -.092], [-.05, .084, .058, -.084], [-.13, .058, .040, -.054], [-.22, .022, .016, -.018]]) })];
  P.push(tube({ id: BILL, seg: [7, 7], pts: [[0, .022, .224, .0085], [0, .013, .236, .0066], [0, .002, .238, .0016]] }));
  if (k > .5) { for (const s of [1, -1]) P.push(ball({ r: .0155, sub: 2, id: EYE, at: [s * .031, .034, .2195], squash: [1, 1, .55] })); for (const s of [1, -1]) { P.push(loft({ len: L, id: BODY, from: .5 + .04 / L, to: .5 + .19 / L, nose: .3, tail: .3, seg: [8, 9], keys: [[.04, .020, -.060, -.100], [.12, .022, -.050, -.090], [.19, .016, -.038, -.066]].map((r) => [.5 + r[0] / L, r[1], r[2], r[3]]) })); const o = P[P.length - 1].p; for (let v = 0; v < o.length; v += 3) o[v] += s * .032; } }
  tail(O_.tail, k, P); wing(O_.wing, k, P); return finish(P);
}
const S_ = { // whooper swan
  wing: { x: [.085, .60, .90], y: .055, thick: .060, nS: 20, nP: 10, nC: 18, slot: [.6, .62], alu: .12, covL: .110, covW: .026, secW: .031, priW: .036, le: (x) => .165 + .075 * ss(.10, .58, x) - .105 * ss(.60, .92, x), arm: (x) => .205 - .055 * ss(.1, .5, x) - .125 * ss(.52, .90, x),
    secL: (u) => .335 - .02 * u, priA: (g) => .16 + 1.14 * Math.pow(g, .74), priL: (g) => .300 + .165 * Math.pow(Math.sin(Math.min(1, g / .84) * Math.PI / 2), 1.2) - .10 * ss(.82, 1, g) },
  tail: { n: 12, r: .040, y: .020, z: -.35, w: .026, fan: .24, tip: .70, L: (m) => .165 - .05 * m } };
export function swan(k) {
  const L = 1.56, P = [loft({ len: L, id: BODY, from: .5 - .845 / L, to: .5 + .44 / L, nose: .02, tail: .05, seg: [num(70, k, 14), num(22, k, 7)], keys: K6(L, [[.845, .018, .070, .032], [.825, .028, .082, .022], [.795, .034, .088, .016], [.760, .035, .085, .010], [.725, .031, .070, .004], [.68, .029, .056, -.004], [.55, .031, .044, -.018], [.42, .040, .040, -.036], [.32, .066, .050, -.070], [.22, .108, .074, -.112], [.08, .138, .092, -.142], [-.06, .138, .092, -.140], [-.20, .110, .076, -.110], [-.32, .070, .052, -.064], [-.44, .028, .026, -.012]]) })];
  P.push(loft({ len: L, id: BILL, from: .5 - .945 / L, to: .5 - .818 / L, nose: .12, tail: .02, seg: [num(16, k, 5), num(12, k, 6)], keys: K6(L, [[.945, .013, .030, .016], [.93, .0165, .036, .014], [.90, .0165, .044, .016], [.86, .0190, .064, .018], [.818, .0240, .080, .022]]) }));
  if (k > .5) for (const s of [1, -1]) P.push(ball({ r: .0072, sub: 2, id: EYE, at: [s * .0315, .058, .800], squash: [.6, 1, 1] }));
  for (const s of [1, -1]) P.push(tube({ id: LEG, seg: [3, 5], pts: [[s * .05, -.070, -.24, .013], [s * .05, -.060, -.34, .010], [s * .05, -.058, -.42, .010]] }), tube({ id: LEG, seg: [4, 5], pts: [[s * .05, -.058, -.42, .012], [s * .052, -.060, -.48, .026], [s * .052, -.060, -.55, .020], [s * .052, -.060, -.58, .006]] }));
  tail(S_.tail, k, P); wing(S_.wing, k, P); return finish(P);
}
const C = { // snow pigeon, on the frame of the chough of peak/birds.js: a plumper body and a shorter, broader tail
  wing: { res: .62, x: [.018, .150, .225], y: .014, thick: .016, nS: 9, nP: 10, nC: 0, covL: .04, covW: .012, secW: .0135, priW: .0125,
    le: (x) => .040 + .022 * ss(.03, .15, x) - .020 * ss(.155, .23, x), arm: (x) => .066 - .012 * ss(.06, .14, x) - .042 * ss(.13, .225, x), secL: (u) => .140 - .004 * u, point: [.318, -.022, .008] },
  tail: { n: 8, r: .010, y: .004, z: -.075, w: .0145, fan: .20, tip: .84, L: (m) => .150 - .018 * m * m }
};
export function pigeon(k) {
  const L = .37, K = [[.130, .006, .024, .012], [.118, .0135, .031, .003], [.100, .0175, .034, -.003], [.080, .0185, .030, -.010], [.055, .026, .028, -.024], [.020, .034, .031, -.036], [-.020, .033, .028, -.037], [-.060, .023, .018, -.025], [-.095, .010, .008, -.008]], low = k < .3;
  const P = [loft({ len: L, id: BODY, from: .5 - .130 / L, to: .5 + .095 / L, nose: .05, tail: .08, crowd: .1, seg: [num(18, k, 6), num(10, k, low ? 4 : 5)], keys: K.map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) })];
  if (!low) P.push(loft({ len: L, id: BILL, from: .5 - .160 / L, to: .5 - .124 / L, nose: .2, tail: .02, seg: [num(5, k, 2), num(6, k, 3)], keys: [[.160, .001, .010, .006], [.150, .0035, .018, .009], [.137, .005, .0225, .0105], [.124, .0065, .025, .011]].map((r) => [.5 - r[0] / L, r[1], r[2], r[3], 2, .5]) }));
  if (k > .6) for (const s of [1, -1]) P.push(ball({ r: .0040, sub: 1, id: EYE, at: [s * .0148, .0195, .112], squash: [.6, 1, 1] }));
  if (!low) for (const s of [1, -1]) { const x = s * .014, S = k > .6 ? 4 : 3; P.push(tube({ id: LEG, seg: [3, S], end: 'open', pts: [[x, -.022, -.018, .0075], [x, -.044, -.026, .0036], [x, -.056, -.018, .0026], [x, -.100, -.012, .0026]] }));
    if (k > .6) for (const [dx, dz] of [[-.009, .026], [0, .031], [.009, .026], [0, -.018]]) P.push(tube({ id: LEG, seg: [2, 3], pts: [[x, -.099, -.012, .0026], [x + dx * .5, -.0985, -.012 + dz * .5, .0024], [x + dx, -.101, -.012 + dz, .0010]] })); }
  tail(C.tail, k, P); wing(C.wing, k, P); return finish(P);
}

export const DEF = {
  eagle: mac({ SHX: '.068', SHY: '.042', WRX: '.50', WRZ: '.175', FEA: '.5', BEND: '.16', NECK: 'vec3(.0,.16,.31)', FLAP: '.56', HAND: '.36', DIH: '.10', HND: '-.02', FLEX: '.42', BOB: '.036', HIP: 'vec2(-.078,-.040)', ANK: 'vec2(-.273,-.030)', TWIST: 'D.w*s*.13', SPREAD: '(.34*(load-1.)-.38*C.z)', STEER: 'D.w*.55', WHO: 0 }),
  owl: mac({ SHX: '.060', SHY: '.030', WRX: '.34', WRZ: '.115', FEA: '.33', BEND: '.13', NECK: 'vec3(.01,.085,.165)', FLAP: '.62', HAND: '.40', DIH: '.08', HND: '-.07', FLEX: '.36', BOB: '.030', TWIST: 'D.w*s*.13', SPREAD: '(.4*(load-1.)-.35*C.z)', STEER: 'D.w*.5', WHO: 1 }),
  swan: mac({ SHX: '.10', SHY: '.055', WRX: '.60', WRZ: '.195', FEA: '.5', BEND: '.10', NECK: 'vec3(.0,.30,.74)', FLAP: '.60', HAND: '.42', DIH: '.07', HND: '-.11', FLEX: '.30', BOB: '.030', TWIST: '0.', SPREAD: '(.3*(load-1.)-.2*C.z)', STEER: '0.', WHO: 2 }),
  pigeon: mac({ SHX: '.022', SHY: '.014', WRX: '.150', WRZ: '.052', FEA: '.2', BEND: '.18', NECK: 'vec3(.004,.05,.10)', FLAP: '.85', HAND: '.5', DIH: '.07', HND: '-.07', FLEX: '.5', BOB: '.006', TWIST: '0.', SPREAD: '(.55*(load-.8)*(1.-C.z)-.6*C.z)', STEER: 'D.z*.25', LEGS: '0.', WHO: 3 }) };
const F_BIRD = F_PLUME + /*glsl*/`
void main(){
  vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),px=pix(D),gl=.25,tl=0.,W=0.;gWrap=.15;
  bool sheer=id==5||id==6||id==7||id==9;float side=sheer?dot(n,V):R.y;bool under=side<0.;float t=q.x,x=q.y;
  if(id==5||id==6||id==7){
    vec4 z=noid(vec3(t*2.+q.w*7.,x*.35,q.w*3.),1.6,D);float w=id==6?.036:.032,sh=max(.045,.6*px/w),shaft=smoothstep(sh*1.6,sh*.6,abs(x))*min(1.,.05/sh),row=abs(rt3(R.z)),bar;
#if WHO==0
    // golden eagle: dark brown, grey marbling towards the roots, a dark band at the end; below paler with fine bars
    bar=smoothstep(.45,.75,sin(t*(id==7?34.:44.)+z.r*3.+x*.8)*.5+.5);c=mix(vec3(.105,.082,.062),vec3(.050,.036,.026),bar*.75);
    c=mix(c,vec3(.034,.024,.018),smoothstep(id==6?.42:.62,id==6?.62:.78,t));c=mix(c,vec3(.20,.165,.13),(1.-bar)*smoothstep(.62,.15,t)*(under?.75:.35));if(under)c=mix(c*1.35,vec3(.12,.10,.082),.25*(1.-smoothstep(.5,.8,t)));
    c=mix(c,vec3(.30,.23,.15),shaft*.55);
#elif WHO==1
    // a female: broken dark bars on every feather but those of the face
    bar=smoothstep(.62,.84,sin(t*27.+q.w*5.+x*x*.9)*.5+.5)*smoothstep(1.02,.62,abs(x))*(under?.62:.95)*smoothstep(.02,.2,t);c=mix(vec3(.84,.83,.81),vec3(.115,.092,.078),bar*.9);
#elif WHO==2
    c=mix(vec3(.86,.855,.84),vec3(.80,.79,.77),smoothstep(.6,1.,abs(x)));
#else
    c=id==7?mix(vec3(.035,.035,.040),vec3(.80,.79,.77),smoothstep(.26,.32,t)*smoothstep(.72,.66,t)):under?mix(vec3(.80,.79,.77),vec3(.36,.35,.35),smoothstep(.55,.95,t)):mix(vec3(.40,.375,.355),vec3(.15,.135,.13),smoothstep(.35,.9,t)*(id==6?1.:.7));
#endif
    c*=.80+.4*z.r;c*=1.-(under?.18:.34)*smoothstep(.1,1.,under?x:-x);float bb=sin((t*190.+abs(x)*9.)*3.);n=nrm(n+.05*bb*(1.-smoothstep(.0004,.0018,px))*V.yzx);tl=.6*thin(x);gl=.2;W=1.;
  }else if(id==4||id==9){
    vec3 f=id==9?vec3(t,x,h11(R.z*911.)):plume(vec2(M.x*26.+3.,pow(q.y,.85)*6.2));if(id==9)under=q.w<.5;float k=1.-smoothstep(.004,.022,px);
#if WHO==0
    c=mix(vec3(.075,.052,.036),vec3(.16,.112,.070),smoothstep(.45,1.,f.x)*(.4+.6*f.z));if(!under)c=mix(c,vec3(.34,.25,.15),smoothstep(.35,.62,h11(f.z*77.))*smoothstep(.55,1.,f.x)*smoothstep(.0,.35,q.y)*(id==4?.6:.35));else c=mix(c,vec3(.13,.082,.05),.5);
#elif WHO==1
    c=mix(vec3(.85,.84,.82),vec3(.14,.12,.11),smoothstep(.55,.68,f.x)*smoothstep(.98,.86,f.x)*step(.25,f.z)*(under?.38:.88));
#elif WHO==2
    c=vec3(.87,.865,.85);
#else
    c=under?vec3(.80,.79,.78):mix(vec3(.42,.395,.375),vec3(.52,.50,.48),f.z);
#endif
    c*=1.-(WHO==2?.10:WHO==1?.12:.40)*smoothstep(.72,1.,f.x)*k;c*=.86+.28*f.z;if(id==4)n=roof(n,f,k*(WHO==2?.22:WHO==1?.5:.8));else tl=.35;gRim=.5;W=1.;
  }else if(id==3){
#if WHO==0
    c=mix(vec3(.56,.40,.080),mix(vec3(.16,.165,.18),vec3(.030,.030,.036),smoothstep(.378,.400,M.z)),smoothstep(.366,.372,M.z));c=mix(c,vec3(.50,.35,.07),smoothstep(.004,.0,abs(M.y-.004-.12*(M.z-.36)))*step(M.z,.376));gl=.5;
#elif WHO==2
    c=mix(vec3(.72,.51,.075),vec3(.020,.019,.019),smoothstep(.895,.880,M.z+.55*(M.y-.03)*-1.)<.5?1.:0.);gl=.55;
#else
    c=vec3(.03);gl=.5;
#endif
  }else if(id==8){c=WHO==0?vec3(.62,.44,.07):WHO==2?vec3(.022):vec3(.45,.07,.04);gl=.3;}
  else if(id==2){
#if WHO==0
    float r=length(M.zy-vec2(.334,.040))/.0120;c=mix(vec3(.004),vec3(.50,.25,.05),smoothstep(.42,.50,r));c=mix(c,vec3(.02),smoothstep(.74,.84,r));
#elif WHO==1
    float r=length(vec2(abs(M.x)-.031,M.y-.034))/.0155;c=mix(vec3(.004),vec3(.90,.62,.03),smoothstep(.40,.47,r));c=mix(c,vec3(.01),smoothstep(.80,.90,r));
#else
    c=vec3(.010);
#endif
    gl=.6;gWrap=gRim=0.;}
  else{
    float z=M.z,L0=WHO==3?.18:.5;float a=atan(M.y+.02,abs(M.x));vec4 w=noid(vec3(a*.55,M.x*2.,z*.8),1.7,D);vec3 f=plume(vec2(a*(WHO==0?5.2:WHO==3?5.:6.)+9.,(L0-z)*(WHO==0?26.:WHO==1?30.:WHO==2?20.:62.))+(w.gb-.5));float k=1.-smoothstep(.003,.018,px);
#if WHO==0
    float nape=smoothstep(.19,.27,z)*smoothstep(.0,.050,M.y+(w.r-.5)*.04+.10*smoothstep(.30,.24,z))*mix(1.,.45,smoothstep(.31,.345,z));c=mix(vec3(.058,.041,.031),vec3(.102,.073,.051),f.z*.7+.3*smoothstep(.5,1.,f.x));c=mix(c,vec3(.44,.275,.120)*(.55+.6*smoothstep(.2,.9,f.x)),nape*.92);
    c=mix(c,vec3(.030,.022,.018),smoothstep(.034,.014,length(vec2(z-.340,(M.y-.038)*1.4)))*.75);c=mix(c,vec3(.24,.165,.095),smoothstep(-.09,-.13,M.y)*.4);
#elif WHO==1
    c=mix(vec3(.86,.85,.83),vec3(.15,.13,.12),smoothstep(.62,.74,f.x)*smoothstep(.99,.90,f.x)*smoothstep(.95,.45,abs(f.y))*step(.28,f.z)*mix(.72,.88,smoothstep(-.05,.0,M.y))*smoothstep(.175,.12,z-.06*step(.05,M.y)));
    vec2 e=vec2(abs(M.x)-.031,M.y-.034);float r=length(e);if(z>.17){c=mix(c,vec3(.80,.78,.75),.5);c*=1.-.35*smoothstep(.030,.018,r);c*=1.-.22*smoothstep(.008,.0,abs(length(e*vec2(1.,.85)-vec2(.008,-.004))-.050));}
#elif WHO==2
    c=vec3(.87,.865,.85);c=mix(c,vec3(.78,.62,.36),smoothstep(.62,.80,z)*.22);
#else
    c=z>.055+.012*sin(a*2.)?vec3(.045,.047,.055):M.y>-.004?vec3(.43,.40,.38):vec3(.82,.81,.80);if(M.y>0.&&z<-.045)c=vec3(.80,.79,.78);if(z>.03&&z<.055)c=vec3(.84,.83,.82);
#endif
    c*=1.-k*(WHO==2?.07:WHO==1?.10:.28)*smoothstep(.66,1.,f.x);c*=(.84+.32*w.r)*(.90+.2*f.z);n=roof(n,f,k*(WHO==2?.12:WHO==1?.2:.5));gWrap=.32;gl=.08;
  }
#if WHO==1
  if(id!=2&&id!=8&&id!=9)c*=vec3(1.12,1.15,1.22); // white in the shade of the wood: snow and sky light it from all sides
#endif
  n=facing(n,V);if(sheer){n=nrm(n+V*.25);gRim=.5;}
#if WHO>0
  if(W>0.){gWrap=.3;}
#endif
  o=vec4(shade(c,P,n,V,gl,tl,vec3(0)),1);
}`.replace(',row=abs(rt3(R.z))', '');

// ---- flight. A Bird: { kind, scale, t0, t1, at(t, o3) place, hz beats a second, beat(t) 0..1, fold(t) 0..1, look(t, o4) -> x y z weight, seed, legs(t), wind 0..1 }
const U = new Float64Array(7); // nose, back, pitch: handed over in a typed register, for a call that is not inlined boxes its doubles
function pose(Q, k) {
  const fx = U[0], fy = U[1], fz = U[2], ux = U[3], uy = U[4], uz = U[5], c = Math.cos(U[6]), s = Math.sin(U[6]), zx = fx * c + ux * s, zy = fy * c + uy * s, zz = fz * c + uz * s, yx = ux * c - fx * s, yy = uy * c - fy * s, yz = uz * c - fz * s, xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx, t = xx + yy + zz;
  let x, y, z, w; if (t > 0) { const q = Math.sqrt(t + 1) * 2; w = q / 4; x = (yz - zy) / q; y = (zx - xz) / q; z = (xy - yx) / q; } else if (xx > yy && xx > zz) { const q = Math.sqrt(1 + xx - yy - zz) * 2; w = (yz - zy) / q; x = q / 4; y = (yx + xy) / q; z = (zx + xz) / q; } else if (yy > zz) { const q = Math.sqrt(1 + yy - xx - zz) * 2; w = (zx - xz) / q; x = (yx + xy) / q; y = q / 4; z = (zy + yz) / q; } else { const q = Math.sqrt(1 + zz - xx - yy) * 2; w = (xy - yx) / q; x = (zx + xz) / q; y = (zy + yz) / q; z = q / 4; }
  Q[k] = x; Q[k + 1] = y; Q[k + 2] = z; Q[k + 3] = w;
}
const P0 = [0, 0, 0], P1 = [0, 0, 0], P2 = [0, 0, 0], Q4 = [0, 0, 0, 0];
export class Birds { // all birds of one kind in one draw
  constructor(ctx, kind, list, jobs, k = 1) {
    this.ctx = ctx; this.list = list; this.buf = new InstancedInterleavedBuffer(new Float32Array(list.length * 16), 16); this.buf.setUsage(DynamicDrawUsage); this.objects = []; this.all = new Float32Array(list.length * 16); this.n = 0;
    const mesh = this.mesh = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_BIRD, fs: F_BIRD, swarm: true, side: 'both', defs: DEF[kind], cast: true }), ORD.SOLID); mesh.visible = false; this.objects.push(mesh);
    jobs.push(() => { const src = { eagle, owl, swan, pigeon }[kind](k), g = new InstancedBufferGeometry(); g.setIndex(src.index); for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); ['iA', 'iB', 'iC', 'iD'].forEach((a, i) => g.setAttribute(a, new InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 0; g.boundingSphere = src.boundingSphere; mesh.geometry = g; this.ready = true; });
  }
  update(t) {
    if (!this.ready) return; const B = this.buf.array, wd = this.ctx.water.windDir || [0, 0]; let n = 0;
    for (const b of this.list) {
      if (t < b.t0 || t > b.t1) continue; const h = b.h || .16, o = n * 16; b.at(t - h, P0); b.at(t, P1); b.at(t + h, P2); const w = (b.wind ?? 1) * 5;
      let vx = (P2[0] - P0[0]) / (2 * h) - wd[0] * w, vy = (P2[1] - P0[1]) / (2 * h), vz = (P2[2] - P0[2]) / (2 * h) - wd[1] * w; const v = hyp3(vx, vy, vz) + 1e-6; vx /= v; vy /= v; vz /= v;
      let fx = (P2[0] + P0[0] - 2 * P1[0]) / (h * h), fy = Math.max(1.5, (P2[1] + P0[1] - 2 * P1[1]) / (h * h) + G), fz = (P2[2] + P0[2] - 2 * P1[2]) / (h * h); const al = fx * vx + fy * vy + fz * vz; fx -= vx * al; fy -= vy * al; fz -= vz * al; let l = hyp3(fx, fy, fz) + 1e-6; const load = cl(l / G, .2, 2.4); fx /= l; fy /= l; fz /= l;
      const r = b.roll ? b.roll(t) : .03 * Math.sin(t * 1.9 + b.seed); if (r) { const rx = fy * vz - fz * vy, ry = fz * vx - fx * vz, rz = fx * vy - fy * vx, c = Math.cos(r), s = Math.sin(r); fx = fx * c + rx * s; fy = fy * c + ry * s; fz = fz * c + rz * s; }
      const am = b.beat ? cl(b.beat(t), 0, 1) : 0, ph = t * TAU * b.hz + b.seed * 7; B[o] = P1[0]; B[o + 1] = P1[1]; B[o + 2] = P1[2]; B[o + 3] = b.scale || 1; U[0] = vx; U[1] = vy; U[2] = vz; U[3] = fx; U[4] = fy; U[5] = fz; U[6] = (b.nose ? b.nose(t) : 0) + .04 + .05 * (load - 1); pose(B, o + 4);
      B[o + 8] = ph % TAU; B[o + 9] = am; B[o + 10] = b.fold ? cl(b.fold(t), 0, 1) : .08 + .05 * Math.sin(t * .7 + b.seed); B[o + 11] = load + .10 * Math.sin(t * 2.3 + b.seed);
      let yaw = 0, pit = 0; if (b.look) { b.look(t, Q4); const dx = Q4[0] - P1[0], dy = Q4[1] - P1[1], dz = Q4[2] - P1[2], xx = fy * vz - fz * vy, xy = fz * vx - fx * vz, xz = fx * vy - fy * vx, X = dx * xx + dy * xy + dz * xz, Y = dx * fx + dy * fy + dz * fz, Z = dx * vx + dy * vy + dz * vz; yaw = cl(Math.atan2(X, Z), -(b.turn || 1.3), b.turn || 1.3) * Q4[3]; pit = cl(Math.atan2(Y, hyp2(X, Z)), -.8, .6) * Q4[3]; }
      B[o + 12] = yaw; B[o + 13] = pit; B[o + 14] = b.level ? cl(-Math.atan2(fy * vz - fz * vy > 9 ? 0 : (fz * vx - fx * vz), Math.max(fy, .1)) * -.6, -.7, .7) * Math.cos(yaw) : 0; B[o + 15] = b.legs ? b.legs(t) : .25 * Math.sin(t * 1.3 + b.seed) * .3; n++;
    }
    this.n = n; this.all.set(B); this.face(null); globalThis.filmParts?.add(this);
  }
  face(c) { // those this picture shows
    if (!this.ready) return; const B = this.buf.array, A = this.all; let k = 0; for (let i = 0; i < this.n; i++) { const o = i * 16; if (c && !seen(c, A[o], A[o + 1], A[o + 2], 1.45 * A[o + 3])) continue; for (let e = 0; e < 16; e++) B[k * 16 + e] = A[o + e]; k++; }
    this.mesh.geometry.instanceCount = k; this.mesh.visible = k > 0; if (k) this.buf.needsUpdate = true;
  }
}
