// Steller sea lions and harbour seals: one body each, bent in the vertex shader; under water they fly with their long fore flippers, on the rocks they sit up on them.
// Sizes: sea lion cows to 2.6 m, bulls to 3.2 m; harbour seals 1.5 to 1.8 m (field guides). Outlines by eye after photographs: estimates.
//   ids: 0 body, 3/4 fore flippers, 6/7 hind flippers, 5 eye, 8 ear, 9 whiskers.  iC = phase of the beat, strength, turn, pitch;  iD = how far the head and chest are raised 0..1, height of the water (-99 for one that lies dry), wet 0..1, seed
import { loft, fin, ball, tube, mirror, merge, n } from '../ocean/mesh.js';
import { GLSL_LIFE, mirrored, mark } from './life-kit.js';
export const LION = 2.6, SEAL = 1.65;
const LK = [[0, .019, .010, -.022], [.018, .029, .024, -.032], [.045, .035, .034, -.038], [.065, .040, .048, -.042], [.095, .046, .058, -.046], [.14, .056, .062, -.062], [.20, .080, .076, -.088], [.29, .108, .102, -.114], [.40, .114, .108, -.116], [.53, .096, .092, -.096], [.66, .070, .068, -.070], [.78, .046, .044, -.048], [.87, .026, .026, -.030], [.92, .012, .012, -.014]];
const SK = [[0, .022, .008, -.026], [.022, .036, .026, -.040], [.055, .046, .046, -.050], [.10, .058, .066, -.058], [.15, .066, .070, -.070], [.21, .088, .088, -.098], [.31, .122, .116, -.128], [.43, .132, .122, -.134], [.56, .114, .104, -.114], [.70, .078, .074, -.080], [.82, .046, .044, -.050], [.89, .026, .026, -.030], [.925, .012, .012, -.014]];
function pinniped(k, seal) {
  const L = seal ? SEAL : LION, z = (s) => (.5 - s) * L, P = [], K = seal ? SK : LK, f = seal ? .52 : 1;
  P.push(loft({ len: L, to: .925, seg: [n(56, k, 14), n(26, k, 8)], nose: .03, tail: .05, crowd: .25, id: 0, keys: K.map((r) => [r[0], r[1] * L, r[2] * L, r[3] * L, 2, .5]) }));
  const e = (s) => z(s), fl = fin({ id: 3, len: L, at: .36, thick: .030 * L, tip: .22, seg: [n(20, k, 6), n(8, k, 3)], flex: 1, lead: [[.06 * L, 0, e(.300)], [(.06 + .10 * f) * L, 0, e(.305 + .01 * f)], [(.06 + .19 * f) * L, 0, e(.31 + .045 * f)], [(.06 + .26 * f) * L, 0, e(.32 + .10 * f)], [(.06 + .29 * f) * L, 0, e(.33 + .165 * f)]], trail: [[.06 * L, 0, e(.415)], [(.06 + .09 * f) * L, 0, e(.36 + .075 * f)], [(.06 + .17 * f) * L, 0, e(.36 + .105 * f)], [(.06 + .235 * f) * L, 0, e(.36 + .150 * f)], [(.06 + .28 * f) * L, 0, e(.36 + .165 * f)]] }); P.push(fl, mirror(fl, 4));
  const h = fin({ id: 6, len: L, thick: .020 * L, tip: .3, seg: [n(12, k, 4), n(7, k, 3)], flex: 1, lead: [[.012 * L, 0, e(.890)], [.040 * L, 0, e(.925)], [.066 * L, 0, e(.975)], [.078 * L, 0, e(1.035)]], trail: [[-.004 * L, 0, e(.915)], [.006 * L, 0, e(.955)], [.020 * L, 0, e(1.000)], [.050 * L, 0, e(1.045)]] }); P.push(h, mirror(h, 7));
  const E = seal ? [.036, .030, .066, .0135] : [.032, .026, .062, .0092], b = ball({ r: E[3] * L, sub: k > .5 ? 2 : 1, id: 5, at: [E[0] * L, E[1] * L, z(E[2])], squash: [.7, 1, 1], s: E[2] }); P.push(b, mirror(b));
  if (!seal && k > .4) { const a = tube({ pts: [[.045 * L, .026 * L, z(.100), .0045 * L], [.052 * L, .023 * L, z(.106), .0042 * L], [.056 * L, .016 * L, z(.114), .0008 * L]], seg: [5, 6], id: 8, flex: 0 }); for (let i = 0; i < a.q.length; i += 4) a.q[i] = .105; P.push(a, mirror(a)); }
  if (k > .8) for (let i = 0; i < 9; i++) { const y = -.004 - .0065 * (i % 3), s = .012 + .006 * (i / 3 | 0), x = .024 + .004 * (i / 3 | 0), l = .055 + .012 * (i / 3 | 0), w = tube({ pts: [[x * L, y * L, z(s), .0009 * L], [(x + l * .6) * L, (y - .010) * L, z(s + .012), .0007 * L], [(x + l) * L, (y - .030) * L, z(s + .030), .0003 * L]], seg: [5, 3], id: 9, flex: 0 }); for (let q = 0; q < w.q.length; q += 4) w.q[q] = s; P.push(w, mirror(w)); }
  return merge(P);
}
const V = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;
void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p/LL;float s=part.x,up=iD.x;
  if(id==3||id==4){float d=id==3?1.:-1.,b=sin(iC.x-part.w*.9)*iC.y;vec3 r=vec3(d*.075,-.045,.150)*LL;p.y+=r.y;
    hinge(p,n,r,vec3(1,0,0),.35*cos(iC.x)*iC.y*(1.-up));hinge(p,n,r,vec3(0,1,0),d*(FOLD-.30*iC.y+.25*up));hinge(p,n,r,vec3(0,0,1),d*mix(-.55+b*(.55+.5*part.w),-1.02+.95*smoothstep(.35,.62,part.w),up));}
  if(id==6||id==7){float d=id==6?1.:-1.;vec3 r=vec3(d*.005,0.,-.40)*LL;hinge(p,n,r,vec3(0,0,1),d*mix(-.9,.1,up));hinge(p,n,r,vec3(0,1,0),d*.12);hinge(p,n,r,vec3(1,0,0),.12*sin(uTime*2.+iD.w*30.)*(1.-up));}
  vec4 pt=part;pt.w=0.;swimSide(p,n,pt,LL,vec4(iC.x*.5,iC.y*.25,iC.zw),SUBCAR,1.3,.12);
  // the chest and neck rise, the head looks level again
  if(up>.001&&id!=3&&id!=4||up>.001){float a=up*RISE,z0=.02*LL,zz=p.z-z0;if(zz>0.&&id!=3&&id!=4){float u=min(zz/(.26*LL),1.),A=a*u*(1.-.0*u),R=.26*LL/a;vec3 c=vec3(p.x,0,z0);float Y=p.y,ex=max(zz-.26*LL,0.);
      vec2 m=vec2(sin(A),1.-cos(A))*R;float hd=smoothstep(.115,.06,s)*a*.85,B=A;vec2 T=vec2(cos(B),sin(B)),X=vec2(-T.y,T.x);p.z=z0+m.x+T.x*ex+X.x*Y;p.y=m.y+T.y*ex+X.y*Y;n=vec3(n.x,arot(vec3(0,n.y,n.z),vec3(1,0,0),-B).yz);
      vec3 hp=vec3(0.,(1.-cos(a))*R+sin(a)*.155*LL,z0+sin(a)*R+cos(a)*.155*LL);if(s<.115)hinge(p,n,hp,vec3(1,0,0),hd);}
    if(id==3||id==4)p.y+=LL*.045*up;}
  P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
const F = GLSL_LIFE + /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){gTop=t.y;vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float s=q.x,D=distance(P,uC.xyz),px=pix(D)/LL,g=.5;
  vec4 a=noid(M+t.w*3.,2.,D/LL),b=noid(M+t.w*5.,9.,D/LL),f=noid(M*vec3(1.,1.,.25)+t.w*5.,60.,D/LL);float wet=P.y<gTop?1.:max(t.z,smoothstep(.35,.0,P.y-gTop));
#if SEALY
  c=mix(vec3(.40,.38,.33),vec3(.17,.165,.155),smoothstep(-.3,.6,q.y+(a.r-.5)*.8))*(.8+.4*b.r);float sp=smoothstep(.58,.70,b.g*.6+a.b*.5)*(1.-smoothstep(.02,.06,px));c=mix(c,vec3(.055,.052,.050),sp*.8*smoothstep(-.7,-.1,q.y+.3));sp=smoothstep(.64,.72,b.b*.7+a.g*.4);c=mix(c,vec3(.50,.48,.42),sp*.35);
#else
  c=mix(vec3(.42,.27,.13),vec3(.27,.155,.070),smoothstep(-.4,.6,q.y+(a.r-.5)*.6))*(.8+.4*b.r);c=mix(c,vec3(.15,.085,.045),smoothstep(-.35,-.85,q.y)*.6);
#endif
  if(id==3||id==4||id==6||id==7){c=mix(c,vec3(.050,.040,.036),smoothstep(.15,.5,q.w));if(id>5)c=vec3(.055,.045,.04);}
  c*=.8+.4*f.r;c*=mix(vec3(1.),vec3(.40,.38,.37),wet);g=mix(.12,.72,wet);
  if(id==0){float no=length(vec2(M.x*.9,(M.y+.002)*1.1))+max(0.,s-.004)*3.;c=mix(c,vec3(.018,.016,.016),smoothstep(.018,.011,no));
    float ml=M.y+.014+.12*s;gAO=1.-.7*smoothstep(.0028+px,.001,abs(ml))*smoothstep(.052,.044,s);c=mix(c,c*1.35,smoothstep(.05,.03,s)*.5);float e=length(vec2(s-EY.z,(M.y-EY.y)));c=mix(c,vec3(.02,.017,.015),smoothstep(EY.w*1.75,EY.w*1.15,e));}
  if(id==5){c=vec3(.007,.005,.004);g=1.3;}if(id==9){c=vec3(.32,.28,.22);g=.3;}
  n=nrm(n+(vec3(f.r,f.g,f.b)-.5)*.16*(1.-wet*.5));vec3 em=vec3(0);gWrap=.2*(1.-wet);
  if(id==5)em=skyB(reflect(-V,n),1.)*.05;
  gRim=1.1;gCau=1.3;o=vec4(shade(c,P,n,V,g,.03,em),1);}`;
export const sealSwarm = (ctx, N, seal, jobs) => { const s = ctx.swarm({ n: N, radius: 1.8, dist: [12, 40], mat: ctx.mat({ vs: V, fs: mirrored(F), swarm: true, cast: true, defs: `#define LL ${(seal ? SEAL : LION).toFixed(2)}\n#define SEALY ${seal}\n#define FOLD ${seal ? '1.05' : '.45'}\n#define RISE ${seal ? '.62' : '1.05'}\n#define EY ${seal ? 'vec4(.036,.030,.066,.0135)' : 'vec4(.032,.026,.062,.0092)'}` }) }); s.A.fill(0); mark(s); const G = []; for (const k of [1, .5, .22]) jobs.push(() => { G.push(pinniped(k, seal)); }); jobs.push(() => s.setGeo(G)); return s; };
