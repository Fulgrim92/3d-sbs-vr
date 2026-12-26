// Small fish: silver scad that glitter in the wall of the wave, a shoal that parts in front of him under water, and flying fish.
import { loft, fin, ball, mirror, merge, n as num } from '../ocean/mesh.js';
import { wetVS, wetFS } from './life-kit.js';

export function scad(k) { // .2 m at scale 1
  const L = .2, z = (s) => (.5 - s) * L, P = [loft({ len: L, id: 0, nose: .03, tail: .03, to: .93, seg: [num(26, k, 6), num(14, k, 5)], keys: [[0, .004, .003, -.004], [.05, .009, .011, -.011], [.14, .0135, .018, -.018], [.30, .016, .023, -.024], [.48, .0145, .021, -.022], [.68, .009, .013, -.013], [.84, .004, .006, -.006], [.93, .0018, .005, -.005]] })];
  const v = (id, a, b, x = 0) => fin({ id, len: L, thick: .0012, tip: .3, seg: [num(6, k, 2), num(3, k, 1)], flex: 1, lead: a, trail: b });
  P.push(v(2, [[0, .004, z(.92)], [0, .018, z(.97)], [0, .034, z(1.05)]], [[0, 0, z(.955)], [0, .012, z(.99)], [0, .032, z(1.07)]]), v(2, [[0, -.004, z(.92)], [0, -.018, z(.97)], [0, -.034, z(1.05)]], [[0, 0, z(.955)], [0, -.012, z(.99)], [0, -.032, z(1.07)]]));
  if (k > .3) { P.push(v(1, [[0, .020, z(.34)], [0, .036, z(.40)], [0, .038, z(.46)]], [[0, .020, z(.50)], [0, .028, z(.50)], [0, .0375, z(.48)]]), v(1, [[0, -.021, z(.50)], [0, -.030, z(.54)], [0, -.031, z(.58)]], [[0, -.016, z(.66)], [0, -.022, z(.63)], [0, -.0305, z(.60)]]));
    const e = ball({ r: .0052, sub: 1, id: 5, at: [.0105, .004, z(.075)], squash: [.5, 1, 1] }); P.push(e, mirror(e)); }
  return merge(P);
}
export const V_SCAD = wetVS(/*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;void main(){vec3 p=position,n=normal;q=part;t=iD;M=p;swimSide(p,n,part,.2,iC,SUBCAR,1.,.2);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`);
// silver is a mirror: plates of guanine on the flanks throw back what lies beside the fish, bright towards the light, dark away from it
export const F_SCAD = wetFS(/*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),y=M.y/.022,s=q.x,gl=.55;vec3 em=vec3(0);
  if(id==5){c=vec3(.01);gl=1.;}
  else if(id==0){vec4 b=noid(M+t.w,40.,D);float back=smoothstep(.20,.55,y+(b.r-.5)*.3),st=1.-smoothstep(.05,.16,abs(y-.18));
    vec3 bk=mix(vec3(.020,.075,.105),vec3(.05,.15,.16),b.g),R=reflect(-V,nrm(n+vec3(0,.10*sin(M.z*900.),0)));c=mix(vec3(.50,.55,.56),bk,back);c=mix(c,vec3(.62,.52,.14),st*.45*TINT);
    vec3 m=waterLight(R)*1.3+sunAt(P)*pow(max(dot(R,wL),0.),14.)*1.1;em=m*(1.-back)*.55*(.7+.6*b.b);if(s<.2)c*=1.-.5*(1.-smoothstep(.003,.006,abs(length(vec2(M.z-.052,M.y*.6))-.012)));}
  else{c=mix(vec3(.30,.33,.30),vec3(.55,.46,.12),TINT);gRim=.6;n=facing(n,V);}
  if(P.y>gTop)em=skyB(reflect(-V,n),5.)*.3;o=vec4(shade(c,P,n,V,gl,.1,em),1);}`);

export function flying(k) { // tropical two-wing flying fish, .24 m, fins spread .36 m
  const L = .24, z = (s) => (.5 - s) * L, P = [loft({ len: L, id: 0, nose: .03, tail: .03, to: .92, seg: [num(30, k, 7), num(14, k, 5)], keys: [[0, .005, .005, -.004], [.05, .012, .013, -.012], [.14, .0165, .0175, -.018], [.32, .0175, .0185, -.022], [.55, .014, .0155, -.019], [.74, .008, .010, -.012], [.88, .0038, .006, -.007], [.92, .002, .0055, -.006]] })];
  const w = fin({ id: 3, len: L, thick: .0010, tip: .35, seg: [num(14, k, 4), num(8, k, 3)], flex: 1, lead: [[.015, .010, z(.21)], [.055, .013, z(.20)], [.105, .014, z(.27)], [.150, .012, z(.40)], [.178, .010, z(.54)]], trail: [[.014, .007, z(.30)], [.040, .009, z(.46)], [.085, .010, z(.58)], [.140, .010, z(.62)], [.176, .009, z(.60)]] }), v = fin({ id: 4, len: L, thick: .0009, tip: .3, seg: [num(7, k, 3), num(4, k, 2)], flex: 1, lead: [[.010, -.012, z(.62)], [.035, -.012, z(.65)], [.056, -.013, z(.73)]], trail: [[.009, -.011, z(.68)], [.030, -.012, z(.76)], [.054, -.013, z(.79)]] });
  P.push(w, mirror(w, 6), v, mirror(v, 7));
  const u = (a, b) => fin({ id: 2, len: L, thick: .0010, tip: .3, seg: [num(7, k, 3), 2], flex: 1, lead: a, trail: b }); // the lower lobe of the tail is the longer one: it sculls in the water during take-off
  P.push(u([[0, .004, z(.91)], [0, .016, z(.97)], [0, .030, z(1.04)]], [[0, 0, z(.95)], [0, .011, z(.985)], [0, .029, z(1.055)]]), u([[0, -.004, z(.91)], [0, -.026, z(.98)], [0, -.052, z(1.10)]], [[0, 0, z(.95)], [0, -.018, z(1.0)], [0, -.050, z(1.115)]]), u([[0, .015, z(.70)], [0, .027, z(.75)], [0, .029, z(.79)]], [[0, .010, z(.84)], [0, .018, z(.83)], [0, .028, z(.81)]]));
  const e = ball({ r: .0075, sub: 1, id: 5, at: [.0135, .005, z(.085)], squash: [.5, 1, 1] }); P.push(e, mirror(e)); return merge(P);
}
export const V_FLY = /*glsl*/`out vec3 P,N,M;out vec4 q;flat out vec4 t;void main(){vec3 p=position,n=normal;int id=partId(part);q=part;t=iD;M=p;
  if(id==3||id==6||id==4||id==7){float s=p.x<0.?-1.:1.,f=iC.z;vec3 r=vec3(s*.013,position.y*0.+(id==3||id==6?.009:-.0115),id==3||id==6?.058:-.036);hinge(p,n,r,vec3(0,1,0),s*1.25*(1.-f));hinge(p,n,r,vec3(0,0,1),s*(.10+.035*sin(uTime*47.+iD.w*30.)*f*abs(p.x)*9.));}
  vec4 C=vec4(iC.x,iC.y,0,iC.w);swimSide(p,n,part,.24,C,SUBCAR,1.1,.16);P=toWorld(p);N=qrot(iB,n);gl_Position=proj(P);}`;
export const F_FLY = /*glsl*/`in vec3 P,N,M;in vec4 q;flat in vec4 t;
void main(){vec3 V=nrm(eyeP()-P),n=nrm(N),c;int id=partId(q);float D=distance(P,uC.xyz),gl=.85,tl=0.;vec4 b=noid(M+t.w,36.,D);
  if(id==5){c=vec3(.012,.012,.02);gl=1.1;}
  else if(id==0){float y=M.y/.02,k=smoothstep(-.05,.45,y+(b.r-.5)*.25);c=mix(vec3(.70,.74,.76),mix(vec3(.012,.040,.115),vec3(.03,.09,.17),b.g),k);n=nrm(n+(b.rbg-.5)*.12);}
  else{float x=abs(q.y);vec2 u=vec2(abs(M.x),M.z-.06);float a=atan(u.x,-u.y+.06),ray=abs(fract(a*11.)-.5),f=smoothstep(.004,.0008,pix(D));c=mix(vec3(.20,.26,.34),vec3(.05,.07,.11),f*(1.-smoothstep(.05,.16,ray))*.45);if(id==2)c=vec3(.10,.13,.17);tl=.55;gl=.35;n=facing(n,V);gRim=.7;}
  o=vec4(shade(c,P,n,V,gl,tl,vec3(0)),1);}`;
