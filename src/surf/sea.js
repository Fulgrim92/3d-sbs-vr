// The light of The Wave: a clear morning in the trade winds of the South Seas, the sun half an hour or so up, low over the open ocean ahead and a little to
// the left, so that it shines through the wave towards the surfer. Sky, sunlight, air and the water, above and below, in one place.
// It takes the place of water.js for DIVE 5: ctx.water is this object, and modules are written exactly like the ocean and the mountain ones.
//
// GLSL every module can call (vertex or fragment shader); linear light, exposure is already in:
//   vec3 shade(vec3 albedo, vec3 P, vec3 N, vec3 V, float gloss, float translucency, vec3 emission)
//        the whole look of a surface. Knows by itself whether P is in the air or under water (P.y < gTop, normally 0) and whether the eye is: above water sun,
//        sky, highlight and haze; below it sunlight with moving caustics, blue light all round, and the colour of the water on the way to the eye.
//        Set these globals first if you need them: gAO (1 = open), gSun (1; your own shadow), gRim (1), gWrap (0), gCau (1; caustics), gTop (0; height of the
//        water there), gIn (-1 = work it out; else metres of water between P and the eye, for things inside the wave seen from the air)
//   vec3 haze(vec3 colour, vec3 P)       any colour seen through air or water between P and the eye
//   vec3 glow(vec3 emission, vec3 P)     light sent out by a thing, dimmed on its way (blend 'add')
//   vec3 sky(vec3 dir)                   the sky with its clouds, without the sun's disc;   skyB(dir, b) the same, blurred: b = 0 sharp .. 8 one soft glow
//   vec3 waterLight(vec3 dir)            what the open water looks like in a direction, seen from inside
//   vec3 sunAt(vec3 P)                   sunlight at P (under water without the pattern)       float caustic(vec3 P, float soft)  the pattern, mean 1
//   vec3 ambient(vec3 N)                 light from sky and sea on a surface in the air        vec3 wind(vec3 P) air speed in m/s
//   L_SUN direction to the sun in the air    L_WATER the same under water    WET 1. when the eye is under water    SHORE metres the frame has travelled (world x = P.x + SHORE)
// JS: water.sun (Float32Array xyz), water.age (seconds since arrival), water.wet, water.windDir [x, z], water.wind(x, z, t), water.uniforms.
//
// Sources: Rayleigh, Mie and ozone coefficients as in peak/air.js (Hillaire 2020). The water is that of the reef that follows (ocean/water.js, dive 0), whose surface lies 8 m above
// its middle; near the surface here everything is that much brighter. Refractive index 1.333.
import { BufferGeometry, WebGLRenderTarget, HalfFloatType, RGBAFormat, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, Scene, Mesh, Camera, RawShaderMaterial, GLSL3, NoBlending } from 'three';
import { ORD, fix } from '../ocean/core.js';
import { createWater, DIVES } from '../ocean/water.js';
import { shore, under, T_IN } from './ride.js';

export const SUN = { azim: -14, elev: 13 }; // degrees: round from +z towards +x (minus = left, the side of the open sea), and above the horizon
export const GLSL_SURF = /*glsl*/`
uniform vec4 W[24];
uniform sampler2D tC,tW,tL,tK;
#define L_SUN W[0].xyz
#define wSurf 0.
#define N_DAY 1.
#define CLOUD_Y 700.
#define L_WATER W[1].xyz
#define wL W[1].xyz
#define wTile W[1].w
#define WET W[0].w
#define SHORE W[2].w
#define AGE W[3].w
#define wC W[2].rgb
#define wK W[3].rgb
#define wG W[4].w
#define wUp W[5].rgb
#define wDown W[6].rgb
float gAO=1.,gSun=1.,gRim=1.,gWrap=0.,gCau=1.,gTop=0.,gIn=-1.,gVeil=1.,gMir=0.,gShadow=1.,gLift=1.;
// ---- the sky, painted once while loading (see F_SKYBAKE)
vec2 skyUV(vec3 d){return vec2(atan(d.x,d.z)*.1591549+.5,sqrt(clamp((asin(clamp(d.y,-1.,1.))*57.29578+2.)/92.,0.,1.)));}
vec3 skyB(vec3 d,float b){return textureLod(tK,skyUV(vec3(d.x,max(d.y,.004),d.z)),b).rgb;}
vec3 sky(vec3 d){return skyB(d,0.);}
vec3 ambient(vec3 N){float u=N.y*.5+.5;return mix(W[10].rgb,W[9].rgb,u*u*(3.-2.*u))+W[11].rgb*(dot(N.xz,normalize(L_SUN.xz))*.5);}
vec3 through(vec3 P){return exp(-distance(P,eyeP())*W[12].rgb);}
vec3 wind(vec3 P){float g=sin(dot(P.xz,W[13].xy)*.21-uTime*1.7)+.6*sin(dot(P.xz,W[13].yx*vec2(1,-1))*.37+uTime*.83+1.);
  return vec3(W[13].x,0,W[13].y)*(W[13].z*(1.+.25*g));}
float shadow(vec3 P){return 1.;}
// ---- the water: the same formulas as in ocean/water.js
float phase(float x){float g=wG,k=1.+g*g-2.*g*x;return .30+.70*(1.-g*g)/(k*sqrt(k));}
vec3 rate(vec3 d){return max(wC-wK*d.y,wC*.12);}
vec3 waterLight(vec3 d){return W[8].rgb*phase(dot(d,wL))*wC/rate(d)*exp(W[7].rgb*d.y*(.33-.67*d.y));}
vec3 sunAt(vec3 P){return P.y<gTop?W[4].rgb*exp(wK*(P.y-gTop)/max(wL.y,.3)):W[14].rgb;}
vec2 cuv(vec3 P){return (vec2(P.x+SHORE,P.z)-wL.xz/wL.y*(P.y-gTop))/wTile;}
float caustic(vec3 P,float soft){
  float dp=max(gTop-P.y,0.),D=distance(P,uC.xyz),b=.0035*dp+soft+.003*D,l=log2(max(b*1.2,pix(D))*256./wTile+1e-6);
  float k=textureLod(tC,cuv(P),max(l,0.)).r;vec2 q=vec2(P.x+SHORE,P.z);
  float gr=.84+.36*sin(q.x*.83+q.y*.47+uTime*.21)*sin(q.y*.71-q.x*.39-uTime*.16);
  k=(k-1.)*gCau*gr*smoothstep(0.,2.5,dp)*exp(-dp*.022);
  return max(1.+(k>0.?k/(1.+.26*k):k*.92),0.);
}
// metres of water between P and the eye
float inWater(vec3 P){
  if(gIn>=0.)return gIn;float D=distance(P,eyeP());if(WET>.5)return D;
  return P.y<gTop?D*clamp((gTop-P.y)/max(uC.y-P.y,.05),0.,1.):0.;}
vec3 veil(vec3 c,vec3 d,float D){return c*exp(-wC*D)+waterLight(d)*(1.-exp(-rate(d)*D));}
vec3 haze(vec3 c,vec3 P){
  vec3 v=P-eyeP();float D=sqrt(dot(v,v)+1e-8),w=inWater(P);vec3 d=v/D;
  if(w>0.){if(WET<.5)d=normalize(vec3(d.xz*.75,min(d.y,-.01)).xzy);c=veil(c,d,w);}
  if(WET<.5){vec3 T=exp(-(D-w)*W[12].rgb);c=c*T+skyB(vec3(d.x,.012,d.z),4.5)*(1.-T);}
  return c;}
vec3 glow(vec3 e,vec3 P){return e*exp(-wC*inWater(P));}
vec3 shade(vec3 a,vec3 P,vec3 N,vec3 V,float gl,float tr,vec3 em){
  float nv=max(dot(N,V),0.),f=pow(1.-nv,5.),up=N.y*.5+.5;vec3 c;
  if(P.y<gTop){
    float nl=dot(N,wL),shin=exp2(3.+6.5*gl);vec3 S=sunAt(P)*caustic(P+N*.004,0.)*gSun*(.35+.65*smoothstep(-.1,.6,nl));
    vec3 amb=mix(wDown,wUp,up*up*(3.-2.*up))*exp(wK*(P.y-gTop+8.)*.8);
    c=a*amb*gAO+S*a*(max((nl+gWrap)/(1.+gWrap),0.)*(1.-.5*tr)+tr*(.22+.45*max(-nl,0.)))*.55*(.4+.6*gAO);
    float nh=max(dot(N,nrm(wL+V)),0.);c+=S*pow(nh,shin)*(.05+f)*(.15+shin*.018)*gl*step(0.,nl);
    vec3 R=reflect(-V,N);c+=waterLight(R)*smoothstep(-.7,.2,R.y)*(.03+.6*f)*gl*gAO+waterLight(-V)*.55*f*gRim*(.35+.65*up);
    return haze(c+em,P);
  }
  float nl=dot(N,L_SUN),d=max((nl+gWrap)/(1.+gWrap),0.),b=tr*max(-nl*.8+.2,0.);vec3 S=W[14].rgb*gSun;
  c=a*(S*(d+b)+ambient(N)*gAO)*.3183;if(tr>0.)c+=a*a*S*b*.35;
  if(gl>0.){vec3 H=normalize(L_SUN+V),R=reflect(-V,N);float p=exp2(1.+9.*gl),k=(p+2.)*.04*pow(max(dot(N,H),0.),p)*(.04+.96*pow(1.-max(dot(V,H),0.),5.))*step(0.,nl)*3.;
    c+=S*k*gl+skyB(vec3(R.x,abs(R.y),R.z),5.*(1.-gl))*(.04+.96*f)*gl*gl*gAO*(R.y<0.?.35:1.);}
  c+=skyB(-V,4.)*f*.30*gRim*gAO;
  return haze(c+em,P);
}
`;

// ---- the sky, painted once: single scattering in clear sea air, trade-wind cumulus marched through a noise volume, thin high cloud
const V_TRI = /*glsl*/`precision highp float;void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
const F_SKYBAKE = /*glsl*/`precision highp float;precision highp sampler3D;uniform sampler3D tN;uniform vec4 S,Z;out vec4 o; // S = direction to the sun, Z = size of the picture
const vec3 BR=vec3(5.8e-3,13.56e-3,33.1e-3),BO=vec3(.65e-3,1.88e-3,.085e-3);const float BM=5.2e-3;
float sat(float x){return clamp(x,0.,1.);}
float hg(float x,float g){float k=1.+g*g-2.*g*x;return .0795775*(1.-g*g)/(k*sqrt(k));}
float el,am;
vec3 sunT(float h){return exp(-(BR*8.*exp(-h/8.)+BM*1.2*exp(-h/1.2)+BO*15.)*am);} // sunlight left at height h (km)
// light of the air over the first D km of the way, and what is left of the light behind it
vec3 air(vec3 d,float D,out vec3 T){
  float c=dot(d,S.xyz),pr=.0596831*(1.+c*c),pm=hg(c,.76)*.92+hg(c,.93)*.08;vec3 s=vec3(0);T=vec3(1);float t0=0.;
  for(int i=0;i<28;i++){float u=(float(i)+1.)/28.,t1=u*u*D,m=(t0+t1)*.5,dt=t1-t0;t0=t1;float h=sqrt((6371.*6371.)+m*m+2.*6371.*m*d.y)-6371.;h=max(h,0.);
    float a=exp(-h/8.),b=exp(-h/1.2);vec3 e=BR*a+BM*1.1*b+BO*max(0.,1.-abs(h-25.)/15.),L=sunT(h);
    vec3 q=BR*a*(L*pr+vec3(.030,.034,.040)*.62)+BM*b*(L*pm+.026),k=exp(-e*dt);s+=T*q*(1.-k)/max(e,vec3(1e-6));T*=k;}
  return s;}
vec4 no(vec3 p,float l){return textureLod(tN,p,l);}
// how much cloud there is at p (km; x and z along the sea, y height). The base is flat at .7 km, the tops swell to 1.5 .. 2.7 km
float dens(vec3 p,float l){
  float h=(p.y-.7)/2.;if(h<0.||h>1.)return 0.;
  vec3 q=p*vec3(1,1.25,1);vec4 a=no(vec3(q.x,0.,q.z)/21.+vec3(.13,.41,.77),0.);float cover=smoothstep(.46,.72,a.r)*.9+.18*a.g;if(cover*1.14*(1.-.72*h)+.12<.1)return 0.; // clear sky costs one look
  vec4 b=no(q/5.4+vec3(.2,.1,.6),0.);
  float r=b.r*.62+b.g*.50-.06,k=cover*1.14*(1.-.72*h)-(1.-r)*1.02+.12;
  k*=smoothstep(0.,.06,h);if(k<=0.)return 0.;
  if(l<.5){vec4 c=no(q/1.55+.3,0.),e=no(q/.52+.7,0.);k-=((1.-c.g)*.26+(1.-e.a)*.10)*(1.-.5*sat(k*3.));}
  return sat(k*5.5);}
void main(){
  vec2 uv=gl_FragCoord.xy/Z.xy;float az=(uv.x-.5)*6.2831853;el=(uv.y*uv.y*92.-2.)/57.29578;
  float se=max(el,.0012),sd=asin(S.y)*57.3;am=1./(S.y+.15*pow(sd+3.885,-1.253));
  vec3 d=vec3(sin(az)*cos(se),sin(se),cos(az)*cos(se));float Ro=6371.,D=-Ro*d.y+sqrt(Ro*Ro*(d.y*d.y-1.)+(Ro+55.)*(Ro+55.));
  vec3 T,c=air(d,D,T);const float E=11.5;c*=E;
  float cs=dot(d,S.xyz);vec3 L=vec3(1.,.95,.88)*E*.245;
  // thin high cloud, combed by the wind
  float th=8.5/max(d.y,.03);if(d.y>.03){vec2 p=d.xz*th;p=mat2(.8,.6,-.6,.8)*p;vec4 a=no(vec3(p.x/90.,p.y/34.,.2),0.),b=no(vec3(p.x/26.+a.r*.3,p.y/7.5+a.g*.4,.6),0.),e=no(vec3(p.x/7.,p.y/2.,.1),0.);
    float k=smoothstep(.45,.85,a.r*.62+b.r*.42)*(.45+.75*b.b+.35*(e.r-.5));k=sat(k)*.62*smoothstep(.03,.16,d.y);
    c=mix(c,L*sunT(8.5)*(.17+.55*hg(cs,.6)+.10*hg(cs,.88))+vec3(.05,.07,.11),k*.75);}
  // the cumulus
  float t0=.7/d.y,t1=2.7/d.y;if(t0<75.){
    t1=min(t1,t0+min(26.,3.+t0*.9));t1=min(t1,78.);const int N=56;float dt=(t1-t0)/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),A=1.,wd=0.,wt=0.;vec3 s=vec3(0);
    float p1=hg(cs,.80)*.42+hg(cs,.30)*.45+hg(cs,-.25)*.30;
    for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=d*t+vec3(40.,0.,11.);p.y+=t*t/12742.;float k=dens(p,0.);if(k<=0.)continue;
      float b=0.,g=.10;for(int n=0;n<4;n++){b+=dens(p+S.xyz*g*(1.+.5*float(n)),1.)*g;g*=2.1;}
      float h=sat((p.y-.7)/2.),be=26.*b,x=k*dt*20.;
      // light straight through, and light scattered many times inside, which goes further and comes from everywhere
      vec3 l=L*sunT(p.y)*(exp(-be)*p1*3.0+exp(-be*.22)*.105+exp(-be*.06)*.035)*(.45+.55*(1.-exp(-k*7.)))+vec3(.105,.140,.205)*(.35+.75*h)+vec3(.035,.045,.055)*(1.-h);
      float a=1.-exp(-x);s+=A*a*l;wd+=A*a*t;wt+=A*a;A*=1.-a;if(A<.012){A=0.;break;}}
    if(wt>0.){vec3 Ta,ai=air(d,wd/wt,Ta)*E;c=c*A+s*Ta+ai*wt;}
  }
  // a band of haze on the horizon hides where sky and sea meet
  o=vec4(max(c,0.),1);
}`;
const V_SKY = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=WET>.5?vec4(2,2,2,1):vec4(n,.9999999,1);}`;
const F_SKY = /*glsl*/`in vec3 r;
void main(){
  vec3 d=normalize(r),c=sky(d);float e=acos(min(dot(d,L_SUN),1.))*57.2958;
  // the sun, and the glow of the air and the eye round it
  c+=W[14].rgb*(smoothstep(.36,.27,e)*14.+.42*exp(-e*.9)+.085*exp(-e*.20));
  o=vec4(c+(ign(gl_FragCoord.xy)-.5)*c*.02,1);
}`;

export function createSurf(ctx, over) {
  const SW = globalThis.__film ? 3072 : 1536, SH = SW / 3; // the film gets a finer sky than a quick look
  const rr = ctx.rr, W = new Float32Array(96), p = { ...DIVES[0], depth: 0, wind: 5, ...SUN, ...over }, sun = new Float32Array(3), wd = [-.94, .34];
  // the moving net of light and the small waves are those of the reef: a stand-in for ctx is enough to get them
  const maps = createWater({ dive: 0, rr, U: ctx.U, mat: () => ({}), mesh: (g) => ({ geometry: g, material: {} }) });
  const tK = new WebGLRenderTarget(SW, SH, { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const uniforms = { W: { value: W }, tC: maps.uniforms.tC, tW: maps.uniforms.tW, tL: maps.uniforms.tL, tK: { value: tK.texture } };
  const a = { p, W, uniforms, surf: 0, objects: [], jobs: [], sun, elev: p.elev, age: 0, day: 1, wet: 0, windDir: wd, wind: () => p.wind, lampFollow: false, light() {}, set, start() { t0 = null; }, update, pre: () => maps.pre(), setQuality() {}, caster() {}, sea: DIVES[0] };
  ctx.water = a; let t0 = 0;
  const v = (i, c, w) => { for (let k = 0; k < 3; k++) W[i * 4 + k] = c[k]; if (w != null) W[i * 4 + 3] = w; };
  function set() {
    const el = p.elev * Math.PI / 180, az = p.azim * Math.PI / 180, ce = Math.cos(el), r = ce / 1.333; sun.set([Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce]);
    v(0, sun); v(1, [Math.sin(az) * r, Math.sqrt(1 - r * r), Math.cos(az) * r], p.tile); v(2, p.c); v(3, p.kd); v(4, [3.6, 3.0, 2.5], p.g); v(5, p.up); v(6, p.down); v(7, p.mood);
    v(9, [1.15, 1.65, 2.45]); v(10, [.42, .75, .95]); v(11, [.75, .55, .30]); v(12, [2.6e-5, 3.6e-5, 6.0e-5]); v(13, [wd[0], wd[1], p.wind]); v(14, [5.3, 4.15, 2.85]);
  }
  set();
  function update(dt, time, cam) {
    if (t0 === null) t0 = time; const t = a.age = time - t0, wet = a.wet = under(t), y = Math.max(-40, Math.min(0, cam[1])) + 8;
    W[3] = wet; W[11] = shore(t); W[15] = t;
    // seen from the air the sea is darker: with the sun this low most of its light is thrown back at the surface
    const g = wet ? 1 : .62; for (let k = 0; k < 3; k++) W[32 + k] = p.sea[k] * Math.exp(p.kd[k] * y) * g;
  }
  const sc = new Scene(), cam = new Camera(), tri = new BufferGeometry(); tri.setDrawRange(0, 3);
  const bake = fix(new Mesh(tri, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_TRI, fragmentShader: F_SKYBAKE, uniforms: { tN: ctx.tN, S: { value: sun }, Z: { value: new Float32Array([SW, SH, 0, 0]) } }, depthTest: false, depthWrite: false, blending: NoBlending, side: 2 })), 0);
  bake.material.uniforms.S.value = new Float32Array(4); sc.matrixAutoUpdate = sc.matrixWorldAutoUpdate = cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false; sc.add(bake);
  const ROWS = 16; for (let i = 0; i < ROWS; i++) { const f = () => { bake.material.uniforms.S.value.set(sun); const h = SH / ROWS; tK.texture.generateMipmaps = i == ROWS - 1; tK.viewport.set(0, 0, SW, SH); tK.scissor.set(0, i * h, SW, h); tK.scissorTest = true; rr.setRenderTarget(tK); rr.render(sc, cam); rr.setRenderTarget(null); }; f.heavy = 1; a.jobs.push(f); }
  const m = ctx.mat({ vs: V_SKY, fs: F_SKY, side: 'both' }); m.depthWrite = false; a.objects.push(ctx.mask(), ctx.mesh(tri, m, ORD.WATER));
  return a;
}
export { T_IN };
