// The powder in the air. Everything is a function of the clock alone: a puff that was thrown up at second b by the skis is where it must be now, whatever
// was drawn before, so films made in pieces fit together.
//   PLUME   900 puffs thrown out by the skis, most at the height of a turn; they rise, open and hang behind him for some 5 s, carried by the wind
//   GRAINS  3600 single clumps and crystals in the same throw, on ballistic curves, drawn as short streaks (the shutter is open for a 48th of a second)
//   RIDGE   snow blown over the cornices on the right towards him (wind of air.js), long veils lit from behind
//   DRIFT   snow that runs low over the ground with the wind, up on the windy half of the run and again on the lake
//   SLUFF   little slides that his turns and the first sun set off on the flank to the left: they run down the slope beside him and leave a cloud
//   SHAFTS  sunbeams between the trees: seven thin shells of mist round the viewer, each lit through the wide shadow map (in the forest only)
//   DUST    diamond dust: ice crystals floating in the sun round him, only seen near the direction of the sun, as in life
// Light: ice crystals of .1 to .5 mm throw most of the light onwards (asymmetry about .85 to .9, Warren 1982; drawn here with two softer lobes, an estimate made
// by eye), so a cloud of them is dull with the sun behind the viewer and blazes when it stands before the sun.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, DataTexture, RGBAFormat, FloatType, NearestFilter } from 'three';
import { ORD } from '../ocean/core.js';
import { ground, mid, dist, feet, speed, when, sway, noise, AIR, CAVE, LAKE, LEN } from './ride.js';

const HZ = 15;
const WAY = /*glsl*/`uniform highp sampler2D tW,tW2;uniform vec4 G,M;
// where his skis were at second b, how hard he turned; how fast he was (x, z), how much loose snow there is, and the bearing of his way
vec4 way(float b){float q=clamp(b*15.,0.,2339.);int i=int(q);return mix(texelFetch(tW,ivec2(i,0),0),texelFetch(tW,ivec2(i+1,0),0),q-float(i));}
vec4 way2(float b){float q=clamp(b*15.,0.,2339.);int i=int(q);return mix(texelFetch(tW2,ivec2(i,0),0),texelFetch(tW2,ivec2(i+1,0),0),q-float(i));}
// is a thing of size r at e from the eye quite outside this picture?
bool out0(vec3 e,float r){float z=dot(e,uF.xyz)*1.06+r*1.5+.3;return abs(dot(e,uR.xyz))>z||abs(dot(e,uU.xyz))>z;}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
// light scattered towards the eye by thin snow in the air; dusty2 gives the part of the sun and the part of the sky
void dusty2(vec3 P,vec3 V,float s,out vec3 a,out vec3 b){float c=-dot(L_SUN,V);a=.80*sunAt(P)*s*(.13*hg(c,.68)+.16);b=.80*ambient(vec3(0,.3,0))*.27+sunAt(P)*s*.03;}
vec3 dusty(vec3 P,vec3 V,float s,float thick){float c=-dot(L_SUN,V);return .80*(sunAt(P)*s*(.10*hg(c,.72)*mix(1.,.6,thick)+.13)+ambient(vec3(0,.3,0))*.26);}
`;
const V_PUFF = WAY + /*glsl*/`in vec4 iS;out vec2 u;flat out vec4 c;flat out vec3 sd,am;flat out vec2 l2;out float hy;
#if RIDGE==1||RIDGE==3
in vec4 iR;
#endif
#if RIDGE==3
uniform highp sampler2D tG;
#endif
void main(){
  vec3 h=h31(iS.x*17.3+1.),P;float r,al,st=1.,age,life;vec2 ax=vec2(1,0);
#if RIDGE==3
  // iR = slide, place in it, when it breaks loose, size; its way down stands in tG: x, y, z, metres from the start
  float a3=G.w-iR.z,u3=iR.y,v3=clamp(1.2+2.2*a3,0.,13.),run=max(a3,0.)*v3*.5,back=u3*u3*26.*sat(a3*.25);life=9.;age=a3-back/9.;
  float dd=clamp(run-back,0.,126.);int i3=int(dd*.5);vec4 p3=mix(texelFetch(tG,ivec2(i3,int(iR.x)),0),texelFetch(tG,ivec2(i3+1,int(iR.x)),0),fract(dd*.5));
  P=p3.xyz+(h-.5)*vec3(1.6+.05*dd,0,1.6+.05*dd)*1.6;r=(.35+.035*dd+.10*max(a3-3.,0.))*(.6+.8*h.y);P.y=land(P.xz)+r*.35+.10*max(a3-4.,0.)*h.z;P+=vec3(W[10].x,0,W[10].y)*max(a3-5.,0.)*.5;
  al=iR.w*.75*smoothstep(0.,.5,a3)*smoothstep(15.,5.,a3)*(1.-.5*u3);if(a3<0.||a3>15.)al=0.;
#elif RIDGE==2
  // a square of 150 m that goes with him; the streaks run with the wind
  life=2.6;float q=uTime/life+h.x,k=floor(q);age=(q-k)*life;h=h31(iS.x*17.3+k*3.7+1.);vec2 b2=vec2(150.),p2=h.xy*b2+vec2(W[10].x,W[10].y)*age*6.5;p2=G.xz+(fract((p2-G.xz)/b2)-.5)*b2;
  float hi=max(1.-smoothstep(330.,540.,p2.y),.7*smoothstep(1600.,1625.,p2.y));P=vec3(p2.x,land(p2)+.10,p2.y);r=.30+.35*h.z;st=5.;
  al=hi*.20*smoothstep(0.,.7,age)*smoothstep(life,1.5,age)*smoothstep(.40,.62,noi(vec3(p2*.012-W[10].xy*uTime*.09,.8),0.).r)*smoothstep(75.,55.,length(p2-G.xz))*max(smoothstep(50.,45.,G.w),smoothstep(126.,130.,G.w));ax=vec2(W[10].x,W[10].y)*6.;
#elif RIDGE==1
  // a gust runs along the crest; the veil starts at the crest, dives into the lee and thins out
  life=3.4+1.6*h.y;float q=uTime/life+h.x,k=floor(q);age=(q-k)*life;h=h31(iS.x*17.3+k*3.7+1.);vec3 w=vec3(W[10].x,0,W[10].y)*(5.+3.5*h.z);
  float gu=.35+.65*smoothstep(.35,.7,noi(vec3(iR.xz*.006-W[10].xy*uTime*.05,.4),0.).r);
  P=iR.xyz+vec3(0,.1+.3*h.y,2.*(h.x-.5)*2.)+w*age;float g=land(P.xz);P.y=mix(P.y,max(P.y-age*age*.35,g+.5),.85)+age*.25;r=.7+age*(.75+.5*h.y);st=2.6;
  al=iR.w*gu*.17*smoothstep(0.,.35,age)*smoothstep(life,life*.35,age)*smoothstep(131.,125.,G.w)*max(smoothstep(54.5,51.,G.w),smoothstep(67.5,71.,G.w));if(abs(P.z-uC.z-60.)>230.||abs(P.x-uC.x)>140.)al=0.;ax=w.xz;
#else
  float n=iS.y,t=G.w;life=5.2;float q=t/life-n,k=floor(q);age=(q-k)*life;float b=t-age;h=h31(iS.x*17.3+k*3.7+1.);vec3 h2=h31(iS.x*5.1+k*9.1+40.);
  vec4 a=way(b),v=way2(b);float T=a.w,out1=T>0.?-1.:1.,str=sat(abs(T)*1.15)*v.z;if(b<0.)str=0.;vec2 f=normalize(v.xy+vec2(0,.01)),sd1=vec2(f.y,-f.x);
  // most snow leaves the outer ski, low and to the side; a little boils up behind him all the time
  float side=h.x<.82?out1:-out1,sp=length(v.xy);float on=step(.80,fract(h.x*7.13)),fo=f.y*0.+h2.z*1.0;vec3 u0=vec3(sd1*side*(1.2+4.6*h.y*str+5.*h.y*v.w)+f*sp*mix(.12+.34*h2.x,.88,on),1.).xzy;u0.y=.5+3.4*str*h.z*(.5+.5*h2.y)+v.w*4.;
  float e=(1.-exp(-2.3*age))/2.3;P=a.xyz+vec3(sd1.x*side*.25+f.x*fo,.05,sd1.y*side*.25+f.y*fo)+u0*e+vec3(W[10].x,.0,W[10].y)*1.5*max(age-.4,0.)*smoothstep(0.,2.5,age);
  P.y-=.16*max(age-.5,0.)*(1.+.5*h.z);float g=land(P.xz);r=.16+.62*e*(1.+1.3*str*h2.z)+.13*age;P.y=max(P.y,g+r*.45);life=mix(life,1.1,on);
  al=(.06+.94*str)*v.z*smoothstep(0.,.08,age)*pow(max(1.-age/life,0.),1.3)*mix(1.,.42,smoothstep(.2,1.8,age))+v.w*.8*smoothstep(life,1.,age);r*=1.+.6*v.w;al*=smoothstep(142.,138.,t);
#endif
  vec3 e0=P-eyeP();float D=length(e0);if(al<=.004||out0(e0,r*(st>1.?3.:1.3))){gl_Position=vec4(2,2,2,1);u=vec2(0);c=vec4(0);sd=am=vec3(0);l2=vec2(0);hy=0.;return;}
  #if RIDGE==2
  al*=smoothstep(2.,7.,D);
#endif
  al*=smoothstep(.7+r*.4,2.6+r,D); // faint near the eyes
  vec2 n2=position.xy;float a0=h.z*6.28+age*(h.x-.5)*.5;
  vec3 dx=uR.xyz,dy=uU.xyz;
  // flat pictures that face the eye, not the picture plane, so nothing changes where the faces of the film meet
  vec3 fw=e0/D;dx=normalize(cross(vec3(0,1,0),fw));dy=cross(fw,dx);
#if RIDGE==1||RIDGE==2
  vec3 wd=vec3(ax.x,-.25*length(ax),ax.y);
#if RIDGE==2
  wd.y=(land(P.xz+ax*.2)-land(P.xz))*5.;
#endif
 vec2 q2=vec2(dot(wd,dx),dot(wd,dy));float l=length(q2);st=1.+(st-1.)*l/length(wd);q2=l>.001?q2/l:vec2(1,0);vec2 m=n2.x*q2*st+n2.y*vec2(-q2.y,q2.x);
#else
  vec2 m=vec2(n2.x*cos(a0)-n2.y*sin(a0),n2.x*sin(a0)+n2.y*cos(a0));
#endif
  vec3 X=P+(dx*m.x+dy*m.y)*r*1.25;hy=X.y-land(X.xz);
  float s=valley(P)*shadow(P);vec3 a1,b1;dusty2(P,-fw,s,a1,b1);am=haze(b1,P);c=vec4(haze(a1+b1,P)-am,al);l2=vec2(dot(L_SUN,dx),dot(L_SUN,dy));
#if RIDGE==0||RIDGE==3
  l2=vec2(l2.x*cos(a0)+l2.y*sin(a0),-l2.x*sin(a0)+l2.y*cos(a0));
#endif

  u=n2;sd=vec3(h.xy*7.,age*.10+h.z*5.);gl_Position=al>.004?proj(X):vec4(2,2,2,1);
}`;
const F_PUFF = /*glsl*/`in vec2 u;flat in vec4 c;flat in vec3 sd,am;flat in vec2 l2;in float hy;
void main(){
  float d=dot(u,u);if(d>1.)discard;
  // billows; what faces the sun is bright, what lies behind is blue
  vec3 q=vec3(u*.20,sd.z)+vec3(sd.xy,0);vec4 n=noi(q,0.),m=noi(vec3(u*.62+sd.yx,sd.z*1.7),0.);float n1=noi(q+vec3(l2*.045,.02),0.).r;
  float k=1.-d,f=n.r*1.35+m.g*.75,a=sat((k*1.6+f-1.42)*1.05);a*=a*(1.5-.5*a);a*=c.a*smoothstep(0.,.35,hy+.10);
  float li=sat(.58+(n.r-n1)*2.6+dot(u,l2)*.38+(m.g-.5)*.35);li=mix(li,1.,.35*(1.-a));
  o=vec4((am+c.rgb*li*1.35)*a,a);
}`;
const V_GRAIN = WAY + /*glsl*/`in vec4 iS;out vec2 u;flat out vec4 c;
void main(){
  vec3 h=h31(iS.x*13.7+2.),P,vel;float s0,al;
#if DUST
  // a box of 16 m that goes with him; the crystals themselves stay where they are but for a slow drift
  vec3 bx=vec3(26,14,26),p0=h*bx+vec3(W[10].x,-.12,W[10].y)*vec3(.5,1,.5)*uTime;P=G.xyz+vec3(0,2.2,3)+(fract((p0-G.xyz)/bx)-.5)*bx;if(out0(P-eyeP(),.3)){gl_Position=vec4(2,2,2,1);u=vec2(0);c=vec4(0);return;}vel=vec3(W[10].x,-.1,W[10].y)*.5+M.xyz*48.*.55;
  vec3 e=P-eyeP();float D=length(e),cs=dot(e/D,L_SUN);s0=.0011+.0012*h.x;float tw=sin(uTime*(2.+4.*h.y)+h.z*40.);
  al=(.04+1.7*pow(max(cs,0.),20.)+.6*smoothstep(.90,.925,cs)*smoothstep(.945,.925,cs))*(.35+.65*tw*tw)*smoothstep(2.,5.,D)*smoothstep(13.,8.,D)/(1.+length(M)*7.);
#else
  float life=1.7,q=G.w/life-iS.y,k=floor(q),age=(q-k)*life,b=G.w-age;h=h31(iS.x*13.7+k*3.1+2.);vec3 h2=h31(iS.x*4.9+k*7.7+9.);vec4 a=way(b),v=way2(b);
  float T=a.w,o1=T>0.?-1.:1.,str=sat(abs(T)*1.2)*v.z;if(b<0.)str=0.;vec2 f=normalize(v.xy+vec2(0,.01)),sd=vec2(f.y,-f.x);float side=h.x<.85?o1:-o1,sp=length(v.xy);
  vec3 u0=vec3(sd*side*(1.+5.5*h.y*str)+f*sp*(.2+.55*h2.x),1.).xzy;u0.y=.6+4.2*str*h.z+v.w*3.;float dr=.9,e1=(1.-exp(-dr*age))/dr;
  P=a.xyz+vec3(sd.x*side*.2,.02,sd.y*side*.2)+f.xyy*vec3(1,0,0)*(h2.y-.3)*.8+vec3(0,0,f.y)*(h2.y-.3)*.8+u0*e1;P.y-=(9.8/dr)*(age-e1);if(str+v.w<.02+.5*h2.x||out0(P-eyeP(),.4)){gl_Position=vec4(2,2,2,1);u=vec2(0);c=vec4(0);return;}vel=u0*exp(-dr*age);vel.y-=9.8*e1;
  vec3 e=P-eyeP();float D=length(e),cs=dot(e/D,L_SUN);s0=.0016+.007*h2.z*h2.z*h2.z*h2.z;al=smoothstep(0.,.03,age)*step(land(P.xz)-.05,P.y)*smoothstep(.9,2.2,D)*(.75+.6*pow(max(cs,0.),6.));
#endif
  // the streak it draws while the shutter is open
  vec3 z=(vel/48.-M.xyz)*.5,fw=e/D;float pw=pix(D)*.75,w=max(s0,pw);al*=min(1.,s0*s0/(w*w)*3.);
  z-=fw*dot(z,fw);float l=length(z);vec3 ld=l>1e-5?z/l:normalize(cross(fw,vec3(0,1,0))),sw=normalize(cross(ld,fw));al*=mix(1.,2.*w/(l+2.*w),.6);
  vec3 X=P+ld*(position.x*(w+l*.5))+sw*position.y*w;u=position.xy;
  float s=valley(P)*shadow(P);
#if DUST
  c=vec4(glow(sunAt(P)*s*.9,P),al);
#else
  c=vec4(haze(dusty(P,-fw,s,.2)*1.15,P),al);
#endif
  gl_Position=al>.003?proj(X):vec4(2,2,2,1);
}`;
const F_GRAIN = /*glsl*/`in vec2 u;flat in vec4 c;
void main(){float a=c.a*(1.-u.y*u.y)*(1.-u.x*u.x);
#if DUST
  o=vec4(c.rgb*a,0);
#else
  a=min(a,1.);o=vec4(c.rgb*a,a);
#endif
}`;

const V_SHAFT = /*glsl*/`out vec3 P;out vec2 q;out float r;void main(){
  float a=atan(L_SUN.x,L_SUN.z)+position.x,b=position.y;vec3 d=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));r=position.z;P=eyeP()+d*r;q=vec2(position.x/.95,(b-.16)/.42);gl_Position=proj(P);}`;
const F_SHAFT = /*glsl*/`uniform vec4 G;in vec3 P;in vec2 q;in float r;
void main(){vec3 d=normalize(P-eyeP());float c=dot(d,L_SUN);vec3 s=vec3(dot(vec4(P,1),W[17]),dot(vec4(P,1),W[18]),dot(vec4(P,1),W[19]))*.5+.5;s.z-=.0007;
  float l=textureLod(tSf,s,0.),k=smoothstep(835.,900.,P.z)*smoothstep(1500.,1440.,P.z),h=P.y-land(P.xz),n=noi(vec3(P.x*.022,P.y*.03+uTime*.01,P.z*.022),0.).r;
  l*=valley(P)*k*smoothstep(26.,6.,h)*(.35+1.3*n)*smoothstep(1.,.55,abs(q.x))*smoothstep(1.,.5,abs(q.y))*smoothstep(72.,75.,G.w)*smoothstep(118.5,110.,G.w);
  o=vec4(sunAt(P)*l*(.0035+.030*pow(max(c,0.),10.))*sqrt(r)*.30,0);}`;

export function createPowder(ctx, land, un) {
  const objects = [], jobs = [], quad = (n, extra, k = 1) => { const g = new InstancedBufferGeometry(), v = [], I = [];
    // k x k pieces: big puffs near him must bend with the faces of the film, or thin lines show where these meet
    for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) v.push(i / k * 2 - 1, j / k * 2 - 1, 0); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const b = j * (k + 1) + i; I.push(b, b + 1, b + k + 2, b, b + k + 2, b + k + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = i; a[i * 4 + 1] = i / n; a[i * 4 + 2] = 1; a[i * 4 + 3] = ctx.rnd(); } g.setAttribute('iS', new InstancedBufferAttribute(a, 4)); for (const k in extra) g.setAttribute(k, new InstancedBufferAttribute(extra[k], 4)); g.instanceCount = n; return g; };
  const NW = LEN * HZ + 1, wt = () => { const t = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; return t; }, tW = wt(), tW2 = wt(), u = { ...un, tW: { value: tW }, tW2: { value: tW2 } };
  jobs.push(() => {
    const A = new Float32Array(NW * 4), B = new Float32Array(NW * 4), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, t1 = when(AIR[1]);
    for (let i = 0; i < NW; i++) { const t = i / HZ, z = dist(t), z1 = dist(Math.min(LEN, t + .1)), z0 = dist(Math.max(0, t - .1)), q = 1 / Math.max(.02, Math.min(LEN, t + .1) - Math.max(0, t - .1)), k = i * 4;
      A[k] = land.skiX(z); A[k + 1] = Math.max(feet(t), ground(land.skiX(z), z)); if (z > AIR[0] && z < AIR[1]) A[k + 1] = feet(t); A[k + 2] = z; A[k + 3] = land.turn(z);
      const air = z > AIR[0] - .5 && z < AIR[1] ? 0 : 1, cave = 1 - .92 * sm(590, 602, z) * (1 - sm(724, 736, z)), ice = 1 - .85 * sm(1575, 1610, z), crash = Math.exp(-(((t - t1 - .12) / .16) ** 2)); // crash = the landing
      B[k] = (land.skiX(z1) - land.skiX(z0)) * q; B[k + 1] = (z1 - z0) * q; B[k + 2] = air * cave * ice * Math.min(1, speed(t) / 9); B[k + 3] = crash; }
    for (const [t, d] of [[tW, A], [tW2, B]]) { t.image = { data: d, width: NW, height: 1 }; t.needsUpdate = true; } });
  const puff = ctx.mesh(quad(900, null, 6), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 0', uniforms: u }), ORD.MIX);
  const veil = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 1', uniforms: u }), ORD.MIX - 1);
  const grain = ctx.mesh(quad(3600), ctx.mat({ vs: V_GRAIN, fs: F_GRAIN, blend: 'mix', side: 'both', defs: '#define DUST 0', uniforms: u }), ORD.MIX + 1);
  const dust = ctx.mesh(quad(2200), ctx.mat({ vs: V_GRAIN, fs: F_GRAIN, blend: 'add', side: 'both', defs: '#define DUST 1', uniforms: u }), ORD.ADD);
  const drift = ctx.mesh(quad(420, null, 3), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 2', uniforms: u }), ORD.MIX - 2);
  // the slides: second, metres along the run, metres to the left, size
  const SL = [[17.5, 128, 52, .8], [24.2, 236, 66, 1], [31, 338, 58, .9], [43, 508, 62, .8], [116.5, 1352, 90, 1]], NG = 110, tG = wt(); u.tG = { value: tG };
  const sluff = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 3', uniforms: u }), ORD.MIX - 1);
  jobs.push(() => { const D = new Float32Array(65 * SL.length * 4), iR = new Float32Array(SL.length * NG * 4); SL.forEach(([t, s, off, k], j) => {
    let x = mid(s) - off, z = s; for (let i = 0; i < 65; i++) { const y = ground(x, z), a = (j * 65 + i) * 4; D[a] = x; D[a + 1] = y; D[a + 2] = z; D[a + 3] = i * 2; const e = 2.5, gx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), gz = (ground(x, z + e) - ground(x, z - e)) / (2 * e), l = Math.hypot(gx, gz) || 1; const w = Math.min(1, Math.max(0, (Math.abs(x - mid(z)) - 9) / 12)); x -= gx / l * 2 * w; z -= gz / l * 2 * w; }
    for (let i = 0; i < NG; i++) iR.set([j, i / NG, t, k], (j * NG + i) * 4); }); tG.image = { data: D, width: 65, height: SL.length }; tG.needsUpdate = true; sluff.geometry = quad(SL.length * NG, { iR }, 4); });
  const shaft = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_SHAFT, fs: F_SHAFT, blend: 'add', side: 'both', uniforms: u }), ORD.SHAFT);
  jobs.push(() => { const p = [], I = []; for (const r of [6, 9, 13, 19, 27, 38, 54]) { const b = p.length / 3; for (let j = 0; j <= 12; j++) for (let i = 0; i <= 26; i++) p.push((i / 13 - 1) * .95, .16 + (j / 6 - 1) * .42, r); for (let j = 0; j < 12; j++) for (let i = 0; i < 26; i++) { const a = b + j * 27 + i; I.push(a, a + 1, a + 28, a, a + 28, a + 27); } } const g = ctx.empty(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(I); g.setDrawRange(0, I.length); shaft.geometry = g; });
  objects.push(shaft, drift, veil, sluff, puff, grain, dust);
  jobs.push(() => { // the crest of the rim on the right: the highest place within 100 m, every 2 m
    const R = []; for (let z = 20; z < 1560; z += 2) { let h = -1e9, x = 0; for (let o = 14; o < 100; o += .75) { const y = ground(mid(z) + o, z); if (y > h) { h = y; x = o; } } const lee = h - ground(mid(z) + x - 12, z); if (lee < 2.2) continue; for (let k = 0; k < 9; k++) R.push(mid(z) + x + 1, h, z, Math.min(1, (lee - 1.6) / 5)); }
    veil.geometry = quad(R.length / 4, { iR: new Float32Array(R) }, 4); });
  const T = { puff: [8, 142], sluff: [17, 132], shaft: [72, 118.5], ice: [54.5, 67.5] };
  return { objects, jobs, update(t) { const on = (a) => t > a[0] && t < a[1]; puff.visible = grain.visible = on(T.puff); sluff.visible = on(T.sluff); shaft.visible = on(T.shaft); veil.visible = t < 131 && !on(T.ice); drift.visible = (t < 50 || t > 126); dust.visible = !on(T.ice); } };
}
