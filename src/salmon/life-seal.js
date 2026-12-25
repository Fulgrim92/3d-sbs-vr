// Steller sea lions and harbour seals: one body each, bent in the vertex shader; under water sea lions row with their long fore flippers, on the rocks they sit up on them.
// Sizes: sea lion cows to 2.6 m, bulls to 3.2 m; harbour seals 1.5 to 1.8 m (field guides). Outlines by eye after photographs: estimates.
//   ids: 0 body, 3/4 fore flippers, 6/7 hind flippers, 5 eye, 8 ear, 9 whiskers.  iC = phase of the beat, strength, turn, pitch;  iD = how far the head and chest are raised 0..1, height of the water (-99 for one that lies dry), wet 0..1, seed
import { loft, fin, ball, tube, mirror, merge, n } from '../ocean/mesh.js';
import { GLSL_LIFE, mirrored, mark } from './life-kit.js';
export const LION = 2.6, SEAL = 1.65;
const LK = [[0, .015, .007, -.020], [.010, .026, .018, -.030], [.030, .033, .026, -.036], [.048, .033, .034, -.038], [.064, .038, .046, -.041], [.085, .043, .055, -.045], [.115, .049, .060, -.053], [.155, .062, .064, -.070], [.21, .084, .079, -.094], [.29, .108, .101, -.116], [.40, .112, .107, -.114], [.53, .096, .092, -.096], [.66, .070, .068, -.070], [.78, .046, .044, -.048], [.87, .026, .026, -.030], [.92, .012, .012, -.014]];
const SK = [[0, .022, .008, -.026], [.022, .036, .026, -.040], [.055, .046, .046, -.050], [.10, .058, .066, -.058], [.15, .066, .070, -.070], [.21, .088, .088, -.098], [.31, .122, .116, -.128], [.43, .132, .122, -.134], [.56, .114, .104, -.114], [.70, .078, .074, -.080], [.82, .046, .044, -.050], [.89, .026, .026, -.030], [.925, .012, .012, -.014]];
const g2 = (x) => Math.exp(-x * x);
export function pinniped(k, seal) {
  const L = seal ? SEAL : LION, z = (s) => (.5 - s) * L, P = [], K = seal ? SK : LK, f = seal ? .52 : 1;
  P.push(loft({ len: L, to: .925, seg: [n(62, k, 14), n(28, k, 8)], nose: .022, tail: .05, crowd: .5, id: 0, keys: K.map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, 2, .5]),
    // cushions of the whiskers, groove of the mouth, sockets under a low brow, cheeks, the crease behind the skull, shoulder blades
    disp: (s, a) => { const y = Math.sin(a), e = seal ? .066 : .062, G = (a, b, y0, h) => g2((s - a) / b) * g2((y - y0) / h); return L * (.0042 * G(.022, .014, -.10, .30) - .0026 * G(.030, .022, -.44, .09) + .0016 * G(.022, .018, -.72, .2) - .0030 * G(e, .010, seal ? .55 : .42, .20) + .0032 * G(e + .004, .013, seal ? .88 : .76, .16) - .0022 * G(.050, .012, .95, .3) + .0030 * G(.088, .020, -.10, .35) - .0026 * G(.128, .016, .60, .6) + .0040 * G(.30, .05, .55, .28) - .0030 * G(.235, .03, .2, .5)); } }));
  const e = (s) => z(s), fl = fin({ id: 3, len: L, at: .36, thick: .030 * L, tip: .22, seg: [n(20, k, 6), n(8, k, 3)], flex: 1, lead: [[.06 * L, 0, e(.300)], [(.06 + .10 * f) * L, 0, e(.305 + .01 * f)], [(.06 + .19 * f) * L, 0, e(.31 + .045 * f)], [(.06 + .26 * f) * L, 0, e(.32 + .10 * f)], [(.06 + .29 * f) * L, 0, e(.33 + .165 * f)]], trail: [[.06 * L, 0, e(.415)], [(.06 + .09 * f) * L, 0, e(.36 + .075 * f)], [(.06 + .17 * f) * L, 0, e(.36 + .105 * f)], [(.06 + .235 * f) * L, 0, e(.36 + .150 * f)], [(.06 + .28 * f) * L, 0, e(.36 + .165 * f)]] }); P.push(fl, mirror(fl, 4));
  const h = fin({ id: 6, len: L, thick: .020 * L, tip: .3, seg: [n(12, k, 4), n(7, k, 3)], flex: 1, lead: [[.012 * L, 0, e(.890)], [.040 * L, 0, e(.925)], [.066 * L, 0, e(.975)], [.078 * L, 0, e(1.035)]], trail: [[-.004 * L, 0, e(.915)], [.006 * L, 0, e(.955)], [.020 * L, 0, e(1.000)], [.050 * L, 0, e(1.045)]] }); P.push(h, mirror(h, 7));
  const E = seal ? [.0355, .030, .066, .0135] : [.0322, .0205, .062, .0088], b = ball({ r: E[3] * L, sub: k > .5 ? 2 : 1, id: 5, at: [E[0] * L, E[1] * L, z(E[2])], squash: [.7, 1, 1], s: E[2] }); P.push(b, mirror(b));
  if (!seal && k > .4) { const a = tube({ pts: [[.036 * L, .025 * L, z(.096), .0040 * L], [.0465 * L, .023 * L, z(.105), .0044 * L], [.0505 * L, .017 * L, z(.117), .0008 * L]], seg: [5, 6], id: 8, flex: 0 }); for (let i = 0; i < a.q.length; i += 4) a.q[i] = .105; P.push(a, mirror(a)); }
  if (k > .8) for (let i = 0; i < 9; i++) { // whiskers in three rows: the front ones short and pointing ahead, the back ones long and hanging, no two alike
    const r = i / 3 | 0, m = i % 3, h = (i * 37 % 11) / 11 - .5, y = -.003 - .0055 * m, s = .011 + .0062 * r, x = .0235 + .0040 * r, l = (.040 + .016 * r) * (1 + .4 * h), d = .012 + .011 * m + .010 * h, b = .004 + .013 * r + .008 * h, w = tube({ pts: [[x * L, y * L, z(s), .0008 * L], [(x + l * .55) * L, (y - d * .25) * L, z(s + b * .35), .0006 * L], [(x + l) * L, (y - d) * L, z(s + b), .00025 * L]], seg: [5, 3], id: 9, flex: 0 });
    for (let q = 0; q < w.q.length; q += 4) w.q[q] = s; P.push(w, mirror(w)); }
  return merge(P);
}
// How they swim. Sea lions (after films and Feldkamp 1987, Friedman and Leftwich 2014): the fore flippers rest against the flanks in the glide, reach out and forward, then sweep down
// and back in one strong stroke that ends in a clap under the belly; the body rides up and down a little with it, the hind flippers only trail and steer. Harbour seals keep their short
// fore flippers folded and beat the hind end from side to side, soles together like a fish's tail.
const V = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;flat out vec3 fw;flat out float bn;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p/LL;float s=part.x,up=iD.x,on=iC.y;fw=qrot(iB,vec3(0,0,1));bn=iC.z;
  if(id==3||id==4){float d=id==3?1.:-1.,u=fract(iC.x/6.2831853-part.w*.05),r1=smoothstep(.36,.58,u),r2=smoothstep(.60,.80,u),r3=smoothstep(.84,1.,u);vec3 r=vec3(d*.075,-.045,.150)*LL;p.y+=r.y;
#if SEALY
    float lift=-.62+.08*sin(iC.x),swp=FOLD-.10,tw=0.;
#else
    float lift=mix(mix(mix(-.80,.55,r1),-1.28,r2),-.80,r3),swp=mix(mix(mix(1.02,-.28,r1),.62,r2),1.02,r3),tw=-.35*r1*(1.-r2)+.75*smoothstep(.58,.66,u)*smoothstep(.84,.76,u);lift+=(.25*r1*(1.-r2)-.30*r2*(1.-r3))*part.w*part.w;
    lift-=d*iC.z*.45;swp-=max(d*iC.z,0.)*.35;
#endif
    lift=mix(-.55,lift,min(on,1.));swp=mix(FOLD,swp,min(on,1.));
    hinge(p,n,r,vec3(1,0,0),tw*on*(1.-up));hinge(p,n,r,vec3(0,1,0),d*mix(swp,FOLD+.25,up));hinge(p,n,r,vec3(0,0,1),d*mix(lift,-1.02+.95*smoothstep(.35,.62,part.w),up));}
  if(id==6||id==7){float d=id==6?1.:-1.;vec3 r=vec3(d*.005,0.,-.40)*LL;
#if SEALY
    hinge(p,n,r,vec3(0,0,1),d*mix(-1.25,.1,up));hinge(p,n,r,vec3(0,1,0),d*.12-.55*cos(iC.x-5.6)*on);
#else
    hinge(p,n,r,vec3(0,0,1),d*mix(-.95,.1,up));hinge(p,n,r,vec3(0,1,0),d*(.10+.30*abs(iC.z)));hinge(p,n,r,vec3(1,0,0),(.10*sin(iC.x-2.)*on+.5*iC.w)*(1.-up));
#endif
  }
  // the neck leads every turn
  float nk=smoothstep(.27,.09,s)*(1.-up);if(nk>0.){vec3 r=vec3(0,0,.24*LL);hinge(p,n,r,vec3(0,1,0),iC.z*.38*nk);hinge(p,n,r,vec3(1,0,0),-(iC.w*.12+.05*sin(iC.x-1.)*on)*nk);}
  vec4 pt=part;pt.w=0.;
#if SEALY
  swimSide(p,n,pt,LL,vec4(iC.x,on*.85,iC.zw),SUBCAR,1.15,.16);
#else
  swimUp(p,n,pt,LL,vec4(iC.x+1.2,on*.8,iC.zw),SUBCAR,1.7,.075);
#endif
  // the chest and neck rise, the head looks level again
  if(up>.001&&id!=3&&id!=4||up>.001){float a=up*RISE,z0=.02*LL,zz=p.z-z0;if(zz>0.&&id!=3&&id!=4){float u=min(zz/(.26*LL),1.),A=a*u*(1.-.0*u),R=.26*LL/a;vec3 c=vec3(p.x,0,z0);float Y=p.y,ex=max(zz-.26*LL,0.);
      vec2 m=vec2(sin(A),1.-cos(A))*R;float hd=smoothstep(.115,.06,s)*a*.85,B=A;vec2 T=vec2(cos(B),sin(B)),X=vec2(-T.y,T.x);p.z=z0+m.x+T.x*ex+X.x*Y;p.y=m.y+T.y*ex+X.y*Y;n=vec3(n.x,arot(vec3(0,n.y,n.z),vec3(1,0,0),-B).yz);
      vec3 hp=vec3(0.,(1.-cos(a))*R+sin(a)*.155*LL,z0+sin(a)*R+cos(a)*.155*LL);if(s<.115)hinge(p,n,hp,vec3(1,0,0),hd);}
    if(id==3||id==4)p.y+=LL*.045*up;}
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;flat in vec3 fw;flat in float bn;
void main(){gTop=t.y;vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float s=q.x,D=distance(P,uC.xyz),pm=pix(D),px=pm/LL,g=.5,sd=M.x>0.?1.:-1.,fine=1.-smoothstep(.004,.016,pm);bool arm=id==3||id==4,foot=id==6||id==7;
  vec4 a=noid(M+t.w*3.,2.,D/LL),b=noid(M+t.w*5.,SEALY==1?12.:9.,D/LL),f=noid(M*vec3(1.,1.,.25)+t.w*5.,60.,D/LL);float air=smoothstep(-.02,.04,P.y-gTop),wet=P.y<gTop?1.:max(t.z,smoothstep(.35,.0,P.y-gTop));
#if SEALY
  // a harbour seal: silver grey, darker above, sown with dark spots that often wear a pale ring
  c=mix(vec3(.47,.45,.39),vec3(.20,.195,.18),smoothstep(-.35,.65,q.y+(a.r-.5)*.8))*(.8+.4*b.r);float v=b.g*.6+a.b*.5,v2=b.b*.7+a.g*.4,k=1.-smoothstep(.02,.06,px),u=smoothstep(-.75,-.05,q.y+.3);
  c=mix(c,vec3(.56,.54,.47),smoothstep(.50,.56,v)*k*.45*u);c=mix(c,vec3(.050,.048,.046),smoothstep(.575,.63,v)*k*.88*u);c=mix(c,vec3(.52,.50,.44),smoothstep(.62,.70,v2)*.30);
#else
  // a Steller sea lion: buff on the back, tawny on the flanks, chocolate under the chest and towards the flippers, clouded by the moult
  c=mix(mix(vec3(.165,.100,.060),vec3(.24,.150,.090),b.g),mix(vec3(.34,.245,.150),vec3(.47,.365,.240),b.r),smoothstep(-.60,.50,q.y+(a.r-.5)*1.0+(b.b-.5)*.35))*mix(.72,1.12,t.w);
  c=mix(c,c*vec3(.56,.51,.46),smoothstep(.46,.66,a.b)*.65);c*=.78+.50*smoothstep(.30,.70,noid(M*vec3(1.,1.,.55)+t.w*9.,4.5,D/LL).g);c*=1.-.30*smoothstep(.55,.85,s);
#endif
  if(arm||foot){float h=smoothstep(.10,.42,q.w+(b.r-.5)*.25);if(foot)h=1.;c=mix(c,mix(vec3(.024,.020,.019),vec3(.054,.044,.040),b.g),h);
    // naked skin over long fingers
    n=nrm(n+fw*sin(q.y*28.+a.r*3.)*.10*h*smoothstep(.02,.2,q.y)+(vec3(b.r,b.b,b.g)-.5)*.25*h);gAO*=1.-.11*h*(.5+.5*cos(q.y*28.+a.r*3.+1.6));}
  c*=mix(1.,.74+.52*f.r,.4+.6*fine);c*=mix(vec3(1.),vec3(.50,.475,.46),wet);g=mix(.12,.80,wet);
  if(id==0){
    // loose hide lies in soft folds round the neck, deep where it bends or sits up
    float lo=smoothstep(.10,.16,s)*smoothstep(.40,.27,s)*(.22+.45*t.x+.9*max(sd*bn,0.))+smoothstep(.40,.5,s)*smoothstep(.85,.7,s)*.5*max(sd*bn,0.),z=M.z*LL*(SEALY==1?13.:10.)+(a.g-.5)*3.2+M.y*LL*2.5,x=fract(z)-.5,cr=exp(-sq((.5-abs(x))/.20))*min(lo,.7)*(.55+.9*b.r)*smoothstep(1.,.4,q.y)*(1.-smoothstep(.015,.05,pm));
    n=nrm(n+fw*sign(x)*cr*.55);gAO*=1.-.42*cr*cr;
    // nose, lips, the roots of the whiskers in rows, the dark wet rim of the eye and the pale brow over it
    float no=length(vec2(M.x*.9,(M.y+.002)*1.1))+max(0.,s-.005)*2.5,nm=smoothstep(.0145,.0115,no);c=mix(c,vec3(.016,.014,.014),nm);g=mix(g,.95,nm);gAO*=1.-.8*smoothstep(.0032,.0016,length(vec2(abs(M.x)-.0048-.25*(M.y+.002),(M.y+.0025)*.55)))*nm;
    float ml=M.y+.0145+.16*s-6.*sq(max(s-.028,0.));gAO*=1.-.80*smoothstep(.0024+px,.0008,abs(ml))*smoothstep(.058,.050,s);c=mix(c,c*mix(1.35,.8,smoothstep(.0,-.004,ml)),smoothstep(.045,.028,s)*(1.-nm)*.6);
    vec2 w=vec2((s-.010)/.0058,(M.y+.0015)/-.0052);vec2 wi=abs(fract(w)-.5);c*=1.-.55*smoothstep(.34,.18,length(wi))*step(0.,min(w.x,w.y))*step(w.x,4.)*step(w.y,3.)*fine*(1.-nm);
    float e=length(vec2(s-EY.z,(M.y-EY.y)));c=mix(c,c*1.45,smoothstep(.007,.0,abs(e-EY.w*2.1))*smoothstep(-.004,.006,M.y-EY.y)*.6);c=mix(c,vec3(.020,.016,.014),smoothstep(EY.w*1.55,EY.w*1.05,e));gAO*=1.-.35*smoothstep(EY.w*1.8,EY.w*1.1,e);
#if SEALY
    c*=1.-.75*smoothstep(.0045,.0025,length(vec2(s-.104,M.y-.022)));
#else
    c*=1.-.35*smoothstep(.020,.006,length(vec2(s-.108,M.y-.018)));
#endif
  }
  n=nrm(n+(vec3(f.r,f.g,f.b)-.5)*.30*(1.-wet*.35)*fine+(vec3(b.r,b.b,b.g)-.5)*.16+(vec3(a.r,a.b,a.g)-.5)*.12);gWrap=.2*(1.-wet)+.08;
  // wet fur lies flat and shines like silk; the eye is a dark mirror
  float nv=1.-sat(dot(n,V));vec3 R=reflect(-V,n),em=mirrorOf(P,R)*(.050+.30*sq(sq(nv)))*wet*(1.-.75*air)+wUp*.26*nv*nv*smoothstep(-.1,.8,N.y)*(1.-air);
  if(id==8)c*=.55;if(id==9){c=vec3(.52,.47,.38);g=.3;em*=0.;}
  if(id==5){n=nrm(N);R=reflect(-V,n);vec3 e=vec3(abs(M.x)-EY.x,M.y-EY.y,M.z-.5+EY.z)/EY.w;float lid=smoothstep(.58,.72,e.y-.12*e.z)+smoothstep(-.60,-.72,e.y);lid=min(lid,1.);c=mix(vec3(.034,.020,.012),vec3(.003,.003,.004),smoothstep(-.1,.5,dot(n,V)));c=mix(c,vec3(.022,.017,.014),lid);g=mix(1.3,.6,lid);gWrap=0.;em=mix(mirrorOf(P,R)*(.035+.5*sq(sq(1.-sat(dot(n,V)))))+sunAt(P)*pow(max(dot(n,nrm(wL+V)),0.),260.)*.9,skyB(R,1.)*.06,air)*(1.-lid);}
  gRim=1.15;gCau=1.35;o=vec4(shade(c,P,n,V,g,arm||foot?.06:.02,em),1);}`;
export const sealSwarm = (ctx, N, seal, jobs) => { const s = ctx.swarm({ n: N, radius: 1.8, dist: [12, 40], mat: ctx.mat({ vs: V, fs: mirrored(F), swarm: true, cast: true, defs: `#define LL ${(seal ? SEAL : LION).toFixed(2)}\n#define SEALY ${seal}\n#define FOLD ${seal ? '1.05' : '.45'}\n#define RISE ${seal ? '.62' : '1.05'}\n#define EY ${seal ? 'vec4(.036,.030,.066,.0135)' : 'vec4(.0322,.0205,.062,.0088)'}` }) }); s.A.fill(0); mark(s); const G = []; for (const k of [1, .5, .22]) jobs.push(() => { G.push(pinniped(k, seal)); }); jobs.push(() => s.setGeo(G)); return s; };
