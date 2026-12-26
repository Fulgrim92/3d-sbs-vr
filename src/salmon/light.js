// The light of The Salmon Run: a still morning in early autumn, the sun low up the valley, ahead and a little to the right; mist over the river and in bands along the walls of the
// fjord. Air and water, seen from above and from below, in one place. It takes the place of water.js for DIVE 7: ctx.water is this object, modules are written as for the ocean.
//
// GLSL every module can call (vertex or fragment shader); linear light, exposure is already in:
//   vec3 shade(vec3 albedo, vec3 P, vec3 N, vec3 V, float gloss, float translucency, vec3 emission)
//        the whole look of a surface. Finds out by itself whether P lies in the air or under water (sea, river, pool) and how much water lies between P and the eye. In the air: sun with the
//        shadows of the forest and of the animals, sky light (less of it under the trees), highlight, reflection, mist. Under water: sunlight with moving caustics, water light.
//        Set these globals first if you need them: gAO (1 = open), gSun (1; your own shadow), gRim (1), gWrap (0), gCau (1), gShadow (1; 0 = skip the shadow maps), gLift (1),
//        gTop (-99 = find the height of the water at P; or say it), gWet (0; 1 = wet fur or stone just out of the water: darker and shinier), gMir (0; silver sides of fish, as in the ocean)
//   vec3 haze(vec3 colour, vec3 P)       any colour seen through air, mist and water between P and the eye
//   vec3 glow(vec3 emission, vec3 P)     light sent out by a thing, dimmed on its way (blend 'add')
//   vec3 sky(vec3 dir), skyB(dir, b)     the sky with its clouds, without the sun's disc; b = 0 sharp .. 8 one soft glow
//   vec3 refl(vec3 dir, float b)         what calm water mirrors in this direction: sky, walls, forest and everything marked for it (see mirror), once a frame
//   vec3 waterLight(vec3 dir)            what the open water looks like in a direction, seen from inside
//   vec3 sunAt(vec3 P)                   sunlight at P without shadow and pattern       float caustic(vec3 P, float soft)  the pattern under water, mean 1
//   float shadow(vec3 P)                 1 = in the sun      float open(vec3 P)  how much of the sky the forest leaves free
//   vec3 ambient(vec3 N)                 light from sky and land                        vec3 wind(vec3 P)  air speed in m/s
//   float level(vec2 xz)                 height of the calm water, as water() in ride.js;   float waves(vec2 xz)  the small waves on it, as surface()
//   bool unseen(vec3 P)                  true for what must be left out: what is under water, in the mirror; what stands in the air, seen from under water (the surface shows it)
//   L_SUN direction to the sun, wL the same under water, WET 1. when the eye is under water
// He passes the surface twice, and at the end he stays in it: then every point of the picture is seen either through water or through air, parted by a line that laps up and down,
// as with a camera behind a glass dome (wetOf). haze() and shade() take care of that; only the surfaces of the water themselves have to ask.
// JS, on ctx.water: sun (Float32Array xyz), age (seconds since arrival), windDir [x, z], wet
//   event({ t, x, z, size, kind })  something breaks the surface t seconds after arrival; say it once, at any time before (best in create). kind: 'ring', 'leap' (rings and a crown of
//        drops), 'splash' (white water), 'blow' (breath of a whale; size = metres high), 'breach' (a lot of white water, foam that stays). size = metres. y is optional (height)
//   wake(i, x, z, dx, dz, speed, size)   every frame: number i (0..11) cuts the surface or stands in it; speed 0 in the river = the current streams round it; size 0 = gone
//   mesh.userData.mirror = true          the mesh shows in the mirror of the water; its fragment shader begins with   if(unseen(P))discard;
//   cast: true (or 'cut') in ctx.mat     throws a moving shadow within 22 m of the viewer; material.userData.still = true as well (before ctx.mesh): one that is made once, for all the forest
//
// Sources: Rayleigh, Mie and ozone coefficients as in peak/air.js (Hillaire 2020); the moving net of light is that of ocean/water.js. Refractive index 1.333. Coastal water in British Columbia is
// green and lets one see some 8 to 20 m; the numbers here are chosen for the upper end (estimate).
import { Mesh, BufferGeometry, BufferAttribute, InstancedBufferGeometry, Scene, Camera, WebGLRenderTarget, WebGL3DRenderTarget, WebGLCubeRenderTarget, DepthTexture, LessEqualCompare, UnsignedIntType, UnsignedByteType, HalfFloatType, RGBAFormat, RedFormat, RepeatWrapping, ClampToEdgeWrapping,
  LinearFilter, LinearMipmapLinearFilter, RawShaderMaterial, GLSL3, NoBlending } from 'three';
import { ORD, fix } from '../ocean/core.js';
import { createWater, DIVES } from '../ocean/water.js';
import { SUN, SPLIT, water, surface, lip, ease, ACTS } from './ride.js';

const VOL = [-62, -1.5, 128, 124, 60, 176]; // the box in which the shade of the forest is known: corner and size, metres
export const NRING = 20, NWAKE = 12, NDROP = 48;
export const GLSL_COAST = /*glsl*/`
uniform vec4 W[20];
uniform vec4 Y[12];
uniform vec4 Rg[NRING],Rk[NRING],Wk[NWAKE],Wd[NWAKE];
uniform sampler2D tC,tW,tL,tK;
uniform highp sampler2DShadow tSh,tSt;
uniform highp sampler3D tV;
uniform samplerCube tR;
#define L_SUN W[0].xyz
#define N_DAY 1.
#define CLOUD_Y 900.
#define wL W[1].xyz
#define L_WATER W[1].xyz
#define wTile W[1].w
#define wC W[2].rgb
#define eyeTop W[2].w
#define wK W[3].rgb
#define AGE W[3].w
#define wG W[4].w
#define wUp W[5].rgb
#define wDown W[6].rgb
#define wSurf eyeTop
#define WET step(uC.y,eyeTop)
#define MIRROR W[17].w
float gAO=1.,gSun=1.,gRim=1.,gWrap=0.,gCau=1.,gTop=-99.,gVeil=1.,gMir=0.,gShadow=1.,gLift=1.,gWet=0.,gOpen=-1.;
// ---- the height of the water, the same as water() and surface() in shape.js
float ez(float a,float b,float x){return smoothstep(a,b,x);}
float lipZ(float x){return 230.+.8*sin(x*.42+.6)+.4*sin(x*1.13+2.)-1.4*ez(6.,13.,x)+1.1*(1.-ez(-12.,-5.,x));}
float level(vec2 q){return q.y<150.?0.:q.y<lipZ(q.x)?1.1*ez(148.,224.,q.y):4.+.05*ez(230.,238.,q.y)+1.1*ez(264.,330.,q.y)+max(0.,q.y-330.)*.012;}
float swell(float z){return .045*(1.-ez(125.,150.,z))+.010*ez(140.,160.,z);}
float waves(vec2 q){return swell(q.y)*(.5*sin(q.y*.21+q.x*.07-AGE*.9)+.32*sin(q.x*.33-q.y*.17+AGE*1.13+1.)+.18*sin(q.x*.55+q.y*.62-AGE*1.7+2.3));}
float topAt(vec3 P){return gTop>-98.?gTop:level(P.xz);}
// seen through water (1) or through air (0)? near the surface the line runs across the picture, where the water stands on a glass dome of 10 cm round the eye
float domeLine(vec3 d){return uC.y+d.y*.10+.0045*sin(d.x*5.+d.z*3.+AGE*1.7)+.003*sin(d.z*9.-d.x*7.-AGE*2.6)-eyeTop;}
float wetOf(vec3 P){
  if(MIRROR>.5)return 0.;float e=uC.y-eyeTop;if(abs(e)>.13)return step(e,0.);
  return step(domeLine(normalize(P-eyeP())),0.);}
bool unseen(vec3 P){float h=P.y-level(P.xz);return MIRROR>.5?h<-.02:max(h,P.y-eyeTop)>.12&&uC.y<eyeTop+.13&&wetOf(P)>.5;}
// ---- the sky, painted once while loading (F_SKYBAKE)
vec2 skyUV(vec3 d){return vec2(atan(d.x,d.z)*.1591549+.5,sqrt(clamp((asin(clamp(d.y,-1.,1.))*57.29578+2.)/92.,0.,1.)));}
vec3 skyB(vec3 d,float b){return textureLod(tK,skyUV(vec3(d.x,max(d.y,.004),d.z)),b).rgb;}
vec3 sky(vec3 d){return skyB(d,0.);}
vec3 refl(vec3 d,float b){return textureLod(tR,vec3(-d.x,d.y,d.z),max(b,0.)+Y[4].w).rgb;}
vec3 ambient(vec3 N){float u=N.y*.5+.5;return mix(W[10].rgb,W[9].rgb,u*u*(3.-2.*u))+W[15].rgb*(dot(N.xz,normalize(L_SUN.xz))*.5);}
vec3 wind(vec3 P){float g=sin(dot(P.xz,W[17].xy)*.21-uTime*1.3)+.6*sin(dot(P.xz,W[17].yx*vec2(1,-1))*.37+uTime*.63+1.);return vec3(W[17].x,0,W[17].y)*(W[17].z*(1.+.35*g));}
// ---- shade of the forest: a soft box of light for everything (r = sun, g = sky), and sharp shadows of what is near
vec3 volUV(vec3 P){return (P-Y[3].xyz)/Y[4].xyz;}
vec2 forest(vec3 P,float lod){vec3 u=volUV(P);vec3 e=smoothstep(vec3(0),vec3(.05,.02,.08),u)*smoothstep(vec3(1),vec3(.95,.90,.92),u);float k=e.x*e.y*e.z*Y[3].w;if(k<=0.)return vec2(1);return mix(vec2(1),textureLod(tV,u,lod).rg,k);}
float open(vec3 P){return forest(P,0.).g;}
#if !CAST
float shMap(highp sampler2DShadow s,vec3 q,float t){return (textureLod(s,q+vec3(t,t*.4,0),0.)+textureLod(s,q+vec3(-t*.4,t,0),0.)+textureLod(s,q+vec3(-t,-t*.4,0),0.)+textureLod(s,q+vec3(t*.4,-t,0),0.))*.25;}
float shadow(vec3 P){
  float s=1.;
  if(Y[3].w>.5){vec3 q=vec3(dot(vec4(P,1),Y[0]),dot(vec4(P,1),Y[1]),dot(vec4(P,1),Y[2]));vec2 a=abs(q.xy);float f=max(a.x,a.y);
    if(f<.99&&q.z<1.){q=q*.5+.5;q.z-=.0004;s=shMap(tSt,q,1./4096.);s=mix(s,1.,smoothstep(.93,.99,f));}}
  if(W[16].w>.5&&s>0.){vec3 q=vec3(dot(vec4(P,1),W[11]),dot(vec4(P,1),W[12]),dot(vec4(P,1),W[13]));vec2 a=abs(q.xy);float f=max(a.x,a.y);
    if(f<.98){q=q*.5+.5;q.z-=.0009;s*=mix(shMap(tSh,q,.85/2048.),1.,smoothstep(.8,.98,f));}}
  return s;}
#else
float shadow(vec3 P){return 1.;}
#endif
// ---- the air: thin blue haze, mist that lies on the water, and bands of cloud that hang along the walls
float mistAt(vec3 p,float dt){ // dt = length of the step it stands for: the noise is taken as coarse as that
  float h=max(p.y-Y[5].w,0.);vec3 dr=vec3(uTime*.35,uTime*.02,uTime*-.22);
  float n=textureLod(tN,(p+dr*1.)*vec3(.0125,.032,.0125),clamp(log2(dt*.8),0.,5.)).r,low=Y[5].x*exp(-h/Y[5].y)*(.25+2.6*n*n);
  float b=0.;if(h>14.&&h<900.){vec4 m=textureLod(tN,(p+dr*2.)*vec3(.00115,.0045,.00115)+vec3(.31,.12,.57),clamp(log2(dt*.074),0.,5.)),k=textureLod(tN,(p+dr*3.)*vec3(.0047,.012,.0047),clamp(log2(dt*.3),0.,5.));
    b=smoothstep(.50,.78,m.r*.75+.32*k.r+.06*smoothstep(150.,2600.,p.z))*smoothstep(14.,60.,h)*smoothstep(760.,240.,h)*Y[5].z;}
  return low+b;}
float hgP(float x,float g){float k=1.+g*g-2.*g*x;return (1.-g*g)/(k*sqrt(k));}
// light the air adds between the eye e and the point e + d D (rgb), and what is left of the light behind (a)
vec4 airLight(vec3 e,vec3 d,float D,int n){
  float c=dot(d,L_SUN),ph=.11*hgP(c,.72)+.45*hgP(c,.25)+.16;vec3 s=vec3(0),A=mix(W[10].rgb,W[9].rgb,.62)*.31,S=W[14].rgb*.0796*ph*1.9;float T=1.,t0=0.;
  float base=W[16].g;vec3 far=skyB(vec3(d.x,.03,d.z),5.);
  for(int i=0;i<n;i++){
    float u=(float(i)+1.)/float(n),t1=D*u*u*(D>120.?u:1.),m=(t0+t1)*.5,dt=t1-t0;t0=t1;vec3 p=e+d*m;if(MIRROR>.5)p.y=Y[5].w+abs(p.y-Y[5].w);
    vec2 f=forest(p,clamp(log2(dt)-.5,0.,3.));float k=mistAt(p,dt),x=k+base,a=1.-exp(-x*dt);
    s+=T*a*mix(far,S*f.x+A*(.25+.75*f.y),k/x);T*=1.-a;}
  return vec4(s,T);}
int airSteps(float D){return MIRROR>.5?(D<30.?1:4):D<10.?1:D<40.?2:D<150.?4:8;}
vec3 inAir(vec3 c,vec3 e,vec3 d,float D){vec4 a=airLight(e,d,D,airSteps(D));return c*a.a+a.rgb;}
// ---- the water: the formulas of ocean/water.js
float phase(float x){float g=wG,k=1.+g*g-2.*g*x;return .30+.70*(1.-g*g)/(k*sqrt(k));}
vec3 rate(vec3 d){return max(wC-wK*d.y,wC*.12);}
vec3 waterLight(vec3 d){return W[8].rgb*phase(dot(d,wL))*wC/rate(d)*exp(W[7].rgb*d.y*(.33-.67*d.y));}
vec3 sunAt(vec3 P){float t=topAt(P);return P.y<t?W[4].rgb*exp(wK*(P.y-t)/max(wL.y,.3)):W[14].rgb;}
vec2 cuv(vec3 P){return (P.xz-wL.xz/wL.y*(P.y-topAt(P)))/wTile;}
float caustic(vec3 P,float soft){
  float dp=max(topAt(P)-P.y,0.),D=distance(P,uC.xyz),b=(.0035*dp+.0012*D+soft)*wTile/7.,l=log2(max(b*1.2,pix(D))*256./wTile+1e-6);
  float k=textureLod(tC,cuv(P),max(l,0.)).r;
  float gr=.84+.36*sin(P.x*.83+P.z*.47+uTime*.21)*sin(P.z*.71-P.x*.39-uTime*.16);
  k=(k-1.)*gCau*gr*smoothstep(0.,.35*wTile,dp)*exp(-dp*.03);
  return max(1.+(k>0.?k/(1.+.26*k):k*.92),0.);}
// metres of water between P and the eye; wv = seen through water
float inWater(vec3 P,float wv){
  float D=distance(P,eyeP()),t=topAt(P);if(wv>.5)return D;if(P.y>=t)return 0.;
  float ey=uC.y;return mix(min(D,(t-P.y)*2.),D*clamp((t-P.y)/max(ey-P.y,.02),0.,1.),ey<t+.05?0.:smoothstep(.03,.9,ey-eyeTop));}
vec3 veil(vec3 c,vec3 d,float D){return c*exp(-wC*D)+waterLight(d)*(1.-exp(-rate(d)*D));}
vec3 haze(vec3 c,vec3 P){
  vec3 e=eyeP(),v=P-e;float D=sqrt(dot(v,v)+1e-8),wv=wetOf(P),t=topAt(P);vec3 d=v/D;
  if(wv>.5){ // what stands in the air is not to be seen from down here except through the surface itself
    if(P.y>t+.03&&P.z>-1e4){return waterLight(vec3(d.x,-abs(d.y),d.z));}
    return veil(c,d,D);}
  float w=inWater(P,0.);
  if(w>0.){vec3 r=normalize(vec3(d.x*.75,min(d.y,-.02)*1.05-.12,d.z*.75));float dim=.62;c=c*exp(-wC*w)+waterLight(r)*dim*(1.-exp(-rate(r)*w))*mix(1.,forest(P,1.).g,.6);}
  return inAir(c,e,d,D-w);}
vec3 glow(vec3 c,vec3 P){float wv=wetOf(P),w=inWater(P,wv);c*=exp(-wC*w);if(wv<.5){vec3 v=P-eyeP();float D=length(v);c*=exp(-D*(W[16].g+mistAt(P,4.)));}return c;}
vec3 shade(vec3 a,vec3 P,vec3 N,vec3 V,float gl,float tr,vec3 em){
  float nv=max(dot(N,V),0.),f=pow(1.-nv,5.),up=N.y*.5+.5,t=topAt(P),dp=t-P.y;vec2 fo=forest(P+N*.4,0.);if(gOpen>=0.)fo.g=gOpen;vec3 c;
  if(dp>0.){
    float sh=1.;if(gShadow>0.&&gSun>0.&&Y[3].w>.5&&P.z>128.)sh=shadow(P+wL*(dp/wL.y)+vec3(0,.03,0));
    float nl=dot(N,wL),shin=exp2(3.+6.5*gl);vec3 S=sunAt(P)*caustic(P+N*.004,0.)*gSun*sh;
    vec3 amb=mix(wDown,wUp,up*up*(3.-2.*up))*exp(-wK*dp*.8)*(.3+.7*fo.g),body=a*(1.-.85*gMir);
    c=body*amb*gAO+S*body*(max((nl+gWrap)/(1.+gWrap),0.)*(1.-.5*tr)+tr*(.22+.45*max(-nl,0.)))*.55*(.4+.6*gAO);
    float nh=max(dot(N,nrm(wL+V)),0.);c+=S*pow(nh,shin)*(.05+f)*(.15+shin*.018)*gl*step(0.,nl);
    vec3 R=reflect(-V,N),env=waterLight(R)*smoothstep(-.7,.2,R.y)+wUp*smoothstep(.45,.95,R.y)*1.4;c+=env*mix((.03+.6*f)*gl,.75,gMir)*gAO*mix(vec3(1),a*1.6+.12,gMir)+waterLight(-V)*.55*f*gRim*(.35+.65*up);
    if(gMir>0.)c+=S*pow(nh,20.)*gMir*.7;
    return haze(c+em,P);
  }
  float nl=dot(N,L_SUN),s=gSun;if(gShadow>0.&&s>0.&&(nl>-.2||tr>0.))s*=shadow(P+N*(.02+.05*(1.-sat(nl)))*gLift);
  // a thing that is wet, or has just come out, is darker and shines
  float wt=max(gWet,smoothstep(-.22,-.04,dp)*.8);a*=mix(1.,.55,wt);gl=max(gl,wt*.62);
  float d=max((nl+gWrap)/(1.+gWrap),0.),b=tr*max(-nl*.8+.2,0.);vec3 S=W[14].rgb*s;
  c=a*(S*(d+b)+ambient(N)*gAO*fo.g)*.3183;if(tr>0.)c+=a*a*S*b*.35;
  if(gl>0.){vec3 H=normalize(L_SUN+V),R=reflect(-V,N);float p=exp2(1.+9.*gl),k=(p+2.)*.04*pow(max(dot(N,H),0.),p)*(.04+.96*pow(1.-max(dot(V,H),0.),5.))*step(0.,nl)*3.;
    c+=S*k*gl+skyB(vec3(R.x,abs(R.y),R.z),6.*(1.-gl))*(.04+.96*f)*gl*gl*gAO*fo.g*(R.y<0.?.35:1.);}
  c+=skyB(-V,5.)*f*.22*gRim*gAO*fo.g;
  return haze(c+em,P);
}
`.replace(/NRING/g, NRING).replace(/NWAKE/g, NWAKE);

// ---- the sky, painted once: single scattering in moist sea air, a broken layer of soft cloud with gold on its edges, thin high cloud
const V_TRI = /*glsl*/`precision highp float;void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
const F_SKYBAKE = /*glsl*/`precision highp float;precision highp sampler3D;uniform sampler3D tN;uniform vec4 S,Z;out vec4 o;
const vec3 BR=vec3(5.8e-3,13.56e-3,33.1e-3),BO=vec3(.65e-3,1.88e-3,.085e-3);const float BM=6.5e-3;
float sat(float x){return clamp(x,0.,1.);}
float hg(float x,float g){float k=1.+g*g-2.*g*x;return .0795775*(1.-g*g)/(k*sqrt(k));}
float am;
vec3 sunT(float h){return exp(-(BR*8.*exp(-h/8.)+BM*1.2*exp(-h/1.2)+BO*15.)*am);}
vec3 air(vec3 d,float D,out vec3 T){
  float c=dot(d,S.xyz),pr=.0596831*(1.+c*c),pm=hg(c,.76)*.92+hg(c,.93)*.08;vec3 s=vec3(0);T=vec3(1);float t0=0.;
  for(int i=0;i<28;i++){float u=(float(i)+1.)/28.,t1=u*u*D,m=(t0+t1)*.5,dt=t1-t0;t0=t1;float h=sqrt((6371.*6371.)+m*m+2.*6371.*m*d.y)-6371.;h=max(h,0.);
    float a=exp(-h/8.),b=exp(-h/1.2);vec3 e=BR*a+BM*1.1*b+BO*max(0.,1.-abs(h-25.)/15.),L=sunT(h);
    vec3 q=BR*a*(L*pr+vec3(.030,.034,.040)*.62)+BM*b*(L*pm+.026),k=exp(-e*dt);s+=T*q*(1.-k)/max(e,vec3(1e-6));T*=k;}
  return s;}
vec4 no(vec3 p,float l){return textureLod(tN,p,l);}
// a sheet of cloud between 1.7 and 2.6 km, torn into soft rolls
float dens(vec3 p,float l){
  float h=(p.y-1.7)/.9;if(h<0.||h>1.)return 0.;vec4 a=no(vec3(p.x,0.,p.z)/16.+vec3(.63,.41,.17),0.),b=no(p*vec3(1,1.6,1)/4.3+.2,0.);
  float k=.95*a.r+.42*b.r+.20*b.g-.72-.42*abs(h-.35);if(k<=0.)return 0.;
  if(l<.5){vec4 c=no(p*vec3(1,1.4,1)/1.2+.3,0.),e=no(p/.41+.7,0.);k-=(1.-c.g)*.13+(1.-e.r)*.07;}return sat(k*3.4);}
void main(){
  vec2 uv=gl_FragCoord.xy/Z.xy;float az=(uv.x-.5)*6.2831853,el=(uv.y*uv.y*92.-2.)/57.29578,se=max(el,.0012),sd=asin(S.y)*57.3;am=1./(S.y+.15*pow(sd+3.885,-1.253));
  vec3 d=vec3(sin(az)*cos(se),sin(se),cos(az)*cos(se));float Ro=6371.,D=-Ro*d.y+sqrt(Ro*Ro*(d.y*d.y-1.)+(Ro+55.)*(Ro+55.));
  vec3 T,c=air(d,D,T);const float E=11.;c*=E;float cs=dot(d,S.xyz);vec3 L=vec3(1.,.94,.86)*E*.245;
  float th=8.5/max(d.y,.03);if(d.y>.03){vec2 p=mat2(.7,.71,-.71,.7)*(d.xz*th);vec4 a=no(vec3(p.x/90.,p.y/34.,.2),0.),b=no(vec3(p.x/26.+a.r*.3,p.y/7.5+a.g*.4,.6),0.),e=no(vec3(p.x/7.,p.y/2.,.1),0.);
    float k=sat(smoothstep(.42,.85,a.r*.62+b.r*.42)*(.45+.75*b.b+.35*(e.r-.5)))*.7*smoothstep(.03,.16,d.y);c=mix(c,L*sunT(8.5)*(.17+.55*hg(cs,.6)+.10*hg(cs,.88))+vec3(.05,.07,.11),k*.75);}
  float t0=1.7/d.y,t1=2.6/d.y;if(t0<60.){
    t1=min(t1,t0+14.);const int N=56;float dt=(t1-t0)/float(N),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),A=1.,wd=0.,wt=0.;vec3 s=vec3(0);
    float p1=hg(cs,.80)*.42+hg(cs,.30)*.45+hg(cs,-.25)*.30;
    for(int i=0;i<N;i++){float t=t0+(float(i)+j)*dt;vec3 p=d*t+vec3(23.,0.,51.);float k=dens(p,0.);if(k<=0.)continue;
      float b=0.,g=.10;for(int n=0;n<4;n++){b+=dens(p+S.xyz*g*(1.+.5*float(n)),1.)*g;g*=2.;}
      float be=17.*b,x=k*dt*11.;vec3 l=L*sunT(p.y)*(exp(-be)*p1*3.+exp(-be*.22)*.15+exp(-be*.05)*.075)+vec3(.17,.20,.26)*(.55+.6*(p.y-1.7));
      float a=1.-exp(-x);s+=A*a*l;wd+=A*a*t;wt+=A*a;A*=1.-a;if(A<.012){A=0.;break;}}
    if(wt>0.){vec3 Ta,ai=air(d,wd/wt,Ta)*E;c=c*A+s*Ta+ai*wt;}
  }
  c=max(c,0.);float l=max(c.r,max(c.g,c.b));o=vec4(c/(1.+.60*max(l-.8,0.))*mix(vec3(1),vec3(1.04,1.,.86),smoothstep(.8,3.,l)),1); // the glare round the sun is held back, so that clouds keep their shape
}`;
const V_SKY = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=vec4(n,.9999999,1);}`;
const F_SKY = /*glsl*/`in vec3 r;
void main(){
  vec3 d=normalize(r);if(MIRROR<.5&&wetOf(eyeP()+d*1e3)>.5)discard;
  vec3 c=sky(d);float e=acos(min(dot(d,L_SUN),1.))*57.2958;
  c+=W[14].rgb*(smoothstep(.36,.27,e)*12.+.22*exp(-e*1.1)+.03*exp(-e*.22));
  c=inAir(c,eyeP(),d,min(6000.,900./max(d.y,.02)));if(MIRROR>.5&&d.y<0.)c*=.3;
  o=vec4(c+(ign(gl_FragCoord.xy)-.5)*c*.02,1);
}`;

// ---- the water all round when one looks through it: columns of light that meet at the sun (see ocean/water.js, from where this comes)
const GP = 180, GT = 22, RAY = 9;
const V_BACK = /*glsl*/`out vec3 r,w;
void main(){
  const float DP=6.2831853/${GP}.;float ph=float(gl_VertexID%${GP + 1})*DP,th=float(gl_VertexID/${GP + 1})/${GT}.*3.14159265;
  vec3 X=nrm(cross(wL,vec3(.31,.0,.95))),Z=cross(X,wL),d=wL*cos(th)+(X*cos(ph)+Z*sin(ph))*sin(th),e=eyeP();
  vec3 v=vec3(dot(d,uR.xyz),dot(d,uU.xyz),dot(d,uF.xyz));vec4 q=projV(v);gl_Position=uC.y>eyeTop+.13?vec4(2,2,2,1):vec4(q.xy,v.z*.9999998,v.z);r=d;w=vec3(0);
  float m=max(v.z,0.);if(v.z<-.3||abs(v.x)>(uU.w*(1.+abs(uP.x)))*m*1.3+.3||abs(v.y)>uF.w*m*1.3+.3)return;
  vec3 k=rate(d);float D=400.,dep=max(eyeTop-e.y,.0);if(d.y>.02&&dep>0.)D=dep/d.y;
  vec2 st=d.xz-wL.xz/wL.y*d.y;float sp=max(length(st),1e-4),T=1./(wTile*2.2),sz=float(textureSize(tL,0).x);st/=sp;vec2 u0=(e.xz-wL.xz/wL.y*(e.y-eyeTop))*T;
  float a=0.,wg=0.,g=0.,E0=1.;const int n=${RAY};
  for(int i=0;i<n;i++){
    float g1=(g+.30)*1.62,t1=i==n-1?D:min(g1/sp,D),E1=exp(-k.g*t1),c=(g+g1)*.5,z=(i&1)==1?2.3:1.;
    float o=(E0-E1)*smoothstep(0.,2.5,eyeTop-e.y-d.y*min(c/sp,D));
    a+=o*(textureLod(tL,(u0+st*c*T)*z+.37*z,log2(max(max(c*DP*1.45,.17)*z*T*sz,1.))).r-1.);wg+=o;E0=E1;g=g1;}
  float sh=a/max(wg,.05);sh*=Y[6].x*smoothstep(-1.2,.3,dot(d,wL))*(1.-.6*smoothstep(.5,.95,d.y));sh=sh>0.?sh:sh/(1.-1.1*sh);
  w=waterLight(d)*max(1.+sh*vec3(1.,1.02,.7),0.);
}`;
const F_BACK = /*glsl*/`in vec3 r,w;void main(){vec3 d=normalize(r);if(wetOf(eyeP()+d*1e3)<.5)discard;o=vec4(max(w*(1.+(ign(gl_FragCoord.xy)-.5)*.045),0.),1);}`;
// near columns of light with real depth
const SROW = 7;
const V_SHAFT = /*glsl*/`out vec2 q;out vec3 c;
void main(){
  vec3 h=h31(float(gl_InstanceID)*7.13+3.);const float B=20.;
  vec2 xz=mod(h.xy*B-uC.xz,B)-.5*B+uC.xz;float r=length(xz-uC.xz);
  vec3 m=vec3(xz.x,eyeTop,xz.y),ax=wL,sd=nrm(cross(ax,m-ax*4.-uC.xyz));
  float w=mix(.10,.55,h.z*h.z),x=float(gl_VertexID&1)*2.-1.,y=float(gl_VertexID>>1)/float(${SROW});
  vec3 P=m+ax*mix(-13.,-.04,y)+sd*x*w;
  float k=textureLod(tL,cuv(m)*.6,log2(max(w*60.*float(textureSize(tL,0).x)/96./wTile,2.))).r;
  float b=min(max(k-.95,0.)*1.5,.9)*smoothstep(1.6,3.6,r)*smoothstep(B*.5,B*.36,r)*smoothstep(.7,2.1,length(cross(ax,m-uC.xyz))); // nobody swims through a beam: it slants, so what counts is how near all of it comes
  vec3 v=P-eyeP();float D=length(v);q=vec2(x,y);
  c=W[8].rgb*vec3(1.25,1.1,.8)*phase(dot(v/max(D,1e-3),wL)*.8)*exp(wK*(P.y-uC.y)*.5)*exp(-wC*D)*(b*Y[6].y);
  gl_Position=b>.004&&uC.y<eyeTop-.2?proj(P):vec4(2,2,2,1);
}`;
const F_SHAFT = /*glsl*/`in vec2 q;in vec3 c;void main(){float x=1.-q.x*q.x;o=vec4(c*(x*x*x*smoothstep(0.,.45,q.y)*(1.-.35*smoothstep(.75,1.,q.y))),0);}`;
// ---- plankton and flakes in the water: a box of them that wraps round the viewer
const V_SNOW = /*glsl*/`flat out vec4 c;
void main(){
  float id=float(gl_VertexID);vec3 h=h31(id+1.7),g=h31(id*1.31+77.);const float B=7.5;
  vec3 dr=vec3(.021,-(.0002+.001*g.x),.013+Y[6].z)*uTime+.05*vec3(sin(uTime*.31+h.y*40.),.6*sin(uTime*.23+h.z*40.),cos(uTime*.27+h.x*40.));
  vec3 P=mod(h*B+dr-uC.xyz,B)-.5*B+uC.xyz;vec3 v=toView(P);float D=length(v);
  float s=.0013+.0050*g.y*g.y*g.y,px=s*2./max(pix(D),1e-5),sz=clamp(px*1.5,2.6,18.);
  float a=min(px*px*2.2/(sz*sz),1.)*(px>6.?36./(px*px)*.6+.4:1.)*smoothstep(.45,1.1,D)*smoothstep(B*.5,B*.33,D)*Y[6].w;
  vec3 d=nrm(P-uC.xyz),e=vec3(0);
  if(P.y<eyeTop-.03&&uC.y<eyeTop+.13&&P.y>uC.y-.0+(uC.y-eyeTop>0.?-9.:-9.)){float x=dot(d,wL),k=max(textureLod(tL,cuv(P)*.6,2.).r,0.);e=sunAt(P)*caustic(P,.02)*(.35+.65*k*k)*(.24+1.8*pow(max(x*.5+.5,0.),5.))+wUp*.8;}
  e/=1.+.45*max(e.r,max(e.g,e.b));c=vec4(e*exp(-wC*D)*a*wetOf(P),0);
  gl_PointSize=sz;gl_Position=max(max(c.r,c.g),c.b)>.0008&&v.z>.05?projV(v):vec4(2,2,2,1);
}`;
const F_SNOW = /*glsl*/`flat in vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);o=vec4(c.rgb*exp(-r*2.2)*max(1.-r,0.)*1.5,0);}`;
// ---- the edge of the water on the glass: a thin dark lens with a bright rim, only while it runs through the picture
const V_LINE = /*glsl*/`out vec3 r;void main(){vec2 n=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=uF.xyz+uR.xyz*((n.x-uP.x)*uU.w)+uU.xyz*(n.y*uF.w);gl_Position=abs(uC.y-eyeTop)>.125||MIRROR>.5?vec4(2,2,2,1):vec4(n,-1,1);}`;
const F_LINE = /*glsl*/`in vec3 r;void main(){vec3 d=normalize(r);float s=domeLine(d)/.10,k=smoothstep(.017,.004,abs(s-.002));if(k<=0.)discard;
  vec3 u=vec3(d.x,abs(d.y)+.25,d.z);vec3 c=mix(waterLight(normalize(vec3(d.x,-.2,d.z)))*.55,refl(normalize(u),4.)*.8,smoothstep(-.012,.014,s));c*=.55+1.1*smoothstep(.006,.013,s);float a=k*.86;o=vec4(c*a,a);}`;

// ---- the soft box of forest shade: r = how much sun, g = how much sky comes through, from the sharp shadow map and from a map of the tree tops
const F_VOL = /*glsl*/`precision highp float;precision highp sampler2DShadow;uniform sampler2DShadow tSt;uniform sampler2D tT;uniform vec4 Y[12];uniform float z;out vec4 o;
float sun(vec3 P){vec3 q=vec3(dot(vec4(P,1),Y[0]),dot(vec4(P,1),Y[1]),dot(vec4(P,1),Y[2]))*.5+.5;if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return 1.;return textureLod(tSt,q,0.);}
float tops(vec2 x){vec2 u=vec2(dot(vec4(x.x,0,x.y,1),Y[7]),dot(vec4(x.x,0,x.y,1),Y[8]))*.5+.5;return Y[9].x-textureLod(tT,u,2.5).r*Y[9].y;}
void main(){
  vec3 P=Y[3].xyz+Y[4].xyz*vec3(gl_FragCoord.xy/Y[10].xy,z);float s=0.;
  for(int i=0;i<20;i++){float a=float(i)*2.39996,r=.62*sqrt((float(i)+.5)/20.);vec3 j=vec3(cos(a)*r,(fract(float(i)*.618)-.5)*1.0,sin(a)*r);s+=sun(P+j);}
  float g=0.,w=0.;for(int i=0;i<28;i++){float a=float(i)*2.39996,h=.16+.84*(float(i)+.5)/28.,c=sqrt(1.-h*h),v=1.;for(int k=1;k<8;k++){float t=float(k*k)*1.1+1.;vec3 q=P+vec3(cos(a)*c,h,sin(a)*c)*t;v*=1.-.38*smoothstep(-1.5,4.,tops(q.xz)-q.y);}g+=v*h;w+=h;}
  o=vec4(s/20.,.10+.90*g/w,0,1);}`;

export function createCoast(ctx, over) {
  const SW = 3072, SH = 1024, MS = 4096, TS = 1024;
  const rr = ctx.rr, W = new Float32Array(80), Y = new Float32Array(48), Rg = new Float32Array(NRING * 4), Rk = new Float32Array(NRING * 4), Dg = new Float32Array(NDROP * 4), Dk = new Float32Array(NDROP * 4), Wk = new Float32Array(NWAKE * 4), Wd = new Float32Array(NWAKE * 4), p = { ...DIVES[0], depth: 0, ...SUN, ...over }, sun = new Float32Array(3), wd = [-.62, -.78], WIND = 1.2;
  const maps = createWater({ dive: 0, rr, U: ctx.U, mat: () => ({}), mesh: (g) => ({ geometry: g, material: {} }) });
  const tK = new WebGLRenderTarget(SW, SH, { type: HalfFloatType, format: RGBAFormat, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
  const depthMap = (n, cmp) => { const s = new WebGLRenderTarget(n, n, { format: RedFormat, type: UnsignedByteType, depthBuffer: true }); s.depthTexture = new DepthTexture(n, n, UnsignedIntType); if (cmp) { s.depthTexture.compareFunction = LessEqualCompare; s.depthTexture.minFilter = s.depthTexture.magFilter = LinearFilter; } return s; };
  const sh = depthMap(2048, true), st = depthMap(MS, true), tops = new WebGLRenderTarget(TS, TS, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: true });
  // three mirrors: a fine one for the quiet inlet, a coarse one for the ripples of the river, one for the pool
  const cubes = [416, 240, 336].map((n) => new WebGLCubeRenderTarget(n, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: true })); let cube = cubes[0];
  const none = new WebGLCubeRenderTarget(1, { depthBuffer: false }); // stands in for the mirror while the mirror itself is drawn
  const N3 = [128, 64, 192], vol = new WebGL3DRenderTarget(...N3, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false }); vol.texture.mipmapsAutoUpdate = false;
  const uniforms = { W: { value: W }, Y: { value: Y }, Rg: { value: Rg }, Rk: { value: Rk }, Wk: { value: Wk }, Wd: { value: Wd }, tC: maps.uniforms.tC, tW: maps.uniforms.tW, tL: maps.uniforms.tL, tK: { value: tK.texture }, tSh: { value: sh.depthTexture }, tSt: { value: st.depthTexture }, tV: { value: vol.texture }, tR: { value: cube.texture } };
  const cast = [], sc = new Scene(), still = new Scene(), cam = new Camera(), events = []; for (const s of [sc, still, cam]) s.matrixAutoUpdate = s.matrixWorldAutoUpdate = false;
  const a = { p, W, Y, uniforms, surf: 0, objects: [], jobs: [], sun, elev: p.elev, age: 0, day: 1, wet: 1, windDir: wd, wind: () => WIND, lampFollow: false, light() {}, set, start() { t0 = null; }, update, pre, setQuality() {}, caster, casters: sc, sea: DIVES[0], event, wake, events, bakeForest, mirrorAlways: false, drops: { n: 0, uniforms: { Dg: { value: Dg }, Dk: { value: Dk } } } };
  ctx.water = a; let t0 = 0, sorted = true;
  const v = (i, c, w) => { for (let k = 0; k < 3; k++) W[i * 4 + k] = c[k]; if (w != null) W[i * 4 + 3] = w; };
  function caster(o) { const m = o.material.userData.cast; if (!m) return; const s = fix(new Mesh(o.geometry, m), 0); s.userData.of = o; if (o.material.userData.still) still.children.push(s); else { cast.push([o, s]); sc.children.push(s); } }
  function set() {
    const el = p.elev * Math.PI / 180, az = p.azim * Math.PI / 180, ce = Math.cos(el), r = ce / 1.333; sun.set([Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce]);
    v(0, sun); v(1, [Math.sin(az) * r, Math.sqrt(1 - r * r), Math.cos(az) * r]);
    v(9, [1.02, 1.14, 1.32]); v(10, [.30, .36, .27]); v(14, [6.6, 4.6, 2.6]); v(15, [.75, .52, .28]); v(16, [5e-5, 7e-5, 1.1e-4]); v(17, [wd[0], wd[1], WIND], 0);
  }
  set(); Y.set([...VOL.slice(0, 3), 0], 12); Y.set([...VOL.slice(3), 0], 16); Y.set([...N3, 0], 40);
  // the water changes from the green sea to the clear river: [sea, river]
  const mixv = (i, A, B, k, w) => { for (let c = 0; c < 3; c++) W[i * 4 + c] = A[c] + (B[c] - A[c]) * k; if (w != null) W[i * 4 + 3] = w; };
  const seaCol = [0, 0, 0];
  function update(dt, time, c) {
    if (t0 === null) t0 = time; const t = a.age = time - t0, x = c[0], y = c[1], z = c[2], top = surface(x, z, t), k = ease(118, 160, z); a.wet = y < top ? 1 : 0;
    mixv(2, [.135, .078, .116], [.140, .086, .112], k, top); mixv(3, [.105, .056, .085], [.14, .07, .09], k, t); mixv(4, [3.6, 2.6, 1.35], [3.7, 2.6, 1.55], k, .55); mixv(5, [.30, .40, .26], [.36, .42, .34], k); mixv(6, [.09, .14, .08], [.22, .22, .14], k); mixv(7, [.75, 1.35, 1.25], [.6, .9, .9], k); W[7] = 7 - 4.4 * k;
    for (let q = 0; q < 3; q++) { const s = [.082, .150, .068][q] + ([.100, .140, .100][q] - [.082, .150, .068][q]) * k, kd = W[12 + q]; W[32 + q] = s * Math.exp(-kd * Math.max(-3, Math.min(14, top - y))); }
    W[67] = cast.length ? 1 : 0;
    // mist: density on the water, its height, density of the hanging bands, level it lies on
    const q = ease(140, 200, z), w = ease(236, 246, z); Y[20] = .0013 + .0034 * q + .0016 * w; Y[21] = 9 - 3 * q; Y[22] = .0075; Y[23] = 1.1 * ease(148, 224, z) + 2.9 * ease(226, 233, z);
    Y[24] = .75; Y[25] = .16; Y[26] = -.25 * k; Y[27] = 1 - .55 * k;
    // the shadow box of the animals, 44 m wide, a little ahead of him; whole pixels, so that edges do not crawl
    const S = 2048, X = x, Yy = y - .5, Z = z + 5, sx = sun[0], sy = sun[1], sz = sun[2], l = Math.hypot(sx, sz), rx = sz / l, rz = -sx / l, ux = -sy * sx / l, uy = l, uz = -sy * sz / l, h = 1 / 22;
    const A = Math.round((X * rx + Z * rz) * S * h / 2) / (S * h / 2), B = Math.round((X * ux + Yy * uy + Z * uz) * S * h / 2) / (S * h / 2), D = X * sx + Yy * sy + Z * sz;
    W.set([rx * h, 0, rz * h, -A * h, ux * h, uy * h, uz * h, -B * h, -sx / 60, -sy / 60, -sz / 60, D / 60], 44);
    pick(t, x, z); let n = 0; for (let i = 0; i < NWAKE; i++) if (Wk[i * 4 + 2] > 0) n = i + 1; Y[38] = n;
  }
  // ---- what breaks the surface: the newest and nearest events are given to the shaders. Rg = x, z, seconds since, size; Rk = kind (0 ring .. 4 breach), seed, height, 1
  const KIND = { ring: 0, leap: 1, splash: 2, blow: 3, breach: 4 }, LIFE = [7, 7, 9, 9, 16], best = [], AIR = (k, s) => k == 3 ? 7.5 : (k > 1 ? .45 : .08) + 2.2 * (k > 3 ? 4.2 : k > 1 ? 3.1 : 2.3) * Math.sqrt(s) / 9.8 + .1;
  function event(e) { events.push({ t: e.t, x: e.x, z: e.z, y: e.y == null ? water(e.x, e.z) : e.y, size: e.size || 1, k: KIND[e.kind] || 0, air: AIR(KIND[e.kind] || 0, e.size || 1), seed: (events.length * .618034) % 1 }); sorted = false; }
  function pick(t, x, z) {
    if (!sorted) { events.sort((q, w) => q.t - w.t); sorted = true; } best.length = 0; let nd = 0;
    for (let i = 0; i < events.length; i++) { const e = events[i]; if (e.t > t) break;
      // its drops and spray keep their list, in the order of time, for as long as one of them can be in the air: so a cloud never changes its shape because of what happens elsewhere
      if (e.k && t - e.t < e.air && nd < NDROP) { const k = nd++ * 4; Dg[k] = e.x; Dg[k + 1] = e.z; Dg[k + 2] = t - e.t; Dg[k + 3] = e.size; Dk[k] = e.k; Dk[k + 1] = e.seed; Dk[k + 2] = e.y; Dk[k + 3] = 1; }
      if (t - e.t > LIFE[e.k]) continue; e.d = Math.hypot(e.x - x, e.z - z) / (1 + e.size * (e.k > 2 ? 4 : 1)) + (e.k > 3 ? 0 : (t - e.t) * 1.5); /* the wide foam of a breaching whale stays in the list until it is gone */ best.push(e); }
    a.drops.n = nd; let dc = 1e9; if (best.length > NRING) { best.sort((q, w) => q.d - w.d || q.t - w.t); dc = best[NRING].d; } // rings fade before they leave the list
    for (let i = 0; i < NRING; i++) { const e = best[i], k = i * 4; if (!e) { Rg[k + 3] = 0; Rk[k + 3] = 0; continue; } Rg[k] = e.x; Rg[k + 1] = e.z; Rg[k + 2] = t - e.t; Rg[k + 3] = e.size; Rk[k] = e.k; Rk[k + 1] = e.seed; Rk[k + 2] = e.y; Rk[k + 3] = .5 + .5 * ease(0, 1.5, dc - e.d); }
  }
  function wake(i, x, z, dx, dz, speed, size) { const k = i * 4; Wk[k] = x; Wk[k + 1] = z; Wk[k + 2] = size; Wk[k + 3] = speed; const l = Math.hypot(dx, dz) || 1; Wd[k] = dx / l; Wd[k + 1] = dz / l; Wd[k + 2] = 0; }
  // ---- once a frame: the net of light, moving shadows, and the world upside down in the water
  const UM = new Float32Array(32), hidden = [], FACE = [[-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], UPS = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]], RTS = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [1, 0, 0]];
  const all = (o) => { const g = o.geometry; if (g.userData.full != null) g.drawRange.count = g.userData.full; };
  function pre(r) {
    r = r || rr; maps.pre();
    if (cast.length) { for (const c of cast) { c[1].geometry = c[0].geometry; c[1].visible = c[0].visible; } r.setRenderTarget(sh); r.clear(true, true, false); r.render(sc, cam); }
    const U = ctx.U.value, y = U[1], z = U[2], L0 = water(U[0], Math.min(z, 226)), L = L0 + (4.05 - L0) * ease(226, 233, z), world = a.objects[1].parent;
    // where one takes over from the other the finer one has already been blurred as far as the coarser one is
    const w = z < 150 ? 0 : z < 236 ? 1 : 2, N = cubes[w].width; cube = cubes[w]; Y[19] = w == 0 ? .79 * ease(132, 150, z) : w == 2 ? .49 * ease(240, 236, z) : 0;
    if (y > W[11] - .3 && world && a.mirror !== false) {
      hidden.length = 0; for (const o of world.children) if (o.visible && !(o.userData && o.userData.mirror)) { o.visible = false; hidden.push(o); }
      UM.set(U); UM[1] = 2 * L - y; UM[7] = 0; UM[11] = UM[15] = 1; UM[16] = 0; UM[18] = UM[19] = 2 / N; UM[20] = UM[21] = 0; UM[27] = UM[28] = 0; UM[29] = UM[30] = UM[31] = 2 / N; /* the last eight are used by the film's camera only: no bending here */ ctx.U.value = UM; W[71] = 1; uniforms.tR.value = none.texture; const e = Y[23]; Y[23] = L;
      for (let f = 0; f < 6; f++) { if (f == 3) continue; for (let k = 0; k < 3; k++) { UM[4 + k] = RTS[f][k]; UM[8 + k] = UPS[f][k]; UM[12 + k] = FACE[f][k]; } cube.texture.generateMipmaps = f == 5; r.setRenderTarget(cube, f); r.clear(true, true, false); r.render(world, cam); }
      Y[23] = e; W[71] = 0; uniforms.tR.value = cube.texture; ctx.U.value = U; for (const o of hidden) o.visible = true;
    }
    r.setRenderTarget(null);
  }
  // ---- once, when the forest stands: its shadow, its tops, and the soft box of light between the trees. Returns the jobs
  const full = (fs, u) => { const g = new BufferGeometry(); g.setDrawRange(0, 3); return fix(new Mesh(g, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_TRI, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: NoBlending, side: 2 })), 0); };
  function bakeForest() {
    const J = [], one = new Scene(); one.matrixAutoUpdate = one.matrixWorldAutoUpdate = false;
    const keep = new Float32Array(12), rows = (A) => { keep.set(W.subarray(44, 56)); W.set(A, 44); }, back = () => W.set(keep, 44);
    const draw = (t, A, clear) => { for (const s of still.children) { s.geometry = s.userData.of.geometry; all(s); } rows(A); rr.setRenderTarget(t); if (clear) rr.clear(true, true, false); rr.render(still, cam); rr.setRenderTarget(null); back(); };
    // the sun's view: the box laid round the river from the mouth to well above the pool
    const cx = 4, cy = 20, cz = 226, hx = 74, hy = 74, dep = 260, sx = sun[0], sy = sun[1], sz = sun[2], l = Math.hypot(sx, sz), rx = sz / l, rz = -sx / l, ux = -sy * sx / l, uy = l, uz = -sy * sz / l;
    const SM = [rx / hx, 0, rz / hx, -(cx * rx + cz * rz) / hx, ux / hy, uy / hy, uz / hy, -(cx * ux + cy * uy + cz * uz) / hy, -sx / dep, -sy / dep, -sz / dep, (cx * sx + cy * sy + cz * sz) / dep];
    // from straight above: x to the right, z up in the map, depth = height
    const hw = 100, TM = [1 / hw, 0, 0, -cx / hw, 0, 0, 1 / hw, -cz / hw, 0, -1 / 40, 0, 30 / 40];
    J.push(() => { Y.set(SM, 0); draw(st, SM, true); }, () => { Y.set([1 / hw, 0, 0, -cx / hw, 0, 0, 1 / hw, -cz / hw], 28); Y[36] = 70; Y[37] = 80; const d = depthMap(TS, false); draw(d, TM, true); const q = full(/*glsl*/`precision highp float;uniform sampler2D t;out vec4 o;void main(){o=vec4(textureLod(t,gl_FragCoord.xy/${TS}.,0.).r);}`, { t: { value: d.depthTexture } }); one.children = [q]; rr.setRenderTarget(tops); rr.render(one, cam); rr.setRenderTarget(null); d.dispose(); });
    const z = { value: 0 }, q = full(F_VOL, { tSt: { value: st.depthTexture }, tT: { value: tops.texture }, Y: { value: Y }, z });
    for (let s = 0; s < N3[2]; s += 8) { const f = () => { one.children = [q]; for (let i = s; i < s + 8; i++) { z.value = (i + .5) / N3[2]; vol.texture.mipmapsAutoUpdate = i == N3[2] - 1; rr.setRenderTarget(vol, i); rr.render(one, cam); } rr.setRenderTarget(null); if (s + 8 >= N3[2]) Y[15] = 1; }; f.heavy = 1; J.push(f); }
    return J;
  }
  // ---- painting the sky
  const bs = new Scene(), tri = new BufferGeometry(); tri.setDrawRange(0, 3); bs.matrixAutoUpdate = bs.matrixWorldAutoUpdate = false;
  const S4 = new Float32Array(4), bake = full(F_SKYBAKE, { tN: ctx.tN, S: { value: S4 }, Z: { value: new Float32Array([SW, SH, 0, 0]) } }); bs.children.push(bake);
  const ROWS = 16; for (let i = 0; i < ROWS; i++) { const f = () => { S4.set(sun); const h = SH / ROWS; tK.texture.generateMipmaps = i == ROWS - 1; tK.viewport.set(0, 0, SW, SH); tK.scissor.set(0, i * h, SW, h); tK.scissorTest = true; rr.setRenderTarget(tK); rr.render(bs, cam); rr.setRenderTarget(null); }; f.heavy = 1; a.jobs.push(f); }
  // a depth texture and the mirror must exist before they are read
  a.jobs.unshift(() => { for (const t of [sh, st]) { rr.setRenderTarget(t); rr.clear(true, true, false); } for (const q of cubes) for (let f = 0; f < 6; f++) { rr.setRenderTarget(q, f); rr.clear(true, true, false); } rr.setRenderTarget(vol, 0); rr.clear(true, false, false); rr.setRenderTarget(null); });
  const net = (A, B) => { const I = new Uint16Array(A * B * 6); for (let y = 0, k = 0; y < B; y++) for (let x = 0; x < A; x++) { const v = y * (A + 1) + x; I[k++] = v; I[k++] = v + 1; I[k++] = v + A + 1; I[k++] = v + A + 1; I[k++] = v + 1; I[k++] = v + A + 2; } const g = new BufferGeometry(); g.setIndex(new BufferAttribute(I, 1)); return g; };
  const sky = ctx.mat({ vs: V_SKY, fs: F_SKY, side: 'both' }), bk = ctx.mat({ vs: V_BACK, fs: F_BACK, side: 'both' }), ln = ctx.mat({ vs: V_LINE, fs: F_LINE, blend: 'mix', side: 'both' }); sky.depthWrite = bk.depthWrite = false; ln.depthTest = false;
  const mS = ctx.mesh(tri, sky, ORD.WATER); mS.userData.mirror = true;
  const snow = new BufferGeometry(); snow.setDrawRange(0, 1500); const sg = new InstancedBufferGeometry(); sg.setIndex(net(1, SROW).index); sg.instanceCount = 34;
  a.objects.push(ctx.mask(), mS, ctx.mesh(net(GP, GT), bk, ORD.WATER), ctx.mesh(sg, ctx.mat({ vs: V_SHAFT, fs: F_SHAFT, blend: 'add' }), ORD.SHAFT), ctx.mesh(snow, ctx.mat({ vs: V_SNOW, fs: F_SNOW, blend: 'add' }), ORD.SNOW, true), ctx.mesh(tri, ln, ORD.ADD + 9));
  return a;
}
