// The powder in the air. Everything is a function of the clock alone: a puff that was thrown up at second b by the skis is where it must be now, whatever
// was drawn before, so films made in pieces fit together.
//   PLUME   900 puffs thrown out by the skis, most at the height of a turn; they rise, open and hang behind him for some 5 s, carried by the wind
//   GRAINS  3600 single clumps and crystals in the same throw, on ballistic curves, drawn as short streaks (the shutter is open for a 48th of a second)
//   RIDGE   snow blown over the cornices on the right towards him (wind of air.js), long veils lit from behind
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
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
// light scattered towards the eye by thin snow in the air; dusty2 gives the part of the sun and the part of the sky
void dusty2(vec3 P,vec3 V,float s,out vec3 a,out vec3 b){float c=-dot(L_SUN,V);a=.80*sunAt(P)*s*(.13*hg(c,.68)+.16);b=.80*ambient(vec3(0,.3,0))*.27+sunAt(P)*s*.03;}
vec3 dusty(vec3 P,vec3 V,float s,float thick){float c=-dot(L_SUN,V);return .80*(sunAt(P)*s*(.10*hg(c,.72)*mix(1.,.6,thick)+.13)+ambient(vec3(0,.3,0))*.26);}
`;
const V_PUFF = WAY + /*glsl*/`in vec4 iS;out vec2 u;flat out vec4 c;flat out vec3 sd,am;flat out vec2 l2;out float hy;
#if RIDGE
in vec4 iR;
#endif
void main(){
  vec3 h=h31(iS.x*17.3+1.),P;float r,al,st=1.,age,life;vec2 ax=vec2(1,0);
#if RIDGE
  // a gust runs along the crest; the veil starts at the crest, dives into the lee and thins out
  life=3.4+1.6*h.y;float q=uTime/life+h.x,k=floor(q);age=(q-k)*life;h=h31(iS.x*17.3+k*3.7+1.);vec3 w=vec3(W[10].x,0,W[10].y)*(5.+3.5*h.z);
  float gu=.35+.65*smoothstep(.35,.7,noi(vec3(iR.xz*.006-W[10].xy*uTime*.05,.4),0.).r);
  P=iR.xyz+vec3(0,.1+.3*h.y,2.*(h.x-.5)*2.)+w*age;float g=land(P.xz);P.y=mix(P.y,max(P.y-age*age*.35,g+.5),.85)+age*.25;r=.7+age*(.75+.5*h.y);st=2.6;
  al=iR.w*gu*.17*smoothstep(0.,.35,age)*smoothstep(life,life*.35,age);if(abs(P.z-uC.z-60.)>230.||abs(P.x-uC.x)>140.)al=0.;ax=w.xz;
#else
  float n=iS.y,t=G.w;life=5.2;float q=t/life-n,k=floor(q);age=(q-k)*life;float b=t-age;h=h31(iS.x*17.3+k*3.7+1.);vec3 h2=h31(iS.x*5.1+k*9.1+40.);
  vec4 a=way(b),v=way2(b);float T=a.w,out1=T>0.?-1.:1.,str=sat(abs(T)*1.15)*v.z;if(b<0.)str=0.;vec2 f=normalize(v.xy+vec2(0,.01)),sd1=vec2(f.y,-f.x);
  // most snow leaves the outer ski, low and to the side; a little boils up behind him all the time
  float side=h.x<.82?out1:-out1,sp=length(v.xy);float on=step(.80,fract(h.x*7.13)),fo=f.y*0.+h2.z*1.0;vec3 u0=vec3(sd1*side*(1.2+4.6*h.y*str)+f*sp*mix(.12+.34*h2.x,.88,on),1.).xzy;u0.y=.5+3.4*str*h.z*(.5+.5*h2.y)+v.w*4.;
  float e=(1.-exp(-2.3*age))/2.3;P=a.xyz+vec3(sd1.x*side*.25+f.x*fo,.05,sd1.y*side*.25+f.y*fo)+u0*e+vec3(W[10].x,.0,W[10].y)*1.5*max(age-.4,0.)*smoothstep(0.,2.5,age);
  P.y-=.16*max(age-.5,0.)*(1.+.5*h.z);float g=land(P.xz);r=.16+.62*e*(1.+1.3*str*h2.z)+.13*age;P.y=max(P.y,g+r*.45);life=mix(life,1.1,on);
  al=(.06+.94*str)*v.z*smoothstep(0.,.08,age)*pow(max(1.-age/life,0.),1.3)*mix(1.,.42,smoothstep(.2,1.8,age))+v.w*.3*smoothstep(life,1.,age);
#endif
  vec3 e0=P-eyeP();float D=length(e0);
  al*=smoothstep(.7+r*.4,2.6+r,D); // faint near the eyes
  vec2 n2=position.xy;float a0=h.z*6.28+age*(h.x-.5)*.5;
  vec3 dx=uR.xyz,dy=uU.xyz;
  // flat pictures that face the eye, not the picture plane, so nothing changes where the faces of the film meet
  vec3 fw=e0/D;dx=normalize(cross(vec3(0,1,0),fw));dy=cross(fw,dx);
#if RIDGE
  vec3 wd=vec3(ax.x,-.25*length(ax),ax.y);vec2 q2=vec2(dot(wd,dx),dot(wd,dy));float l=length(q2);st=1.+1.8*l/length(wd);q2=l>.001?q2/l:vec2(1,0);vec2 m=n2.x*q2*st+n2.y*vec2(-q2.y,q2.x);
#else
  vec2 m=vec2(n2.x*cos(a0)-n2.y*sin(a0),n2.x*sin(a0)+n2.y*cos(a0));
#endif
  vec3 X=P+(dx*m.x+dy*m.y)*r*1.25;hy=X.y-land(X.xz);
  float s=valley(P)*shadow(P);vec3 a1,b1;dusty2(P,-fw,s,a1,b1);am=haze(b1,P);c=vec4(haze(a1+b1,P)-am,al);l2=vec2(dot(L_SUN,dx),dot(L_SUN,dy));
#if !RIDGE
  l2=vec2(l2.x*cos(a0)+l2.y*sin(a0),-l2.x*sin(a0)+l2.y*cos(a0));
#endif

  u=n2;sd=vec3(h.xy*7.,age*.10+h.z*5.);gl_Position=al>.004?proj(X):vec4(2,2,2,1);
}`;
const F_PUFF = /*glsl*/`in vec2 u;flat in vec4 c;flat in vec3 sd,am;flat in vec2 l2;in float hy;
void main(){
  float d=dot(u,u);if(d>1.)discard;
  // billows; what faces the sun is bright, what lies behind is blue
  vec3 q=vec3(u*.20,sd.z)+vec3(sd.xy,0);vec4 n=noi(q,0.),m=noi(vec3(u*.62+sd.yx,sd.z*1.7),0.);float n1=noi(q+vec3(l2*.045,.02),0.).r;
  float k=1.-d,f=n.r*1.35+m.g*.75,a=sat((k*1.75+f-1.55)*1.5);a*=a*(1.5-.5*a);a*=c.a*smoothstep(0.,.35,hy+.10);
  float li=sat(.55+(n.r-n1)*3.2+dot(u,l2)*.35+(m.g-.5)*.5);li=mix(li,1.,.35*(1.-a));
  o=vec4((am+c.rgb*li*1.35)*a,a);
}`;
const V_GRAIN = WAY + /*glsl*/`in vec4 iS;out vec2 u;flat out vec4 c;
void main(){
  vec3 h=h31(iS.x*13.7+2.),P,vel;float s0,al;
#if DUST
  // a box of 16 m that goes with him; the crystals themselves stay where they are but for a slow drift
  vec3 bx=vec3(26,14,26),p0=h*bx+vec3(W[10].x,-.12,W[10].y)*vec3(.5,1,.5)*uTime;P=G.xyz+vec3(0,2.2,3)+(fract((p0-G.xyz)/bx)-.5)*bx;vel=vec3(W[10].x,-.1,W[10].y)*.5+M.xyz*48.*.55;
  vec3 e=P-eyeP();float D=length(e),cs=dot(e/D,L_SUN);s0=.0011+.0012*h.x;float tw=sin(uTime*(2.+4.*h.y)+h.z*40.);
  al=(.04+1.7*pow(max(cs,0.),20.)+.6*smoothstep(.90,.925,cs)*smoothstep(.945,.925,cs))*(.35+.65*tw*tw)*smoothstep(2.,5.,D)*smoothstep(13.,8.,D)/(1.+length(M)*7.);
#else
  float life=1.7,q=G.w/life-iS.y,k=floor(q),age=(q-k)*life,b=G.w-age;h=h31(iS.x*13.7+k*3.1+2.);vec3 h2=h31(iS.x*4.9+k*7.7+9.);vec4 a=way(b),v=way2(b);
  float T=a.w,o1=T>0.?-1.:1.,str=sat(abs(T)*1.2)*v.z;if(b<0.)str=0.;vec2 f=normalize(v.xy+vec2(0,.01)),sd=vec2(f.y,-f.x);float side=h.x<.85?o1:-o1,sp=length(v.xy);
  vec3 u0=vec3(sd*side*(1.+5.5*h.y*str)+f*sp*(.2+.55*h2.x),1.).xzy;u0.y=.6+4.2*str*h.z+v.w*3.;float dr=.9,e1=(1.-exp(-dr*age))/dr;
  P=a.xyz+vec3(sd.x*side*.2,.02,sd.y*side*.2)+f.xyy*vec3(1,0,0)*(h2.y-.3)*.8+vec3(0,0,f.y)*(h2.y-.3)*.8+u0*e1;P.y-=(9.8/dr)*(age-e1);vel=u0*exp(-dr*age);vel.y-=9.8*e1;
  vec3 e=P-eyeP();float D=length(e),cs=dot(e/D,L_SUN);s0=.0016+.007*h2.z*h2.z*h2.z*h2.z;al=smoothstep(0.,.03,age)*step(land(P.xz)-.05,P.y)*step(.02+.5*h2.x,str+v.w)*smoothstep(.9,2.2,D)*(.75+.6*pow(max(cs,0.),6.));
#endif
  // the streak it draws while the shutter is open
  vec3 z=(vel/48.-M.xyz)*.9,fw=e/D;float pw=pix(D)*.75,w=max(s0,pw);al*=min(1.,s0*s0/(w*w)*3.);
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

export function createPowder(ctx, land, un) {
  const objects = [], jobs = [], quad = (n, extra) => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = i; a[i * 4 + 1] = i / n; a[i * 4 + 2] = 1; a[i * 4 + 3] = ctx.rnd(); } g.setAttribute('iS', new InstancedBufferAttribute(a, 4)); for (const k in extra) g.setAttribute(k, new InstancedBufferAttribute(extra[k], 4)); g.instanceCount = n; return g; };
  const NW = LEN * HZ + 1, wt = () => { const t = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; return t; }, tW = wt(), tW2 = wt(), u = { ...un, tW: { value: tW }, tW2: { value: tW2 } };
  jobs.push(() => {
    const A = new Float32Array(NW * 4), B = new Float32Array(NW * 4), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, t1 = when(AIR[1]);
    for (let i = 0; i < NW; i++) { const t = i / HZ, z = dist(t), z1 = dist(Math.min(LEN, t + .1)), z0 = dist(Math.max(0, t - .1)), q = 1 / Math.max(.02, Math.min(LEN, t + .1) - Math.max(0, t - .1)), k = i * 4;
      A[k] = land.skiX(z); A[k + 1] = Math.max(feet(t), ground(land.skiX(z), z)); if (z > AIR[0] && z < AIR[1]) A[k + 1] = feet(t); A[k + 2] = z; A[k + 3] = land.turn(z);
      const air = z > AIR[0] - .5 && z < AIR[1] ? 0 : 1, cave = 1 - .92 * sm(590, 602, z) * (1 - sm(724, 736, z)), ice = 1 - .85 * sm(1575, 1610, z), crash = Math.exp(-(((t - t1 - .12) / .16) ** 2)); // crash = the landing
      B[k] = (land.skiX(z1) - land.skiX(z0)) * q; B[k + 1] = (z1 - z0) * q; B[k + 2] = air * cave * ice * Math.min(1, speed(t) / 9); B[k + 3] = crash; }
    for (const [t, d] of [[tW, A], [tW2, B]]) { t.image = { data: d, width: NW, height: 1 }; t.needsUpdate = true; } });
  const puff = ctx.mesh(quad(900), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 0', uniforms: u }), ORD.MIX);
  const veil = ctx.mesh(ctx.empty(), ctx.mat({ vs: V_PUFF, fs: F_PUFF, blend: 'mix', side: 'both', defs: '#define RIDGE 1', uniforms: u }), ORD.MIX - 1);
  const grain = ctx.mesh(quad(3600), ctx.mat({ vs: V_GRAIN, fs: F_GRAIN, blend: 'mix', side: 'both', defs: '#define DUST 0', uniforms: u }), ORD.MIX + 1);
  const dust = ctx.mesh(quad(2200), ctx.mat({ vs: V_GRAIN, fs: F_GRAIN, blend: 'add', side: 'both', defs: '#define DUST 1', uniforms: u }), ORD.ADD);
  objects.push(veil, puff, grain, dust);
  jobs.push(() => { // the crest of the rim on the right: the highest place within 100 m, every 2 m
    const R = []; for (let z = 20; z < 1560; z += 2) { let h = -1e9, x = 0; for (let o = 14; o < 100; o += .75) { const y = ground(mid(z) + o, z); if (y > h) { h = y; x = o; } } const lee = h - ground(mid(z) + x - 12, z); if (lee < 2.2) continue; for (let k = 0; k < 9; k++) R.push(mid(z) + x + 1, h, z, Math.min(1, (lee - 1.6) / 5)); }
    veil.geometry = quad(R.length / 4, { iR: new Float32Array(R) }); });
  return { objects, jobs };
}
