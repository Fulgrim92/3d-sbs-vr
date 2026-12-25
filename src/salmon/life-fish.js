// The Pacific salmon as a body: bright silver from the sea, and in its wedding dress, red with a green head and hooked jaws.
// Modelled with the fish kit of ocean/school.js (veil, anatomy: a body from key rows, fins that follow its outline). All numbers are fractions of the length.
// Lengths used: chum and sockeye .55 to .75 m, chinook to 1 m (field guides); outlines and colours of the red fish measured by eye on photographs of Oncorhynchus nerka (US Fish & Wildlife Service, Commons), so estimates.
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
    disp: gill && k > .4 ? (s, a) => { const e = (s - gill - .03 * Math.cos(a * 2)) / .012; return L * (-.0035 * Math.exp(-e * e) + .002 * Math.exp(-((e + 2.2) ** 2) * .5)) * Math.max(0, Math.cos(a) ** 2); } : null }));
  return { P, f,
    ridge(up, s0, s1, h, id, seg) { const H = curve(h), v = []; P.push(veil(L, { id, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .007, base: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); r[0] = up > 0 ? o[1] - .014 : o[2] + .014; r[1] = s; return r; }, top: (c, r) => { const s = s0 + (s1 - s0) * c; f(s, o); H(c, v); r[0] = up > 0 ? o[1] + v[0] : o[2] - v[0]; r[1] = s + v[1]; return r; } })); },
    tail(base, top, seg, flex = 1) { P.push(veil(L, { id: 1, flex, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .009, base, top })); },
    pair(id, at, base, top, seg, splay, roll = 0, pitch = 0) { if (k < .15) return; const p = place(veil(L, { id, at: at[2], flex: 1, seg: [n(seg[0], k, 1), n(seg[1], k, 2)], thick: .006, base: base.map((r) => [r[0], r[1] + .5]), top: top.map((r) => [r[0], r[1] + .5]) }), { rot: [pitch, -splay, roll], move: [at[0] * L, at[1] * L, (.5 - at[2]) * L] }); P.push(p, mirror(p)); },
    eye(x, y, s, r, squash = .5) { if (k < .15) return; const e = ball({ r: r * L, sub: k > .75 ? 2 : k > .3 ? 1 : 0, id: 4, at: [x * L, y * L, (.5 - s) * L], squash: [squash, 1, 1], s }); P.push(e, mirror(e)); },
    geo() { return merge(P); } };
}
const SEA = [[0, .008, -.004, -.024], [.02, .018, .012, -.036], [.05, .028, .027, -.050], [.09, .038, .044, -.064], [.15, .047, .067, -.084], [.25, .055, .094, -.106], [.38, .058, .108, -.121], [.50, .054, .102, -.114], [.62, .044, .081, -.089], [.73, .031, .057, -.059], [.82, .020, .042, -.040], [.88, .014, .038, -.036], [.915, .008, .045, -.043]];
// the buck: the head a quarter of the length, a long straight snout, its tip level with the eye and hooked over the lower jaw, the mouth line falling back to a corner below the eye, a hump that rises evenly from the nape and is highest before the back fin; a deep body, flat like a board
const BUCK = [[0, .009, .008, -.028], [.020, .016, .031, -.013], [.050, .023, .042, -.016], [.090, .032, .053, -.033], [.130, .040, .063, -.051], [.165, .046, .073, -.070], [.200, .050, .088, -.092], [.240, .054, .110, -.110], [.295, .056, .139, -.121], [.360, .057, .157, -.129], [.440, .055, .160, -.129], [.540, .048, .138, -.116], [.640, .038, .094, -.087], [.740, .027, .058, -.058], [.820, .018, .042, -.041], [.880, .013, .038, -.037], [.915, .008, .045, -.043]];
const GILL = [.188, .232], JAW = [[.009, .008, -.009, -.034], [.022, .014, -.006, -.044], [.050, .021, -.009, -.056], [.100, .030, -.028, -.078], [.155, .038, -.052, -.096], [.205, .040, -.068, -.097]];
export function salmon(k, buck) {
  const a = anatomy(LEN, buck ? BUCK : SEA, k, { gill: GILL[buck ? 1 : 0], to: .915, nose: buck ? .025 : .03, tail: .02, seg: [44, 22] }), P = a.P;
  a.ridge(1, .41, .535, [[0, .006, .008], [.12, .062, .018], [.3, .072, .030], [.7, .046, .045], [1, .014, .032]], 2, [4, 10]);
  const F = buck ? 1.35 : 1; a.ridge(1, .735, .752 + (buck ? .006 : 0), [[0, .006, .012], [.4, .024 * F, .030 * F], [.8, .024 * F, .040 * F], [1, .008, .034 * F]], 7, [2, 4]); // the fat fin grows with the hump, in bucks only
  a.ridge(-1, .67, .765, [[0, .006, .008], [.15, .058, .020], [.35, .062, .032], [.8, .034, .040], [1, .010, .026]], 5, [4, 9]);
  a.tail([[.042, .872], [.02, .890], [0, .895], [-.02, .890], [-.041, .872]], [[.122, 1.0], [.100, .990], [.050, .966], [0, .957], [-.050, .966], [-.100, .990], [-.122, 1.0]], [6, 14]);
  a.pair(3, buck ? [.041, -.082, .252] : [.040, -.066, .208], [[.017, 0], [-.004, .004]], [[-.002, .125], [-.022, .122], [-.032, .060]], [4, 6], .42, .55);
  a.pair(6, [.024, -.100, .535], [[.010, 0], [-.008, .004]], [[-.016, .090], [-.034, .084], [-.036, .040]], [3, 5], .30, .45);
  if (buck) {
    a.eye(.0362, .018, .128, .0108, .5);
    if (k > .15) { const o = [], u = JAW[0][0], v = JAW[5][0];
      P.push(loft({ len: LEN, from: u, to: v, id: 9, nose: .10, tail: .1, seg: [n(14, k, 4), n(10, k, 5)], keys: JAW.map((r) => [r[0], r[1] * LEN, r[2] * LEN, r[3] * LEN]) }));
      // teeth: a few at the tips of the hooks; the rest stay hidden behind the lips
      if (k > .6) for (let i = 0; i < 3; i++) for (const up of [0, 1]) { const s = .012 + i * .015 + up * .006 + .003 * Math.sin(i * 7 + up), h = [.0052, .0042, .0028][i], f = curve(up ? BUCK : JAW); f(s, o); const t = ball({ r: h * LEN, sub: 0, id: up ? 8 : 10, at: [o[0] * .72 * LEN, ((o[1] + o[2]) / 2 + (up ? -1 : 1) * ((o[1] - o[2]) * .345 + h * .45)) * LEN, (.5 - s) * LEN], squash: [.34, 1, .42], s }); P.push(t, mirror(t)); } }
  } else a.eye(.0305, .013, .080, .0145, .5);
  return a.geo();
}
export const V_SALMON = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p/LL;float s=p.x<0.?-1.:1.;vec4 pt=part;
  if(id==9||id==10){hinge(p,n,vec3(0.,-.070,.335)*LL,vec3(1,0,0),.012+.022*(1.+sin(uTime*2.4+iD.w*30.))+.25*max(iC.y-1.,0.));pt.x=clamp(pt.x,0.,1.);}
  if(id==3)hinge(p,n,vec3(s*.040,PECY,PECZ)*LL,vec3(0,1,0),s*(.30*sat(iC.y*1.4-.2)-.35-.18*sin(uTime*5.+iD.w*40.-q.w*1.2)*(1.-sat(iC.y*1.2))));
  if(id==2||id==5)p.x+=LL*.014*q.w*q.w*sin(uTime*5.+iD.w*30.+q.y*7.);
  if(id==2||id==5||id==7)pt.w*=.5;swimSide(p,n,pt,LL,iC,SUBCAR,1.05,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
export const F_SALMON = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
float px;
float line(float d,float w){float a=px/LL;return 1.-smoothstep(w,w+max(a,w*.5),abs(d));}
void main(){
  gTop=t.y;vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),s=q.x,y=M.y,rip=t.x,gl=.62,tl=.06;px=pix(D);vec3 em=vec3(0);vec3 off=vec3(t.w*7.,t.w*3.,0.);
  vec4 a=noid(M+off,2.2,D/LL),b=noid(M+off,9.,D/LL),g=vec4(.5);if(px<.016*LL)g=noid(M*vec3(1.,1.,.6)+off,34.,D/LL); // pores: only where they can be seen
  if(id==4){vec2 e=(vec2(y,.5-M.z)-EYE.xy)/EYE.z;float r=length(e);gl=1.;c=mix(vec3(.003),mix(vec3(.36,.35,.27),vec3(.31,.26,.14),rip)*(.6+.5*sat(e.x*.5+.5)),smoothstep(.64,.71,r));c=mix(c,vec3(.03),smoothstep(.88,1.,r));}
  else{
    // scales in offset rows, a net of rhombs with darker rear edges; they tilt the light a little and fade before they get finer than a pixel
    vec2 u=vec2(s,y*.8)*50.,d2=vec2(u.x+u.y,u.x-u.y),k=fract(d2);float w=(1.-smoothstep(.08,.45,px/LL*62.))*float(id==0)*smoothstep(GILL-.01,GILL+.05,s),sc=max(k.x,k.y);w*=1.-.40*smoothstep(.3,.9,rip);n=nrm(n+w*.10*(vec3(0.,k.x-k.y,1.-k.x-k.y)*.7+(h11(dot(floor(d2),vec2(1.,57.)))-.5)*.3));
    float an=q.y,back=smoothstep(.10,.62,an+(a.r-.5)*.35);
    // from the sea: blue-green back with fine dark specks (nerka has no large spots), flanks like a mirror, white belly
    vec3 sea=mix(mix(vec3(.62,.64,.64),vec3(.42,.47,.48),smoothstep(-.6,.1,an)),mix(vec3(.030,.075,.095),vec3(.060,.110,.105),a.b),back);
    vec2 cu=vec2(s,y)*vec2(58.,58.),ci=floor(cu);vec3 h=h31(dot(ci,vec2(1.,71.))+floor(t.w*50.));float sp=smoothstep(.20,.13,length((fract(cu)-.5-(h.xy-.5)*.6)*vec2(.8,1.)))*step(.45,h.z)*back*smoothstep(.10,.16,s)*(1.-smoothstep(.12,.4,px/LL*58.));
    sea*=1.-.45*sp;
    // in the river: crimson to scarlet flanks under a dark back, olive head with a pale jaw (nerka); no two alike; blotched, the scales sunk into thick skin. Does are duller and paler below
    float hue=h11(t.w*77.),old=h11(t.w*31.+2.),blot=.5*a.r+.3*b.g+.2*g.r;
    vec3 red=mix(vec3(.360,.043,.032),vec3(.300,.026,.036),hue)*(BUCK==1?1.:.84);red=mix(red,BUCK==1?vec3(.370,.115,.095):vec3(.350,.240,.200),smoothstep(-.35,-.92,an)*.7);
    red=mix(red,vec3(.105,.016,.015),smoothstep(.02,.95,an+(blot-.5)*.9)*.80);red*=.66+.68*blot;
    // a faint darker net of blotches, dark freckles along the back
    red*=1.-.22*smoothstep(.46,.80,noid(vec3(s*1.7,y*1.1,0.)+off,3.4,D/LL).g);red*=1.-.6*sp*step(.72,h.z);red=mix(red,vec3(dot(red,vec3(.45,.4,.15))),.02+.10*old);
    vec3 grn=mix(vec3(.145,.148,.098),vec3(.042,.050,.034),smoothstep(-.25,.55,an+(b.r-.5)*.5))*(.65+.7*blot);grn=mix(grn,vec3(.40,.40,.34),smoothstep(-.22,-.62,an)*.8);
    float hd=smoothstep(GILL-.026,GILL+.020,s-.030*(1.-2.*an*an)+(b.b-.5)*.045+(a.g-.5)*.03+.055*smoothstep(.1,.95,an));vec3 riv=mix(grn,red,hd);
    // worn skin: pale scars and a little white fungus on the old ones, most on the edges of the back and the tail root
    float wear=smoothstep(.58,.80,a.g*.62+g.g*.26+.09*smoothstep(.62,.9,s)+.05*smoothstep(.5,.9,an));riv=mix(riv,vec3(.30,.26,.21),wear*step(.55,old)*.42);
    // half way there: the silver has gone dull, rose brown flanks under an olive back
    vec3 half1=mix(mix(vec3(.235,.150,.115),vec3(.185,.090,.066),smoothstep(-.7,.1,an)),vec3(.072,.076,.048),smoothstep(.0,.62,an+(a.r-.5)*.5))*(.68+.64*blot);half1=mix(half1,mix(vec3(.24,.235,.17),vec3(.070,.082,.048),smoothstep(-.35,.4,an)),1.-hd);
    c=rip<.5?mix(sea,half1,smoothstep(.0,.5,rip+(a.g-.5)*.3*step(.02,rip))):mix(half1,riv,smoothstep(.5,.95,rip));
    float mir=(1.-back)*(1.-smoothstep(.05,.45,rip));
    if(id==0||id==9){
      vec3 R=reflect(-V,n);em=mirrorOf(P,R)*mir*.50*(1.-.8*smoothstep(.86,.905,s))*(.65+.7*b.r)*(1.-smoothstep(-.55,-.95,an)*.6);
      c*=1.-w*.17*smoothstep(.72,1.,sc);
      if(id==0){
        c*=1.-.7*line(y-MOUTH.x-(s-MOUTH.y)*MOUTH.z-.010*sin(s*30.),.0022)*step(s,MOUTH.y)*float(BUCK==0);
        // roof of the mouth in the gap of a hooked jaw
        if(BUCK==1)c=mix(c,vec3(.20,.105,.085),smoothstep(-.80,-.94,an)*smoothstep(.160,.130,s)*.8);
        // edge of the gill cover with its shadow, the plate in front of it, cheek below the eye
        float gi=s-GILL-.030*(1.-2.*an*an),ga=1.-an*an;c*=1.-.20*exp(-sq((gi-.004)/.008))*ga;c*=1.+.12*exp(-sq((gi+.010)/.009))*ga;c*=1.-.16*line(gi+.052+.02*an,.0022)*smoothstep(.55,.2,abs(an+.1));
        vec2 e=vec2(y-EYE.x,s-EYE.y)/EYE.z;float re=length(e);c*=1.-.35*smoothstep(1.6,1.0,re);c=mix(c,vec3(.01),smoothstep(.0045,.0025,length(vec2(y-EYE.x-.010*float(BUCK),s-EYE.y*.52)))*.8);
        c*=1.-.18*line(y-.004-.03*smoothstep(.45,.2,s),.0011)*smoothstep(GILL+.03,GILL+.06,s);
        // wrinkles and pores of the skin tilt the light
        float dt=(1.-smoothstep(.004,.016,px/LL))*smoothstep(.3,.9,rip);n=nrm(n+(vec3(g.r,g.g,g.b)-.5)*.30*dt);c*=1.+(g.a-.5)*.5*dt;
      }
      if(id==9){c=mix(riv,mix(vec3(.21,.225,.19),vec3(.38,.385,.34),smoothstep(.17,.06,s+.05*(b.r-.5))*(.55+.45*smoothstep(-.9,.1,an))),.62+.30*b.g);c=mix(c,vec3(.20,.105,.085),smoothstep(.80,.95,an)*.8);n=nrm(n+(vec3(g.r,g.g,g.b)-.5)*.25);}
      gl=mix(gl,.30+.42*smoothstep(.15,.75,an)*(.5+b.g),smoothstep(.4,.95,rip)); // wet light runs along the back only
    }else if(id==8||id==10){c=vec3(.56,.52,.40);}
    else{float r=smoothstep(.18,.55,px/(.10*LL)*110.*.16),ry=q.y*110.*(id==1?1.5:1.);c=id==1||id==2||id==7?mix(mix(vec3(.065,.080,.083),vec3(.135,.155,.155),q.w),half1,step(.02,rip)*.8):mix(vec3(.42,.44,.42),vec3(.26,.26,.20),rip);
      // ripe: back, fat, anal and belly fins red to pink, thin enough for the water to shine through, tail straw to olive, breast fins slate; edges worn pale
      vec3 fr=id==1?vec3(.215,.180,.105):id==3?vec3(.075,.078,.070):mix(vec3(.300,.046,.037),vec3(.270,.105,.088),q.w);if(id==1)fr=mix(red,fr,smoothstep(.0,.45,q.w+(b.r-.5)*.3));fr*=.6+.8*b.g;
      c=mix(c,fr,smoothstep(.6,1.,rip));c=mix(c,vec3(.30,.26,.21),smoothstep(.93,1.,q.w+(g.r-.5)*.16)*smoothstep(.7,1.,rip)*.6*old);
      c*=mix(.86+.14*pow(sat(.5+.5*sin(ry)),1.5),.92,r);tl=.45+.2*rip;gl=.35;n=facing(n,V);gRim=.8;em=rip>.5?mirrorOf(P,-V)*.16*q.w:mirrorOf(P,reflect(-V,n))*mir*.10;}
    c*=t.z;em*=t.z;
  }
  // the back that breaks the surface is dark and shines
  if(P.y>gTop)gl=max(gl,.8);
  o=vec4(shade(c,P,n,V,gl,tl,em),1);
}`;
export const salmonMat = (ctx, buck) => ctx.mat({ vs: V_SALMON, fs: F_SALMON, swarm: true, cast: true, defs: `#define LL ${LEN.toFixed(3)}\n#define EYE ${buck ? 'vec3(.018,.128,.0108)' : 'vec3(.013,.080,.0145)'}\n#define GILL ${GILL[buck ? 1 : 0]}\n#define PECY ${buck ? '-.082' : '-.066'}\n#define PECZ ${buck ? '.248' : '.292'}\n#define BUCK ${buck ? 1 : 0}\n#define MOUTH ${buck ? 'vec3(-.044,.165,-.12)' : 'vec3(-.030,.098,-.20)'}` });
