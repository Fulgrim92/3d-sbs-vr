// The frozen lake at the end of The Descent: black ice with white cracks and stacked bubbles, swept snow, the mountains standing on their heads in it, and rings of light round the sun.
//
// THE MIRROR is real: what is above the ice is drawn once more a frame as seen from the viewer's mirror image under the ice (five squares of 90 degrees: ahead, right, behind, left, up),
// and looked up along the reflected ray. Water ice sends back 2 % of the light straight down and nearly everything at a flat angle (index 1.31).
// UNDER THE SURFACE cracks and bubbles are looked up at several depths along the refracted ray, so that they slide against each other as he glides: cracks are thin sheets that go down
// some decimetres; the white discs are gas that froze in while the ice grew downwards, stacked above the place where it rises.
// THE HALO: crystals with six sides bend light by 22 degrees at least; plates that float flat make the two bright spots beside the sun, red on the inside.
import { ORD, rng } from '../ocean/core.js';
import { Camera, RGBAFormat, HalfFloatType } from 'three';
import { mid, SHORE, LAKE } from './ride.js';
import { Baker, sm, geo, gridI } from './scenery-kit.js';

const Q = 768, Y = LAKE[1] + .022;
const V_ICE = /*glsl*/`out vec3 P;void main(){P=vec3(uC.x,0,uC.z)+position;gl_Position=proj(P);}`;
const F_ICE = /*glsl*/`in vec3 P;uniform sampler2D q0,q1,q2,q3,q4;uniform vec4 uM;
vec3 mirror(vec3 R){vec3 a=abs(R);vec2 q;float k;if(a.y>=a.x&&a.y>=a.z){k=4.;q=vec2(R.x,-R.z)/a.y;}else if(a.z>=a.x){k=R.z>0.?0.:2.;q=vec2(R.z>0.?R.x:-R.x,R.y)/a.z;}else{k=R.x>0.?1.:3.;q=vec2(R.x>0.?-R.z:R.z,R.y)/a.x;}
  q=clamp(q*.5+.5,.0008,.9992);return (k<.5?textureLod(q0,q,0.):k<1.5?textureLod(q1,q,0.):k<2.5?textureLod(q2,q,0.):k<3.5?textureLod(q3,q,0.):textureLod(q4,q,0.)).rgb;}
// white sheets that stand in the ice: 1 on the crack, a bit of the same crack further along at every depth
float crackAt(vec2 p,float w,float dep){vec2 g=p+dep*vec2(.35,-.22);vec4 a=noi(vec3(g*.017,.3),0.),b=noi(vec3(g*.09,.7),0.);vec2 h=g+(a.rb-.5)*16.+(b.rb-.5)*1.1;
  vec4 n=noi(vec3(h*.011,.12),0.),m=noi(vec3(h*.037+3.,.55),0.);float A=abs(n.r-.5)/.011*.6,B=abs(m.b-.5)/.037*.55;return smoothstep(w*2.6,0.,A)*1.+smoothstep(w*1.4,0.,B)*.7;}
float bubbles(vec2 p,float layer,float px){vec2 c=floor(p),f=fract(p);float s=0.;for(int k=0;k<4;k++){vec2 g=c+vec2(k&1,k>>1)-step(f,vec2(.5));float q=dot(g,vec2(1.,157.));vec3 h=h31(q+3.7);float on=step(.42,h.z);vec3 j=h31(q+layer*31.7+11.);
    float r=(.05+.30*h.z*h.z*j.x)*(1.-.10*layer);vec2 d=p-g-.5-(h.xy-.5)*.5-(j.yz-.5)*.10;float l=length(d*vec2(1.,1.+.3*j.y));s+=on*smoothstep(px,-px,l-r)*(.40+.60*smoothstep(r*.45,r,l));}return min(s,1.);}
void main(){
  float e=length((P.xz-vec2(${SHORE[0].toFixed(2)},${SHORE[1].toFixed(2)}))/vec2(${SHORE[2].toFixed(1)},${SHORE[3].toFixed(1)}));if(e>1.02)discard;vec3 E=eyeP()-P;float d=length(E);vec3 V=E/d;vec2 p=P.xz;float px=pix(d);
  vec4 a=noid(vec3(p,0)*vec3(1.,1.,1.),.013,d),b=noid(vec3(p.x*.9+p.y*.35,p.y*.42-p.x*.2,2.),.11,d),c=noid(vec3(p.x+p.y*.3,p.y*.35,5.),.9,d),f=noid(vec3(p,9.),4.3,d);
  // snow the wind has left: long thin drifts, nearly none in the middle, all white at the shore
  float s=a.r*.52+a.b*.26+b.r*.34+(c.r-.5)*.16,sn=smoothstep(.0,.10,s-.655+smoothstep(.80,1.,e)*.42+(f.r-.5)*.05),hz=smoothstep(.60,.66,s+smoothstep(.80,1.,e)*.42)*.22*(1.-sn);
  vec3 n=normalize(vec3(0,1,0)+vec3(b.b-.5,0,b.a-.5)*.012+vec3(c.b-.5,0,c.a-.5)*.010*(1.+3.*hz)+vec3(a.b-.5,0,a.a-.5)*.006);
  float nv=sat(dot(n,V)),fr=.018+.982*pow(1.-nv,5.);
  // down into the ice
  vec3 T=refract(-V,vec3(0,1,0),1./1.31);vec2 g=T.xz/max(-T.y,.3);float w=max(.012,px*.9),wt=0.;vec3 deep=vec3(0);
  float far=smoothstep(.10,.55,px);if(far<1.)for(int i=0;i<6;i++){float dep=float(i)*.055;float k=crackAt(p+g*dep,w*(1.+float(i)*.15),dep);wt+=k*exp(-dep*5.)*(i==0?.9:.30);}
  wt=mix(wt,.13+.5*smoothstep(.45,.75,a.r*.6+a.b*.4),far); // from afar the net of cracks is finer than a pixel: its mean, or it would sparkle
  float bu=0.;if(d<26.){float fade=smoothstep(26.,12.,d)*smoothstep(.50,.62,a.g*.4+b.g*.6+.10);if(fade>0.)for(int i=0;i<4;i++){float dep=.10+float(i)*.13;bu=max(bu,bubbles((p+g*dep)*1.35,float(i),px*1.4*1.35)*(1.-.19*float(i))*fade);}}
  float fine=smoothstep(.70,.86,noid(vec3(p+g*.05,1.),7.,d).r)*.10;
  gVal=1.;float sh=shadow(P+vec3(0,.05,0))*valley(P);vec3 S=sunAt(P)*sh*max(L_SUN.y,.0),amb=ambient(vec3(0,1,0)),L=(S*1.6+amb)*.3183;
  vec3 col=L*(vec3(.010,.030,.042)+vec3(.62,.80,.88)*min(wt*.42+fine,.8)*(1.-bu)+vec3(.58,.74,.80)*bu*.85)*(1.-fr);
  vec3 R=reflect(-V,n);R.y=abs(R.y)+.0004;vec3 mir=uM.y<1.?skyLut(R,0.):vec3(0);if(uM.y>0.)mir=mix(mir,mirror(R),uM.y);
  float rough=mix(.0,1.,hz*2.);col+=mir*fr*(1.-hz);
  vec3 H=normalize(L_SUN+V);col+=sunAt(P)*sh*(.018+.982*pow(1.-max(dot(V,H),0.),5.))*exp(-sq(length(H.xz/H.y)/.045))*2.2;
  col+=L*vec3(.8,.86,.92)*hz;col=haze(col,P);
  if(sn>0.){vec3 N=normalize(vec3(0,1,0)+vec3(b.b-.5,0,b.r-.5)*.30+vec3(c.b-.5,0,c.r-.5)*.34+vec3(f.b-.5,0,f.r-.5)*.12);gWrap=.25;gAO=1.;gRim=.5;col=mix(col,shade(vec3(.86,.885,.92),P,N,V,.12,0.,vec3(0)),sn);}
  o=vec4(col,1);
}`;
// the halo, on a piece of a sphere round the sun: part = angle from the sun (degrees), angle round it
const V_HALO = /*glsl*/`uniform vec4 uM;out vec2 q;out vec3 r;void main(){vec3 L=L_SUN,X=normalize(cross(vec3(0,1,0),L)),Y=cross(L,X);float a=radians(position.x);vec3 d=L*cos(a)+(X*cos(position.y)+Y*sin(position.y))*sin(a);q=vec2(position.x*cos(position.y),position.x*sin(position.y));r=d;gl_Position=uM.x>0.?proj(uC.xyz+d*9000.):vec4(2,2,2,1);}`;
const F_HALO = /*glsl*/`uniform vec4 uM;in vec2 q;in vec3 r;
vec3 bow(float x,float w){vec3 k=x-vec3(0.,.42,.85);return smoothstep(vec3(-.35),vec3(.30),k)*exp(-max(k,vec3(0.))/w);}
void main(){
  float a=length(q);vec3 d=normalize(r);float el=degrees(asin(clamp(d.y,-1.,1.))),se=degrees(asin(L_SUN.y)),n=noi(d*2.3+vec3(0,-uTime*.006,uTime*.004),0.).r;
  vec3 c=bow(a-21.7,2.3)*.30*(.75+.5*sq(sat(q.y/a*.5+.5)));                               // the ring
  float x=abs(q.x)/max(cos(radians(se)),.5)-22.;float y=(el-se);c+=bow(x,3.2)*1.45*exp(-sq(y/1.35));                       // sun dogs
  float ty=q.y-21.9-q.x*q.x*.028;c+=bow(ty,1.2)*.55*exp(-sq(q.x/7.));                      // the arc that touches the ring at its top
  c+=vec3(1.,.93,.82)*(.55*exp(-sq(q.x/.85))*exp(-abs(q.y)/7.)+.035*exp(-sq(y/.5))*smoothstep(3.,9.,abs(q.x))*smoothstep(60.,20.,a));  // pillar and circle
  c*=.55+.9*n;o=vec4(c*sunAt(uC.xyz)*uM.x*.0135*smoothstep(-12.,2.,el),0);
}`;

export function create(ctx) {
  const FACE = [[1, 0, 0, 0, 0, 1], [0, 0, -1, 1, 0, 0], [-1, 0, 0, 0, 0, -1], [0, 0, 1, -1, 0, 0], [1, 0, 0, 0, 1, 0]]; // right and forward axis of each square
  const jobs = [], B = new Baker(ctx), tQ = [0, 1, 2, 3, 4].map(() => ({ value: null })), uM = { value: new Float32Array(4) }, cam = new Camera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const ice = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_ICE, fs: F_ICE, side: 'both', uniforms: { q0: tQ[0], q1: tQ[1], q2: tQ[2], q3: tQ[3], q4: tQ[4], uM } }), ORD.SOLID + 2), halo = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_HALO, fs: F_HALO, blend: 'add', side: 'both', uniforms: { uM } }), ORD.MIX - 4);
  // a net round the viewer that goes with him: fine at his feet, so that it bends as the film camera wants it (film/FORMAT.md)
  jobs.push(() => { const p = [], I = [], nu = 96, R = [0]; for (let r = .2; r < 2600; r *= 1.17) R.push(r); for (const r of R) for (let i = 0; i <= nu; i++) { const a = i / nu * 6.28319; p.push(Math.cos(a) * r, Y, Math.sin(a) * r); } gridI(I, 0, nu, R.length - 1); ice.geometry = geo({ position: [p, 3] }, I, ice.geometry); });
  jobs.push(() => { const p = [], I = [], R = [0, 1, 2.5, 5, 9, 14, 18, 20.5, 22, 23.5, 26, 30, 36]; for (const r of R) for (let i = 0; i <= 72; i++) p.push(r, i / 72 * 6.28319, 0); gridI(I, 0, 72, R.length - 1); halo.geometry = geo({ position: [p, 3] }, I, halo.geometry); });
  let T, was = -1; halo.visible = false;
  jobs.push(() => { T = FACE.map((f, i) => { const t = B.target(Q, Q, RGBAFormat, HalfFloatType, { linear: 1, wrap: false }); t.depthBuffer = true; tQ[i].value = t.texture; return t; }); });
  const hide = []; return { objects: [ice, halo], jobs, hide, update(dt, t, c) {
    const z = c[2], a = ctx.water.age; halo.visible = a > 126; uM.value[0] = sm(127, 141, a); uM.value[1] = sm(1502, 1560, z); if (!T || !ice.visible || !ice.parent || z < 1500 || globalThis.FILM && FILM.dry > 3 || was === a) return; was = a;
    const U = ctx.U.value; if (!U) return; const keep = U.slice(), r = ctx.rr, rt = r.getRenderTarget(), vis = []; for (const m of [ice, ...hide]) { vis.push(m.visible); m.visible = false; }
    const sc = ice.parent; FACE.forEach((f, i) => { const up = i == 4 ? [0, 0, -1] : [0, 1, 0]; U.fill(0); U.set([c[0], 2 * Y - c[1], c[2], t, f[0], f[1], f[2], 0, ...up, 1, f[3], f[4], f[5], 1, 0, 3, 2 / Q, 2 / Q]); if (U.length > 24) U.set([0, 1, 0, 0, 0, 2 / Q, 2 / Q, 2 / Q], 24); // the last eight: the film camera's
      T[i].scissorTest = true; T[i].scissor.set(0, i == 4 ? 0 : Q / 2 - 2, Q, i == 4 ? Q : Q / 2 + 2); r.setRenderTarget(T[i]); r.clear(true, true, false); r.render(sc, cam); });
    U.set(keep); r.setRenderTarget(rt); [ice, ...hide].forEach((m, i) => { m.visible = vis[i]; }); } };
}
