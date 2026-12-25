// The Pacific salmon as a body: bright silver from the sea, and in its wedding dress, red with a green head and hooked jaws.
// Modelled with the fish kit of ocean/school.js (veil, anatomy: a body from key rows, fins that follow its outline). All numbers are fractions of the length.
// Lengths used: chum and sockeye .55 to .75 m, chinook to 1 m (field guides); outlines by eye after photographs of Oncorhynchus nerka and O. keta (estimates).
//   part ids: 0 body, 1 tail, 2 back fin, 3 breast fin, 4 eye, 5 anal fin, 6 belly fin, 7 fat fin, 8/10 teeth, 9 lower jaw (hooked males only)
//   iC as everywhere; iD = ripeness 0 sea .. 1 river (how far the red has come), height of the water there, light or dark 0..2, seed
import { loft, ball, mirror, merge, place, curve, path, sheet, n } from '../ocean/mesh.js';
import { GLSL_LIFE } from './life-kit.js';

export const LEN = .70;
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
// a thin fin in the plane of the body: base and top edge as lists of [height, s], or functions of 0..1
export function veil(L, { base, top, seg, id, flex = 1, at, thick = .006 }) {
  const B = path(base), T = path(top), a = [], b = [];
  const p = sheet(seg[0], seg[1], false, (t, c) => { B(c, a); T(c, b); const y = a[0] + (b[0] - a[0]) * t, s = a[1] + (b[1] - a[1]) * t, e = 4 * c * (1 - c); return [thick * .5 * L * (1 - t * .85) * Math.min(1, e * 4) + 1e-5 * L, y * L, (.5 - s) * L, at ?? cl(s, 0, 1), c, flex * t]; }, id);
  const P = p.p, I = p.i; let sx = 0; for (let k = 0; k < I.length; k += 3) { const u = I[k] * 3, v = I[k + 1] * 3, w = I[k + 2] * 3; sx += (P[v + 1] - P[u + 1]) * (P[w + 2] - P[u + 2]) - (P[v + 2] - P[u + 2]) * (P[w + 1] - P[u + 1]); }
  if (sx < 0) for (let k = 0; k < I.length; k += 3) { const s = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = s; }
  const m = mirror(p), nv = P.length / 3; return { p: P.concat(m.p), q: p.q.concat(m.q), i: I.concat(m.i.map((x) => x + nv)) };
}
export function anatomy(L, rows, k, { to = .86, seg = [34, 18], nose = .05, tail = .04, gill = 0, crowd = .15 } = {}) {
  const f = curve(rows.map((r) => [r[0], r[1], r[2], r[3]])), P = [], o = [];
  P.push(loft({ len: L, to, id: 0, seg: [n(seg[0], k, 5), n(seg[1], k, 6)], nose, tail, crowd, keys: rows.map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, r[4] ?? 2, r[5] ?? .5]),
    disp: gill && k > .4 ? (s, a) => { const e = (s - gill - .03 * Math.cos(a * 2)) / .012; return L * (-.0065 * Math.exp(-e * e) + .004 * Math.exp(-((e + 2.2) ** 2) * .5)) * Math.max(0, Math.cos(a) ** 2); } : null }));
  return { P, f,
    ridge(up, s0, s1, h, id, seg) { const H = curve(h), v = []; P.push(veil(L, { id, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .007, base: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); r[0] = up > 0 ? o[1] - .014 : o[2] + .014; r[1] = s; return r; }, top: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); H(c, v); r[0] = up > 0 ? o[1] + v[0] : o[2] - v[0]; r[1] = s + v[1]; return r; } })); },
    tail(base, top, seg, flex = 1) { P.push(veil(L, { id: 1, flex, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .009, base, top })); },
    pair(id, at, base, top, seg, splay, roll = 0, pitch = 0) { if (k < .15) return; const p = place(veil(L, { id, at: at[2], flex: 1, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .006, base: base.map((r) => [r[0], r[1] + .5]), top: top.map((r) => [r[0], r[1] + .5]) }), { rot: [pitch, -splay, roll], move: [at[0] * L, at[1] * L, (.5 - at[2]) * L] }); P.push(p, mirror(p)); },
    eye(x, y, s, r, squash = .5) { if (k < .15) return; const e = ball({ r: r * L, sub: k > .75 ? 2 : k > .3 ? 1 : 0, id: 4, at: [x * L, y * L, (.5 - s) * L], squash: [squash, 1, 1], s }); P.push(e, mirror(e)); },
    geo() { return merge(P); } };
}
const SEA = [[0, .006, .000, -.014], [.03, .021, .022, -.032], [.08, .035, .044, -.054], [.15, .047, .068, -.076], [.25, .055, .092, -.100], [.38, .058, .104, -.116], [.50, .054, .099, -.110], [.62, .044, .080, -.086], [.73, .031, .057, -.058], [.82, .020, .042, -.040], [.88, .014, .039, -.037], [.915, .008, .046, -.044]];
// the buck: a hump behind the head, a long snout that bends down, a lower jaw of its own that bends up to meet it
const BUCK = [[0, .007, -.030, -.048], [.022, .012, -.012, -.040], [.05, .021, .014, -.030], [.09, .034, .044, -.040], [.14, .045, .076, -.076], [.20, .052, .122, -.098], [.28, .056, .162, -.110], [.38, .057, .160, -.116], [.50, .051, .126, -.108], [.62, .041, .090, -.084], [.73, .029, .060, -.058], [.82, .019, .043, -.041], [.88, .013, .040, -.038], [.915, .008, .046, -.044]];
export function salmon(k, buck) {
  const a = anatomy(LEN, buck ? BUCK : SEA, k, { gill: .20, to: .915, nose: buck ? .025 : .035, tail: .02, seg: [44, 22] }), P = a.P;
  a.ridge(1, .41, .535, [[0, .006, .008], [.12, .062, .018], [.3, .072, .030], [.7, .046, .045], [1, .014, .032]], 2, [4, 10]);
  a.ridge(1, .735, .752, [[0, .006, .012], [.4, .024, .030], [.8, .024, .040], [1, .008, .034]], 7, [2, 4]);
  a.ridge(-1, .67, .765, [[0, .006, .008], [.15, .058, .020], [.35, .062, .032], [.8, .034, .040], [1, .010, .026]], 5, [4, 9]);
  a.tail([[.044, .888], [.02, .893], [0, .895], [-.02, .893], [-.044, .888]], [[.128, 1.0], [.090, .985], [.045, .966], [0, .960], [-.045, .966], [-.090, .985], [-.128, 1.0]], [6, 14]);
  a.pair(3, [.040, -.062, .205], [[.017, 0], [-.004, .004]], [[-.002, .125], [-.022, .122], [-.032, .060]], [4, 6], .42, .55);
  a.pair(6, [.024, -.100, .535], [[.010, 0], [-.008, .004]], [[-.016, .090], [-.034, .084], [-.036, .040]], [3, 5], .30, .45);
  if (buck) {
    a.eye(.0335, .034, .096, .0125, .5);
    if (k > .15) { const K = curve([[-.012, .009, -.028, -.046], [.004, .012, -.046, -.064], [.030, .017, -.046, -.064], [.070, .024, -.040, -.066], [.115, .030, -.036, -.074], [.165, .034, -.040, -.080]]), o = [];
      P.push(loft({ len: LEN, from: -.012, to: .165, id: 9, nose: .14, tail: .1, seg: [n(14, k, 4), n(10, k, 5)], keys: [-.012, .004, .03, .07, .115, .165].map((s) => { K(s, o); return [s, o[0] * LEN, o[1] * LEN, o[2] * LEN]; }) }));
      if (k > .6) for (let i = 0; i < 5; i++) for (const up of [0, 1]) { const s = .008 + i * .012 + up * .005, x = (.010 + i * .0022) * LEN, y = (up ? -.038 + i * .0035 : -.046) * LEN, t = ball({ r: .0036 * LEN, sub: 0, id: up ? 8 : 10, at: [x, y, (.5 - s) * LEN], squash: [.7, 2.2, .7], s }); P.push(t, mirror(t)); } }
  } else a.eye(.0325, .020, .078, .0145, .5);
  return a.geo();
}
export const V_SALMON = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p/LL;float s=p.x<0.?-1.:1.;vec4 pt=part;
  if(id==9||id==10){hinge(p,n,vec3(0.,-.046,.37)*LL,vec3(1,0,0),.10+.07*sin(uTime*4.6+iD.w*30.)+.25*max(iC.y-1.,0.));pt.x=clamp(pt.x,0.,1.);}
  if(id==3)hinge(p,n,vec3(s*.040,-.062,.295)*LL,vec3(0,1,0),s*(.30*sat(iC.y*1.4-.2)-.35-.18*sin(uTime*5.+iD.w*40.-q.w*1.2)*(1.-sat(iC.y*1.2))));
  if(id==2||id==5)p.x+=LL*.014*q.w*q.w*sin(uTime*5.+iD.w*30.+q.y*7.);
  if(id==2||id==5||id==7)pt.w*=.5;swimSide(p,n,pt,LL,iC,SUBCAR,1.05,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
export const F_SALMON = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
float px;
float line(float d,float w){float a=px/LL;return 1.-smoothstep(w,w+max(a,w*.5),abs(d));}
void main(){
  gTop=t.y;vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),s=q.x,y=M.y,rip=t.x,gl=.62,tl=.06;px=pix(D);vec3 em=vec3(0);vec3 off=vec3(t.w*7.,t.w*3.,0.);
  vec4 a=noid(M+off,2.2,D/LL),b=noid(M+off,9.,D/LL);
  if(id==4){vec2 e=(vec2(y,.5-M.z)-EYE.xy)/EYE.z;float r=length(e);gl=1.;c=mix(vec3(.003),mix(vec3(.55,.52,.40),vec3(.42,.34,.12),rip)*(.6+.5*sat(e.x*.5+.5)),smoothstep(.52,.62,r));c=mix(c,vec3(.03),smoothstep(.84,1.,r));}
  else{
    // scales in rows; they tilt the light a little and fade before they get finer than a pixel
    vec2 u=vec2(s,y)*62.;u.x+=.5*mod(floor(u.y),2.);vec2 k=fract(u)-.5;float w=(1.-smoothstep(.08,.45,px/LL*62.))*float(id==0)*smoothstep(.19,.24,s),sc=length(k+vec2(.22,0.))*1.5;n=nrm(n+w*.10*(vec3(0.,k.y,-k.x)+(h11(dot(floor(u),vec2(1.,57.)))-.5)*.5));
    float an=q.y,back=smoothstep(.10,.62,an+(a.r-.5)*.35);
    // from the sea: steel blue back with small dark spots, flanks like a mirror, white belly
    vec3 sea=mix(mix(vec3(.62,.64,.64),vec3(.42,.47,.48),smoothstep(-.6,.1,an)),mix(vec3(.030,.075,.095),vec3(.060,.110,.105),a.b),back);
    vec2 cu=vec2(s,y)*vec2(30.,30.),ci=floor(cu);vec3 h=h31(dot(ci,vec2(1.,71.))+floor(t.w*50.));float sp=smoothstep(.20,.13,length((fract(cu)-.5-(h.xy-.5)*.6)*vec2(.8,1.)))*step(.45,h.z)*back*smoothstep(.10,.16,s)*(1.-smoothstep(.12,.4,px/LL*30.));
    sea*=1.-.75*sp;
    // in the river: red body, olive green head, darker along the back; the change comes in patches
    vec3 red=mix(vec3(.62,.040,.022),vec3(.40,.018,.014),smoothstep(-.1,.8,an))*(.75+.55*a.r),grn=mix(vec3(.10,.155,.055),vec3(.045,.085,.035),smoothstep(-.2,.6,an))*(.75+.5*b.r);red=mix(red,vec3(.45,.20,.13),smoothstep(-.55,-.95,an)*.6);
    vec3 riv=mix(grn,red,smoothstep(.165,.215,s+.03*an*an+(b.b-.5)*.03));if(s<.2)riv=mix(riv,vec3(.42,.42,.33),smoothstep(-.25,-.7,an)*.8);
    // half way there: olive bronze with dull red bars, as chum salmon wear it
    vec3 half1=mix(vec3(.23,.21,.125),vec3(.085,.095,.050),back);half1=mix(half1,vec3(.30,.055,.045),smoothstep(.45,.75,.5+.5*sin(s*34.+a.b*7.+t.w*9.)+(a.r-.5)*.8)*smoothstep(.9,.2,abs(an))*smoothstep(.22,.3,s));
    c=rip<.5?mix(sea,half1,smoothstep(.0,.5,rip+(a.g-.5)*.3*step(.02,rip))):mix(half1,riv,smoothstep(.5,.95,rip));
    float mir=(1.-back)*(1.-smoothstep(.05,.45,rip));
    if(id==0||id==9){
      vec3 R=reflect(-V,n);em=mirrorOf(P,R)*mir*.50*(.65+.7*b.r)*(1.-smoothstep(-.55,-.95,an)*.6);
      c*=1.-w*.20*smoothstep(.5,.95,sc);
      if(id==0){c*=1.-.6*line(y-MOUTH.x-(s-MOUTH.y)*MOUTH.z,.0022)*step(s,MOUTH.y);float gi=s-.200-.030*(1.-2.*an*an);c*=1.-.55*line(gi,.0030)*(1.-an*an);c*=1.-.25*line(y+.002,.0012)*smoothstep(.24,.3,s);}
      if(id==9)c=mix(c,vec3(.50,.50,.42),.35);
    }else if(id==8||id==10){c=vec3(.62,.60,.50);}
    else{float r=smoothstep(.18,.55,px/(.10*LL)*46.*.16);c=id==1||id==2||id==7?mix(mix(vec3(.10,.125,.12),vec3(.24,.27,.26),q.w),half1,step(.02,rip)*.8):mix(vec3(.42,.44,.42),vec3(.30,.30,.24),rip);c=mix(c,vec3(.40,.030,.020),smoothstep(.6,1.,rip)*(id==1?.35:.85));c*=mix(.68+.42*pow(sat(.5+.5*sin(q.y*46.*(id==1?1.5:1.))),1.5),.9,r);tl=.45;gl=.35;n=facing(n,V);gRim=.8;em=mirrorOf(P,reflect(-V,n))*mir*.10;}
    c*=t.z;em*=t.z;
  }
  // the back that breaks the surface is dark and shines
  if(P.y>gTop)gl=max(gl,.8);
  o=vec4(shade(c,P,n,V,gl,tl,em),1);
}`;
export const salmonMat = (ctx, buck) => ctx.mat({ vs: V_SALMON, fs: F_SALMON, swarm: true, cast: true, defs: `#define LL ${LEN.toFixed(3)}\n#define EYE ${buck ? 'vec3(.034,.096,.0125)' : 'vec3(.020,.078,.0145)'}\n#define MOUTH ${buck ? 'vec3(-.030,.10,-.05)' : 'vec3(-.018,.085,-.28)'}` });
