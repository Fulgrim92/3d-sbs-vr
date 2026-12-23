// Scene and post shaders. Every body is analytic: a screen-space quad around it, ray-traced per pixel,
// so silhouettes are antialiased without MSAA and nothing needs a depth buffer (drawn far to near).
export const COMMON = /*glsl*/`precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;
uniform vec4 U[6];
#define uC U[0]
#define uR U[1]
#define uU U[2]
#define uF U[3]
#define uP U[4]
#define uQ U[5]
const vec3 TE=vec3(420,0,60),MO=vec3(407,3,49),GI=vec3(-260,25,880),NB=vec3(2300,500,-1700),GX=vec3(-3600,1900,3800);
const vec3 GA=vec3(.3270885,.9345386,.1401808),GB=vec3(.9438584,-.3303504,0.),GC=vec3(.0463088,.1323108,-.9901259);
const vec3 XA=vec3(.2822163,.9407209,-.1881442),XB=vec3(.9578263,-.2873479,0.),XC=vec3(-.0540628,-.1802094,-.9821414);
float sat(float x){return clamp(x,0.,1.);}
vec3 eyeP(){return uC.xyz+uR.xyz*uR.w;}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c);}
`;
const PCG = /*glsl*/`
uint sd;
float rf(){sd=sd*747796405u+2891336453u;uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u;sd=(w>>22u)^w;return float(sd>>8u)*(1./16777216.);}
vec3 ball(){float z=rf()*2.-1.,a=rf()*6.2832,r=sqrt(1.-z*z);return vec3(r*cos(a),z,r*sin(a));}
`;
const QUAD = /*glsl*/`vec2 cor(){return vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;}
vec3 toView(vec3 e){return vec3(dot(e,uR.xyz),dot(e,uU.xyz),dot(e,uF.xyz));}
`;
// noise lookup with an explicit mip level: derivatives are undefined inside branches on some phone GPUs
const TN = /*glsl*/`uniform sampler3D tN;float lb;vec4 tn(vec3 p,float s){return textureLod(tN,p,max(lb+log2(s),0.));}
`;
export const V_FULL = COMMON + /*glsl*/`out vec2 n;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;n=p;gl_Position=vec4(p,0,1);}`;
// quad that tightly bounds a sphere (B) on screen, or the whole eye when inside it
export const V_BODY = COMMON + QUAD + /*glsl*/`uniform vec4 B;out vec2 n;
vec2 ext(float x,float z,float r){
  float t=x*x+z*z-r*r;if(t<=0.)return vec2(-99,99);t=sqrt(t);
  float a=z*t+r*x,b=z*t-r*x;return vec2(a>0.?(x*t-r*z)/a:-99.,b>0.?(x*t+r*z)/b:99.);}
void main(){
  vec3 v=toView(B.xyz-eyeP());vec4 b=vec4(-1,-1,1,1);
  if(dot(v,v)>B.w*B.w*1.01){
    if(v.z<-B.w){gl_Position=vec4(2,2,0,1);return;}
    vec2 bx=ext(v.x,v.z,B.w)/uU.w+uP.x,by=ext(v.y,v.z,B.w)/uF.w;
    b=clamp(vec4(bx.x,by.x,bx.y,by.y)+vec4(-1,-1,1,1)*uP.zwzw,-1.,1.);
  }
  n=mix(b.xy,b.zw,cor()*.5+.5);gl_Position=vec4(n,0,1);
}`;
const RAY = COMMON + /*glsl*/`
in vec2 n;out vec4 o;
// uQ.y = squared edge of the headset's view: nothing beyond it can be seen, so it is not drawn
vec3 ray(){vec2 q=vec2((n.x-uP.x)*uU.w,n.y*uF.w);if(uQ.y>0.&&dot(q,q)>uQ.y)discard;return normalize(uF.xyz+uR.xyz*q.x+uU.xyz*q.y);}
// x = hit distance, y = squared miss distance, z = distance to closest approach, w = pixel coverage
vec4 sph(vec3 ro,vec3 rd,vec3 c,float r){
  vec3 k=c-ro;float b=dot(k,rd);vec3 q=k-b*rd;float d=dot(q,q),t=b-sqrt(max(r*r-d,0.)),pw=max(b,0.)*uP.w*uF.w+1e-6;
  return vec4(t,d,b,clamp((r-sqrt(d))/pw+.5,0.,1.)*step(0.,t));}
`;
export const F_SKY = RAY + /*glsl*/`uniform samplerCube tS;void main(){o=vec4(texture(tS,ray()).rgb*mix(.22,1.,smoothstep(.02,.42,uF.w))*mix(1.,.30,smoothstep(1500.,3500.,length(uC.xyz))),1);} // fades as the telescope zooms past the map's detail, and far out, where the exposure is long and something else is the subject`;

// ---- the star
export const F_SUN = RAY + TN + /*glsl*/`
void main(){
  vec3 rd=ray(),ro=eyeP();vec4 h=sph(ro,rd,vec3(0),30.);float tm=uC.w;lb=log2(max(h.z,1.)*uP.w*uF.w/30.*64.);
  float dn=sqrt(h.y)/30.;vec3 qn=normalize(ro+rd*h.z);
  vec3 c=vec3(0);float al=0.;
  if(h.z>0.){
    // corona: only the way round the limb counts, so streamers run out straight; farther out the field lines lean towards the equator
    float hgt=max(dn-1.,0.);vec3 cx=normalize(ro),a=normalize(qn-cx*dot(qn,cx));float ya=a.y;
    a.y*=1.+1.1*(1.-exp(-hgt*.9));a=normalize(a);
    float s1=tn(a*.62+vec3(0,tm*.0016,0),.62).r;vec4 s2=tn(a*1.9+vec3(tm*.002),1.9),s3=tn(a*7.3-vec3(tm*.003,0,hgt*.03),7.3);
    // wide helmets that narrow to rays, fine threads laid through them, short plumes at the poles
    float w=s1*1.1+s2.b*.75+(s3.b-.5)*.26-.46*(1.-exp(-hgt*1.6))-.16,st=w*w*w*(w>0.?1.:0.)*(.72+.55*s3.r);
    float lr=log(max(dn,1.)),pl=smoothstep(.55,.95,abs(ya))*exp(-lr*4.2)*(.10+.5*s3.b*s3.b);
    c=vec3(1,.80,.58)*(st*exp(-lr*3.1)*.80+pl*.45)+vec3(1,.52,.20)*exp(-lr*10.)*(.24+st*.5);
    c*=smoothstep(4.9,2.2,dn);
    if(hgt<.32){
      // prominences: glowing gas hung on arches of the magnetic field, one or none in every twelfth of the limb
      float q=atan(ya,dot(a,normalize(cross(vec3(0,1,0),cx))))*1.9099,id=floor(q),k=fract(sin(id*78.23+3.3)*437.58),R=.05+.12*k*k;
      float lf=tn(vec3(q*2.3,hgt*9.-tm*.010,id*.37),5.).b;vec2 e=vec2((fract(q)-.5)*.5236,hgt+R*.18);e.x+=e.y*(k-.5)*.9;
      float r=length(e*vec2(1.,.72+.5*k))/R+(lf-.5)*.42,ar=exp(-pow((r-1.)*9.,2.))+.30*exp(-pow((r-.72)*10.,2.));
      ar*=step(.42,fract(k*7.1))*smoothstep(.02,.11,.5-abs(fract(q)-.5))*(.25+1.7*lf);
      c=c*(1.-.6*sat(ar))+vec3(1,.20,.055)*(ar*4.2+exp(-hgt*75.)*(.7+1.5*lf));
    }
  }
  if(h.w>0.){
    vec3 p=normalize(ro+rd*h.x);float mu=max(dot(p,-rd),0.);
    vec4 wa=tn(p*2.1+.4-tm*.0011,2.1);vec3 w=vec3(tn(p*2.1+tm*.0012,2.1).r,wa.rb)-.5;
    vec3 q=p+w*.05;
    float g1=tn(q*3.6+vec3(0,tm*.0024,0),3.6).a,g2=tn(q*8.3-vec3(tm*.003,0,0),8.3).a;
    float g3=tn(q*23.+vec3(0,0,tm*.004),23.).a;float gr=smoothstep(.62,.12,g1)*.26+smoothstep(.6,.1,g2)*.40+smoothstep(.6,.08,g3)*.46;           // bright cells, dark lanes
    float big=tn(p*.62+w*.12+.21,.62).r,act=tn(p*.83+w*.22+.63,.83).b;
    float lat=abs(p.y),belt=smoothstep(.72,.45,lat);
    float sc=tn(p*.47+w*.03+.37,.47).a+(g2-.4)*.07,sz=smoothstep(.50,.66,act)*belt;
    float spot=smoothstep(.0,.05,sz*.40-sc),um=smoothstep(.0,.03,sz*.24-sc);spot=max(spot,um);
    float fila=smoothstep(.035,.0,abs(tn(p*.9+w*.45+.1,.9).b-.5))*smoothstep(.5,.62,big);
    float fac=smoothstep(.54,.66,act)*(1.-spot)*belt;
    float net=smoothstep(.10,.0,abs(tn(p*3.1+w*.3+.9,3.1).b-.5));float t=.13+.50*gr*(.75+.5*big)+.42*(big-.5)+fac*(.28+.46*net*net)*(1.25-mu*.7)+net*.06;
    t*=1.-.42*spot-.36*um;t*=1.-.42*fila;
    float ld=.13+.87*pow(mu,.72);
    t*=ld;
    vec3 k=mix(vec3(.34,.015,.001),vec3(1,.21,.02),smoothstep(.03,.30,t));k=mix(k,vec3(1,.56,.18),smoothstep(.27,.60,t));k=mix(k,vec3(1,.94,.80),smoothstep(.56,.90,t));
    c=mix(c,k*(.35+t*5.)+vec3(1,.25,.05)*pow(1.-mu,5.)*1.4,h.w);al=h.w;
  }
  o=vec4(c,al);
}`;

// ---- ocean world with single-scattering air. Heights are in planet radii / 6: the air thins by e every .018, cloud tops reach CT
export const F_TERRA = RAY + TN + /*glsl*/`uniform samplerCube tA,tB,tC;uniform sampler2D tT;
const vec3 bR=vec3(1.35,4.3,9.6)*1.33,bM=vec3(3.),bO=vec3(1.,2.25,.08);
const float SUN=4.4,PHI=1.8,CT=.034,AT=6.13;const vec3 WB=vec3(1.04,1.12,1.30);
vec3 T0(float g){return mix(vec3(1.,.42,.16),vec3(1.),smoothstep(-.02,.22,g));}
vec3 air(float mu,float h){return texture(tT,vec2((mu+.36)/1.36,clamp(h/.13,.01,.99))).rgb;}
void main(){
  vec3 rd=ray(),ro=eyeP(),l=normalize(-TE),k=ro-TE;
  vec4 h=sph(ro,rd,TE,6.);
  float ha=sqrt(max(AT*AT-h.y,0.));
  if(h.y>AT*AT||h.z+ha<0.){discard;}
  float tm=uC.w,rot=tm*.02+PHI;bool hit=h.y<36.&&h.x>0.;
  float t0=max(h.z-ha,0.),t1=hit?h.x:h.z+ha,tc=clamp(h.z,t0,t1);
  // march with samples packed round the densest point of the path
  float u0=-sqrt(tc-t0),u1=sqrt(t1-tc),du=(u1-u0)*.125;
  float c=dot(rd,l),pR=.0597*(1.+c*c),g=.76,pM=.1194*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5));
  vec2 od=vec2(0);float oz=0.;vec3 S=vec3(0);
  for(int i=0;i<8;i++){
    float u=u0+(float(i)+.5)*du,t=tc+u*abs(u),dt=2.*abs(u)*du;
    vec3 p=k+rd*t;float r=length(p),z=max(r-6.,0.),mu=dot(p,l)/r;
    vec2 d=exp(-z/vec2(.018,.008))*dt;float y=(z-.045)/.018;float dz=exp(-y*y)*dt;
    od+=d*.5;oz+=dz*.5;
    vec3 T=air(mu,z),V=exp(-(bR*od.x+bM*od.y+bO*oz));
    S+=V*(T*(bR*d.x*pR+bM*d.y*pM)+bR*d.x*.012*smoothstep(-.2,.25,mu)*vec3(.5,.75,1));
    od+=d*.5;oz+=dz*.5;
  }
  vec3 V=exp(-(bR*od.x+bM*od.y+bO*oz)),col=S*SUN*mix(vec3(.90,1.17,1.10),vec3(.86,1.20,1.02),V.b)*(hit?mix(.40,1.,smoothstep(24.,35.9,h.y)):1.);
  // three wavelengths alone would turn deep twilight violet: the eye sees it blue
  col-=mix(vec3(.85,0,.12),vec3(.1,-.12,.9),smoothstep(.6,1.2,col.r/(col.b+1e-5)))*max(min(col.r,col.b)-col.g*.8,0.);
  float cover=hit?h.w:0.,lg=dot(normalize(k+rd*h.z),l);
  // map lookups stay outside the branch so their filtering is well defined at the limb
  vec3 p=normalize(k+rd*h.x),m=ry(p,rot);
  float px=max(h.x,1e-3)*uP.w*uF.w/6.;lb=log2(px*64.);
  // close by, fine noise bends the map lookup, so coasts and biomes break up into bays and islets instead of blurring
  float near=smoothstep(.0022,.0006,px),nr2=smoothstep(.0007,.0002,px);vec3 d1=vec3(0),d2=vec3(0);
  if(near>0.){d1=tn(m*27.,27.).rbr-.5;d2=tn(m*83.,83.).brb-.5;}
  vec3 mw=m+(d1*.0045+d2*.0022)*near;vec4 A=texture(tA,mw),B=texture(tB,mw);
  float nv=max(dot(p,-rd),.02),lc0=log2(max(px*400./sqrt(max(nv,.05)),1.));
  if(hit){
    float ndl=dot(p,l);vec3 lm=ry(l,rot),vm=ry(-rd,rot);
    vec3 alb=A.rgb*A.rgb;float sea=mix(A.a,smoothstep(.36,.64,A.a+(d2.x+d1.y*.5)*.5*A.a*(1.-A.a)*4.),near);
    // a thin pale line of surf and sand where land meets sea
    float shore=smoothstep(.02,.4,A.a)*smoothstep(.98,.6,A.a)*near;alb=mix(alb,vec3(.40,.37,.27),shore*.16*(1.-sea));
    alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,1.08);
    vec3 N=normalize(m+(B.rgb-.5)/1.4);
    if(near>0.){vec3 dt=d1+d2*.9;N=normalize(N+(B.rgb-.5)*.25*near+dt*near*.11*(1.-sea));alb*=1.+(dt.x*.5+dt.y*.35)*near*(1.-sea*.85);}
    // low sun: the light turns gold, then rose, and the white balance lets it
    vec3 wb=mix(vec3(1.22,1.0,.92),WB,smoothstep(.0,.4,ndl)),T=air(ndl,.0)*wb;
    // the cloud deck turns a little faster than the ground. Close by it has height: the ray walks down through it in four steps
    // until it meets a cloud top, so towers stand up, hide what is behind them and part in stereo
    float cr=rot+tm*.0035;vec4 hc=sph(ro,rd,TE,6.+CT);
    vec3 mt=ry(normalize(k+rd*max(hc.x,0.)),cr),mb=ry(p,cr),lc=ry(l,cr),mc=mix(mt,mb,.45);
    vec3 wq=near>0.?(tn(mb*27.,27.).rbr-.5)*.006*near:vec3(0);
    if(near>0.){
      float s=.1,e0=1.,s0=0.;
      for(int i=0;i<4;i++){float e1=1.-s-smoothstep(.02,.95,textureLod(tC,mix(mt,mb,s)+wq,lc0).r);if(e1<0.){s=mix(s0,s,e0/(e0-e1));break;}s0=s;e0=e1;s+=.23;}
      mc=mix(mc,mix(mt,mb,min(s,.8)),near);
    }
    // lo = which way, and how far, a shadow falls for a unit of height
    vec3 lo=-(lc-mc*dot(mc,lc))/max(ndl,.28);
    vec2 cl=textureLod(tC,mc+wq,lc0).rg;
    float c1=textureLod(tC,mc+wq-lo*.005,lc0).r,c2=textureLod(tC,mc+wq-lo*.012,lc0+2.3).r;
    float th=cl.r,lit=.42+th*.30+(th-c1)*2.6+(th-c2)*1.9;cl.r=smoothstep(.01,.80,th);
    float ci=cl.g*cl.g*(1.5-cl.g*.5)*(1.-cl.r);
    if(near>0.){
      // close by the edges boil up into heaps, each with a sunny and a shaded side
      float g2=tn(mc*61.,61.).g,g3=tn(mc*61.-lo*.16,61.).g,e=(g2-.42)*1.1+(tn(mc*230.,230.).g-.42)*(.4+.5*nr2);
      float x=th+e*.50*smoothstep(.0,.16,th)*(1.25-th);
      cl.r=mix(cl.r,smoothstep(.06,.36,x),near);lit+=(clamp((g2-g3)*3.2,-.5,.5)+(min(x,1.5)-.50)*.8)*near;}
    lit=1.32*(1.-exp(-max(lit,.05)*1.12));
    float sh=1.-.82*smoothstep(.10,.42,textureLod(tC,mb+wq-lo*.0065,lc0).r);
    float df=max(dot(N,lm),0.)*smoothstep(-.02,.12,ndl);
    vec3 amb=vec3(.10,.17,.32)*smoothstep(-.22,.35,ndl)*.55+vec3(.0040,.0062,.0120);
    vec3 e=T*df*sh*(SUN*.318)+amb;
    vec3 gc=alb*e;
    // sea: Fresnel sky reflection and the sun's glitter: a tight core in a wide sheen, streaked by wind and slicks
    float F=.02+.98*pow(1.-nv,5.);
    vec3 rn=tn(m*vec3(27.,43.,27.)+tm*.004,43.).rbg-.5,H=normalize(lm+vm);
    float nh=max(dot(normalize(m+rn*.030*(.3+near)),H),0.),sl=max(1.+(rn.x+d1.y*1.3+d2.x*.8)*1.9*(.35+near*.65),.10),a2=mix(.020,.0070,near)*sl,dd=nh*nh*(a2-1.)+1.,a3=.045,d3=nh*nh*(a3-1.)+1.;
    float F2=.02+.98*pow(1.-max(dot(H,vm),0.),5.);
    gc+=sea*sh*T*vec3(1.06,1.,.88)*SUN*F2*(a2/(dd*dd)*.62+a3/(d3*d3)*.17*sl)*.0796/max(nv+.08,.1)*max(ndl,0.)*1.5;
    gc+=sea*F*vec3(.12,.22,.42)*smoothstep(-.15,.4,ndl)*.7;
    // clouds: relief from the density gradient towards the sun
    vec3 Tc=air(ndl,.025);Tc=mix(Tc*vec3(1.00,1.05,1.01),vec3(1.,.60,.36)*Tc.r,smoothstep(.22,.0,ndl)*.55);
    float night=smoothstep(.04,-.12,ndl);
    vec3 cc=Tc*(max(ndl,0.)*.86+.13*smoothstep(-.06,.2,ndl))*lit*(SUN*.205)+amb*(.34+.42*sat(lit))+vec3(.0045,.0065,.0110)*night*lit;
    float cd=cl.r;
    // towns: warm streets round white hearts; close by they break up into single quarters
    float cy=B.a*mix(1.,sat(.25+(d2.x+d1.z*.6)*3.6)*1.7,near);
    vec3 lights=mix(vec3(1,.50,.17),vec3(1,.84,.62),sat(cy*1.2))*(cy*cy*cy*10.+cy*.30)*night;
    gc+=lights;
    gc=mix(gc,cc,cd*.97);gc=mix(gc,cc*1.1+amb*.3,sat(ci*.34));
    gc+=lights*cd*.05;
    // northern lights: a ragged green ring round each pole, on the dark side
    float au=(abs(p.y)-.925-.012*sin(m.x*17.+tm*.05)-.008*sin(m.z*41.-tm*.07))/.010;au=au>0.?exp(-au*.8):exp(-au*au);
    gc+=vec3(.10,.75,.34)*au*(.55+.45*sin(m.x*63.+m.z*47.+tm*.2))*night*.12;
    col+=gc*pow(V,vec3(.42,.46,.50))*cover;
  }else{
    // the edge of the air from the side: a white seam of dense air, sheets of haze, blue thinning into black, and over the night the green and red airglow
    float hc=sqrt(h.y)-6.;float nt=smoothstep(.12,-.25,lg),dy=smoothstep(-.16,.1,lg),cs=step(0.,h.z)*smoothstep(12.,3.,length(k)-6.);
    col*=1.+cs*(.06*sin(hc*550.+1.)*exp(-hc*43.)+.03*sin(hc*1260.)*exp(-hc*66.));
    vec3 a=(hc-vec3(.080,.103,.046))/vec3(.0050,.014,.0024);a=exp(-a*a);
    col+=(vec3(.20,.72,.26)*a.x*.085*(nt*.85+.07)+vec3(.55,.15,.10)*a.y*.018*(nt*.8+.2)+vec3(.35,.70,1.)*a.z*.07*dy*(1.2-dy)*T0(lg))*cs;
  }
  // the seam of dense air right on the edge, on both sides of it
  float sm=hit?smoothstep(35.2,36.,h.y):exp(-(sqrt(h.y)-6.)*80.);
  col+=vec3(.42,.68,1.)*T0(lg)*sm*sm*.17*smoothstep(-.16,.1,lg)*step(0.,h.z)*smoothstep(12.,3.,length(k)-6.);
  float ex=1.-dot(V,vec3(.3,.45,.25));
  o=vec4(col,max(cover,ex));
}`;

// ---- airless bodies share one baked cratered globe
export const F_ROCK = RAY + TN + /*glsl*/`uniform samplerCube tM;uniform vec4 B;uniform vec4 K,G,L;
void main(){ // K = tint + map turn, G = second light direction + strength, L = sun direction + base brightness
  vec3 rd=ray(),ro=eyeP();vec4 h=sph(ro,rd,B.xyz,B.w/1.01);
  float r=B.w/1.01;vec3 p=(ro+rd*h.x-B.xyz)/r,m=ry(p,K.w).yzx;
  vec4 t=texture(tM,m);if(h.w<=0.)discard;vec3 dn=(t.rgb-.5)/.8;
  float px=h.x*uP.w*uF.w/r,near=smoothstep(.0035,.0008,px);lb=log2(px*64.);
  if(near>0.){vec4 w=tn(m*47.,47.);dn+=((tn(m*23.,23.).rbr-.5)*.10+(tn(m*97.,97.).brb-.5)*.16)*near;t.a*=1.+((w.r-.5)*.4+(w.a-.45)*.35)*near;}
  vec3 N=normalize(m+dn);N=ry(N.zxy,-K.w);
  float nl=dot(N,L.xyz),g=dot(p,L.xyz),nv=max(dot(N,-rd),.05),sh=1.;
  // long shadows: walk towards the sun and add up the slopes on the way; ground that rises above the sun's ray stands in the light
  if(g>-.12&&g<.75){
    vec3 lm=ry(L.xyz,K.w).yzx,s=normalize(lm-m*dot(m,lm));float te=g/sqrt(1.-g*g),x=0.,H=0.,a=-dot(dn,s),l0=max(log2(px*660.),0.),st=.007+.006*sat(1.-g*2.);
    for(int i=0;i<4;i++){vec3 q=normalize(m+s*(x+st));float b=-dot(textureLod(tM,q,l0+.5*float(i)).rgb-.5,s)*1.25;H+=(a+b)*.5*st;x+=st;a=b;sh=min(sh,1.-smoothstep(-.10,.22,H/x-te));st*=1.75;}
  }
  // Lommel-Seeliger: flat, chalky full-phase look with crisp relief near the terminator
  nl=.5*(nl+sqrt(nl*nl+.006));float f=nl/(nl+nv)*smoothstep(-.07,.05,g)*mix(1.,sh,.97);
  float back=max(dot(rd,-L.xyz),0.);f*=1.+.35*pow(back,12.);
  vec3 a=K.rgb*mix(vec3(1.05,1.,.93),vec3(.95,.99,1.04),sat(1.5-t.a*2.6))*t.a*(.09+1.0*t.a);
  vec3 c=a*(f*L.w+G.w*max(dot(N,G.xyz),0.)*vec3(1.0,1.4,2.2)+.0015+.045*max(g,0.)*L.w);
  o=vec4(c,1)*h.w;
}`;

// ---- gas giant
const RINGS = /*glsl*/`uniform sampler2D tR;
float tau(float r,float lod){float w=exp2(lod)/93.;return textureLod(tR,vec2((r-30.)/22.,.5),lod).a*1.7*clamp((r-30.)/w+.5,0.,1.)*clamp((52.-r)/w+.5,0.,1.);}
`;
export const F_GIANT = RAY + RINGS + TN + /*glsl*/`uniform samplerCube tG;
void main(){
  vec3 rd=ray(),ro=eyeP(),l=normalize(-GI);vec4 h=sph(ro,rd,GI,22.);
  float tm=uC.w,ed=sqrt(h.y);
  vec3 q=normalize(ro+rd*h.z-GI);float lim=smoothstep(-.25,.5,dot(q,l));
  vec3 hz=vec3(.82,.66,.45)*exp(-max(ed-22.,0.)/.16)*lim*.5*step(0.,h.z);
  vec3 p=ro+rd*h.x-GI,w=p/22.;
  vec3 m=ry(vec3(dot(w,GB),dot(w,GA),dot(w,GC)),tm*.03*.6);
  // cloud streets drift slowly along the jets
  float f=fract(tm*.02),j=sin(m.y*24.)*.022;
  vec3 a=texture(tG,ry(m,j*f)).rgb,b=texture(tG,ry(m,j*(f-1.))).rgb;
  float tp=-dot(p,GA)/dot(l,GA),sh=1.,sr=length(p+l*tp),sfw=fwidth(sr);
  if(h.w<=0.){o=vec4(hz,0);return;}
  vec3 c=mix(a,b,f);c*=c;
  float px=h.x*uP.w*uF.w/22.,near=smoothstep(.004,.001,px);lb=log2(px*64.);
  if(near>0.)c*=1.+((tn(m*vec3(5,26,5),13.).b-.5)*.65+(tn(m*vec3(13,60,13),30.).r-.5)*.55)*near;
  float ndl=dot(w,l),mu=max(dot(w,-rd),0.);
  // sun low on the horizon reddens; limb darkens and hazes over
  float d=smoothstep(-.09,.25,ndl)*max(ndl+.04,0.);
  vec3 sun=mix(vec3(1.,.42,.16),vec3(1.,.97,.92),smoothstep(-.02,.3,ndl));
  float sf=log2(max(sfw*170.,11.));
  if(tp>0.)sh=exp(-tau(sr,sf)*2.1);
  float ph=pow(max(d,1e-4),.82)*pow(mu,.32);
  vec3 col=c*sun*ph*sh*1.15;
  // light bounced off the rings on to the night side
  float rs=sat(1.-abs(dot(w,GA))*1.25)*smoothstep(.35,-.35,ndl);
  col+=c*vec3(.85,.72,.55)*rs*.022;
  float rim=pow(1.-mu,3.5);
  col=mix(col,vec3(.50,.47,.43)*ph*sh*1.2,rim*.5);
  col+=vec3(.9,.65,.42)*pow(1.-mu,7.)*smoothstep(-.12,.4,ndl)*.35;
  o=vec4(col*h.w+hz*(1.-h.w),h.w);
}`;
// ring sheet: thin slab of ice, lit from its far side or shining through
export const F_RING = RAY + RINGS + TN + /*glsl*/`
void main(){
  vec3 rd=ray(),ro=eyeP(),l=normalize(-GI);float dn=dot(rd,GA),tr=-dot(ro-GI,GA)/dn;
  if(tr<=0.)discard;
  vec3 p=ro+rd*tr-GI;float r=length(p),x=(r-30.)/22.;if(x<0.||x>1.)discard;
  lb=log2(tr*uP.w*uF.w/sqrt(max(abs(dn),.02))*64.);
  // radial footprint only: detail stays sharp along the grazing direction where it can
  float fw=tr*uP.w*uF.w*mix(1.,1./max(abs(dn),.02),abs(dot(normalize(rd-GA*dn),p/r)));
  vec4 R=textureLod(tR,vec2(x,.5),log2(max(fw/22.*2048.,1.)));
  float T=R.a*1.7,eg=sat((1.-x)*22./fw)*sat(x*22./fw);
  float a=atan(dot(p,GC),dot(p,GB))-uC.w*.03/pow(r/30.,1.5);
  float nr=smoothstep(30.,3.,tr);
  if(nr>0.){
    float ar=a*r,fr=log2(fw*64.),lg=log2(tr*uP.w*uF.w/max(abs(dn),.03)*64.);
    // grooves: only the radius matters, so they stay crisp along the orbit
    lb=fr;vec2 g0=tn(vec3(r*1.9,.63,.41),3.).rb-.5;float g1=g0.x,g2=g0.y,fn=smoothstep(14.,3.5,tr),g3=fn<1.?(tn(vec3(r*11.,.12,.77),11.).r-.5)*(1.-fn):0.;
    // wakes and grain: footprint of the long side of the pixel, so nothing smears towards the viewer
    lb=lg;vec2 w=vec2(r+ar*.35,ar-r*.35);
    vec2 k0=tn(vec3(w.x*.75,w.y*.31,.6),1.1).rb-.5;float k1=k0.x,k2=k0.y,d1=0.,d2=0.,k3=0.;
    // nearer still the sheet falls apart into single pieces: cells of the noise, bright at their hearts
    if(fn>0.){vec4 k9=tn(vec3(r*4.1+k2*.4,ar*4.1,.35),4.1),k8=tn(vec3(r*9.7,ar*9.7+k1,.85),9.7);k3=k9.b-.5;d1=smoothstep(.42,.17,k9.a+.10*(k8.r-.5));d2=smoothstep(.44,.16,k8.a);}
    float gv=(g1*.45+g2*.6+g3*.9)*nr,wk=(k1*.30+k2*.25)*nr;
    // close by one looks down between the pieces into the dark; far off they close up into a sheet
    T*=max(1.+gv*2.2+wk*1.3,.06)*mix(1.,.55,nr)*mix(1.,d1*1.4+d2*.8*fn+.055,fn);
    R.rgb=mix(R.rgb,vec3(dot(R.rgb,vec3(.33))),nr*.45)*max(1.+gv*.9+wk*.3,.2)*(1.+fn*(k3*2.+d1*.5))*mix(vec3(1),mix(vec3(1.04,.98,.90),vec3(.95,.99,1.04),sat(.5+g1*2.)),nr);
  }
  float al=1.-exp(-T*1.5/max(abs(dn),.09));
  vec4 s=sph(p+GI,l,GI,22.);float sd=sqrt(s.y);
  float shd=s.z>0.?smoothstep(21.6,22.5,sd):1.;
  vec3 st=mix(vec3(1.,.5,.26),vec3(1),s.z>0.?smoothstep(22.1,23.4,sd):1.);
  float ca=dot(rd,l),fwd=pow(max(ca,0.),10.);
  float side=step(0.,-dn*dot(l,GA)); // 1 = sunlit face
  float br=mix(mix(.95,.42,sat(T*.75)),1.15,side)+fwd*2.6*exp(-T)+pow(max(-ca,0.),24.)*.5;
  vec3 c=R.rgb*R.rgb*st*(shd*br+.012)*mix(.60,.43,nr)*(.30+.9*R.a)+R.rgb*vec3(.8,.62,.42)*.05*sat(1.4-r/40.)*smoothstep(.0,.4,dot(p/r,l)*.5+.5);
  vec4 h=sph(ro,rd,GI,22.);float vis=h.x<tr&&h.y<500.?1.-h.w:1.;
  float fade=smoothstep(.15,1.6,tr);
  o=vec4(c,1)*al*vis*fade*eg;
}`;
export const V_ICE = COMMON + QUAD + PCG + RINGS + /*glsl*/`
out vec2 q;flat out vec4 c;flat out vec4 s;
void main(){
  sd=uint(gl_InstanceID)*7919u+13u;q=cor();
  float x=rf(),r=30.+22.*x,a=rf()*6.2832+uC.w*.03/pow(r/30.,1.5);
  float y=rf()+rf()+rf()-1.5;
  float z=rf(),rw=.010+.055*z*z*z*z,ed=1.;
#ifdef NEARBY
  // a denser swarm that travels with the viewer: same orbits, wrapped into the sector in view
  vec3 k0=uC.xyz-GI;float c0=atan(dot(k0,GC),dot(k0,GB))+.2;const float W=.42;
  float da=a*W*.31831-c0+W;da=da-floor(da/(2.*W))*2.*W-W;a=c0+da;ed=smoothstep(W,W-.08,abs(da))*smoothstep(12.,3.,abs(dot(k0,GA)));
  rw=.006+.034*z*z*z*z*z;y*=1.5;
#endif
  vec3 pw=GI+(GB*cos(a)+GC*sin(a))*r+GA*y*.24;
  vec3 l=normalize(-GI),o2=GI-pw;float b=dot(o2,l);vec3 k=o2-b*l;float d=sqrt(dot(k,k));
  float sh=b>0.?smoothstep(21.6,22.6,d):1.;
  vec3 v=toView(pw-uC.xyz)-vec3(uR.w,0,0);
  float dens=tau(r,0.),px=max(v.z,1e-3)*uF.w*uP.w,rx=rw/px,rp=max(rx,.9)+.6;
  // hidden behind the planet?
  vec3 e=pw-eyeP();float el=length(e);vec3 rd=e/el,o3=GI-eyeP();float bb=dot(o3,rd);
  float hid=bb>0.&&bb<el&&dot(o3,o3)-bb*bb<484.?0.:1.;
  float fd=smoothstep(.15,.4,v.z/uP.y)*hid*ed;
  float al=min(rx*rx/(rp*rp)*1.5,1.)*mix(.55,1.,smoothstep(.8,2.5,rx))*fd*smoothstep(.04,.3,dens);
  if(v.z<=0.||al<.004){gl_Position=vec4(2,2,0,1);return;}
  // tumbling faces catch the sun for a moment
  float gw=rf(),tw=pow(.5+.5*sin(uC.w*(.8+2.2*gw)+gw*91.),22.)*3.2;
  vec3 lv=toView(l);
  c=vec4(mix(vec3(1.,.93,.83),vec3(.90,.96,1.),rf())*(.35+.55*rf()+tw*mix(1.,.2,smoothstep(1.5,5.,rx)))*(sh*.98+.02)*mix(.4,1.,smoothstep(30.,6.,v.z)),al);
  s=vec4(lv,rp);
  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);
}`;
export const F_ICE = COMMON + /*glsl*/`in vec2 q;flat in vec4 c;flat in vec4 s;out vec4 o;
void main(){
  float h=c.r*97.+c.b*53.,th=atan(q.y,q.x),lp=1.15+.15*sin(th*2.+h)+.10*sin(th*3.+h*1.7)+.07*sin(th*7.+h*2.3);
  float d=dot(q,q)*lp*lp;if(d>1.)discard;float e=sat((1.-sqrt(d))*s.w*.8);
  vec3 N=normalize(vec3(q+.28*sin(q.yx*5.+h)+.16*sin(q*11.+h*2.),-sqrt(1.-d)));
  // big pieces are broken chunks with flat faces, tiny ones points
  N=normalize(mix(N,floor(N*1.6+fract(h*vec3(3.1,1.7,2.3)))+.5-fract(h*vec3(3.1,1.7,2.3)),.55));
  float nl=dot(N,s.xyz);vec3 f=mix(vec3(.9),vec3(1.,.985,.95)*max(nl,0.)*1.7+vec3(.035,.045,.06)+vec3(.05,.10,.15)*pow(sat(1.-abs(nl-.05)*2.2),2.),smoothstep(2.,5.,s.w));
  float a=c.a*mix(exp(-d*2.5)*1.3,e,smoothstep(2.,5.,s.w));
  o=vec4(c.rgb*f,1)*min(a,1.);
}`;
// boulders: sorted on the CPU, each a noise-carved lump traced inside its quad
export const V_ROCKS = COMMON + QUAD + /*glsl*/`in vec4 a;in vec4 b;out vec2 q;flat out vec4 c;flat out vec4 e;
void main(){
  q=cor()*1.04;vec3 v=toView(a.xyz-uC.xyz)-vec3(uR.w,0,0);
  float R=a.w*smoothstep(0.,1.,b.w)*smoothstep(.2,.75,v.z/uP.y); // at the far edge of the swarm they grow out of nothing, and right before the eyes they draw back
  if(v.z<=.05||R<=0.){gl_Position=vec4(2,2,0,1);return;}
  c=vec4(a.xyz,R);e=vec4(b.xyz,1);
  float rp=R*1.04/(v.z*uF.w*uP.w);
  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);
}`;
export const F_ROCKS = COMMON + TN + /*glsl*/`in vec2 q;flat in vec4 c;flat in vec4 e;out vec4 o;
mat3 M;
const vec3 PL[7]=vec3[7](vec3(.58,.58,.58),vec3(-.71,.41,.57),vec3(.12,-.95,.30),vec3(-.35,-.26,-.90),vec3(.86,-.30,-.42),vec3(-.88,-.46,.10),vec3(.10,.72,-.69));
// a lump of ice with pieces split off it along flat faces
float rad(vec3 n){vec3 p=M*n;float r=.80+.15*sin(p.x*1.7+p.y*.8+e.y*9.)*sin(p.z*1.9-p.y*1.1+e.z*9.+.6),h=e.x*7.3+e.z;
  for(int i=0;i<7;i++){h=fract(h*1.7+.31);r=min(r,(.50+.42*h)/max(dot(p,PL[i]),.1));}
  return r+(tn(p*.6+e.xyz,.6).b-.5)*.11;}
void main(){
  vec3 l=normalize(-GI),to=normalize(c.xyz-eyeP());
  vec3 X=normalize(cross(uU.xyz,to)),Y=cross(to,X);if(dot(X,uR.xyz)<0.)X=-X;
  float a=e.x*40.+uC.w*(.05+.12*e.y),ca=cos(a),sa=sin(a);
  M=mat3(ca,0,sa,0,1,0,-sa,0,ca)*mat3(1,0,0,0,e.y,sqrt(1.-e.y*e.y),0,-sqrt(1.-e.y*e.y),e.y);
  float d=length(q);lb=log2(fwidth(q.x)*64.);if(d>1.02)discard;
  vec3 t=(X*q.x+Y*q.y)/max(d,1e-4);
  float R=rad(t),w=fwidth(d)*1.1;
  // refine the hit on the lumpy surface along the view ray
  float z=sqrt(max(R*R-d*d,0.));
  float al=sat((R-d)/w+.5);if(al<=0.)discard;
  for(int i=0;i<3;i++){vec3 h=X*q.x+Y*q.y-to*z;float r=rad(normalize(h));z=mix(z,sqrt(max(r*r-d*d,0.)),.75);}
  vec3 h=normalize(X*q.x+Y*q.y-to*z);
  vec3 T1=normalize(cross(h,vec3(.3,1,.2))),T2=cross(h,T1);const float E=.05;
  float r0=rad(h);vec3 N=normalize(h-T1*(rad(normalize(h+T1*E))-r0)/E/r0-T2*(rad(normalize(h+T2*E))-r0)/E/r0);
  vec4 k1=tn(M*h*1.9,1.9)-.5,k2=tn(M*h*5.2,5.2)-.5;
  N=normalize(N+k1.rbr*.45);
  // broken ice: bright frost, bluer where it is clean and thick, grey where dust has settled; faces flash, thin edges let the sun through
  vec3 Nf=normalize(N+k2.rbr*.9+k1.brb*.4),H=normalize(l-to);
  vec3 o2=GI-c.xyz;float b=dot(o2,l);float sh=b>0.?smoothstep(21.6,22.6,length(o2-b*l)):1.;
  float nl=max(dot(N,l),0.),bk=max(dot(to,l),0.),thn=exp(-z*5.);
  vec3 al2=mix(vec3(.72,.68,.62),vec3(.90,.94,.98),sat(.62+k1.b*1.9+e.z*.3-.1))*(.90+k2.r*.6+k1.g*.4);
  vec3 up=GA*sign(dot(c.xyz-GI,GA));
  // sun; then what the sheet below, the planet and the inside of the ice itself send back
  float wr=sat(.32+dot(N,l))*sat(1.-nl*1.6);
  vec3 col=al2*(vec3(1.,.975,.93)*nl*1.75*sh+vec3(.010,.014,.022)+.085*vec3(1.,.88,.70)*sat(.45-.55*dot(N,up))*(.4+.6*sh)+.045*vec3(1,.78,.52)*sat(dot(N,normalize(o2))))
    +sh*(vec3(.62,.80,.92)*(wr*.05+(.02+bk*.40)*thn)+vec3(1.,.98,.94)*(pow(sat(dot(Nf,H)),60.)*2.4+pow(sat(dot(N,H)),10.)*.12));
  o=vec4(col,1)*al*e.w;
}`;

// ---- emission nebula: ray-marched gas at reduced resolution
// The place: a bank of dark cloud below, eroded into pillars by the young cluster that hangs above it at CL. Rays from the cluster
// reach the ground at g; what stands in one ray's way shelters everything behind it, so the pillars all point at their stars.
const FLD = /*glsl*/`
const vec3 SC=vec3(1,.84,.92)*350.,CL=vec3(-.05,.10,.02);
float bank(vec3 q,vec3 w){vec3 v=q-CL;vec2 g=v.xz/(max(-v.y,0.)*.75+.34);vec4 P=tn(vec3(g*.55+w.xz*.12,.37),.55);
  float k=smoothstep(.53,.66,P.r+(P.b-.5)*.3);return -.68+(P.b-.5)*.45+k*(.30+.45*k)+dot(q.xz,q.xz)*.14;}
`;
export const F_NEB = RAY + TN + FLD + /*glsl*/`
// x = gas, y = dust, z = squared distance from the young cluster, w = depth into the dark cloud (below 0: open space)
vec4 fld(vec3 q){
  float r=length(q);
  vec4 a=tn(q*.31+.13,.31);vec3 w=a.rbr-.5;
  // the cloud thins out towards its edge instead of ending there
  float s=1.10-r+w.x*1.1;if(s<=.02)return vec4(0,0,9,0);s=min(s,1.);
  vec4 c=tn(q*1.7+w*.7,1.7),e=tn(q*4.7+c.brg*.16+w,4.7);
  vec3 cc=q-CL;float rc=dot(cc,cc);
  // glowing sheets seen edge-on read as filaments, from broad to thread-thin
  float f2=1.-abs(c.r*2.-1.),f3=1.-abs(e.b*2.-1.);f2*=f2*f2;f2*=f2;f3*=f3*f3;
  float n=bank(q,w)-q.y+(c.b-.5)*.42+(e.b-.5)*.24+(e.r-.5)*.12,fr=n+.02;
  // the skin of the dark cloud, where starlight strikes it, shines brightest
  fr=1./(1.+fr*fr*420.);
  // the bubble: a ragged shell swept up by the stars' wind
  float sh=(sqrt(rc)-.70+(a.b-.5)*1.1+(c.b-.5)*.35);sh=1./(1.+sh*sh*38.);
  float gas=s*(.02+.40*fr*(.4+c.r)+sh*sh*(.12+1.1*c.r*c.r+1.5*f2*e.r)+.35*f2*(.12+.7*sh)+.35*max(e.r-.45,0.)*(.3+c.r));
  // thin cold lanes drift through the shell
  float n2=(a.b-.5)*2.2+(c.b-.5)*1.2+(e.b-.5)*.6-.33;
  float du=max(smoothstep(.0,.13,n),smoothstep(.0,.10,n2)*.85)*smoothstep(.05,.45,s);
  return vec4(gas,du,rc,n);
}
void main(){
  vec3 rd=ray(),ro=(eyeP()-NB)/SC,d=rd/SC;float dl=length(d);d/=dl;
  float b=dot(ro,d),c=dot(ro,ro)-1.25*1.25,h=b*b-c;if(h<=0.)discard;h=sqrt(h);
  float t0=max(-b-h,0.),t1=-b+h;if(t1<=0.)discard;
  const int NS=26;float dt=(t1-t0)/float(NS);
  // never sample detail finer than the ray step can resolve
  lb=max(log2(2.*uP.w*uF.w*max(t0,.2)*64.)-.5,log2(dt*64.)-3.1);
  ivec2 g=ivec2(gl_FragCoord.xy)&1;int by=((g.x^g.y)&1)*2+(g.y&1);
  float t=t0+dt*(float(by)+.5)*.25;
  vec3 S=vec3(0),T=vec3(1);
  for(int i=0;i<NS;i++,t+=dt){
    vec4 f=fld(ro+d*t);
    if(f.x+f.y<.004)continue;
    float il=1./(f.z*5.+.10),rim=f.y*(1.-f.y)*4.;
    // oxygen glows nearest the stars, hydrogen in the shell, sulphur in the outskirts; dust edges light up gold where starlight hits
    float o3=smoothstep(.05,-.25,f.w)*exp(-f.z*f.z*5.5),ou=smoothstep(.10,.6,f.z);
    vec3 em=vec3(.03,.42,.54)*o3*(il*.2+1.25)+mix(vec3(1.,.40,.20),vec3(.85,.075,.11),ou)*(1.-.85*o3)*(il*.25+.26);
    vec3 e=em*f.x*(.25+f.x*1.6)*(1.-f.y)*2.6+vec3(1.,.52,.20)*rim*rim*il*(.10+il*.30);
    vec3 A=exp(-(vec3(.85,1.15,1.5)*f.y*20.+vec3(.25)*f.x)*dt*.5);
    T*=A;S+=T*e*dt;T*=A;
    if(T.r<.02)break;
  }
  o=vec4(S,1.-dot(T,vec3(.4,.35,.25)));
}`;
export const F_NEBC = RAY + TN + /*glsl*/`uniform sampler2D tV;uniform vec4 Z;
// Z: eye index, eye width, height of the gas image (texels), softness. The 2x2 average cancels the 2x2 step dither.
void main(){
  vec2 ts=vec2(textureSize(tV,0)),lo=vec2(Z.x*Z.y+1.,1.),hi=vec2((Z.x+1.)*Z.y-1.,Z.z-1.),c=vec2(Z.x*Z.y,0)+(n*.5+.5)*Z.yz;
  // wisps finer than the gas image holds, laid through the middle of the cloud
  vec3 rd=ray(),k=NB-eyeP();float kd=dot(k,rd);vec3 p=(rd*kd-k)/350.;lb=log2(kd*uP.w*uF.w/350.*64.);vec4 wp=tn(p*2.3+.2,2.3);vec3 wv=(wp.r-.5)*vec3(1,.7,-1);
  vec4 wq=tn(p*5.6+wv*.4,5.6);float wi=kd>0.?exp((wp.b*.7+wq.b*.7-.7)*1.8):1.;
  // thin dust in front, sharper than the gas image can be: dark, and redder than what it covers
  float ds=max((wp.b-.5)*1.0+(wp.g-.42)*.5+(wq.g-.42)*.9+(wp.a-.5)*.5-.03,0.);
  // exact two-texel box: weights (1-f),1,f on each axis, fetched as two bilinear taps
  vec2 u=c-1.,i=floor(u),f=u-i,w0=1.5-f,w1=.5+f,p0=i+.5+.5/w0,p1=i+1.5+f/w1;
  #define T(x,y) texture(tV,clamp(vec2(x,y),lo,hi)/ts)
  o=((T(p0.x,p0.y)*w0.x+T(p1.x,p0.y)*w1.x)*w0.y+(T(p0.x,p1.y)*w0.x+T(p1.x,p1.y)*w1.x)*w1.y)*.25;float lu=dot(o.rgb,vec3(.3,.45,.25));o.rgb=max(mix(vec3(lu),o.rgb,1.4),0.)*mix(vec3(1),wi*exp(-ds*vec3(1.4,1.7,2.05)),smoothstep(.02,.25,o.a+lu));
}`;
const POINT_OUT = /*glsl*/`
flat out vec4 c;out float pr;
void put(vec3 v,float rp,vec4 k){c=k;pr=rp;gl_PointSize=rp*2.;gl_Position=vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,0,v.z);if(v.z<=0.||rp<=0.)gl_Position=vec4(2,2,0,1);}
`;
// young stars inside the gas
export const V_NSTAR = COMMON + QUAD + PCG + POINT_OUT + TN + FLD + /*glsl*/`
void main(){
  lb=0.;  sd=uint(gl_VertexID)*7919u+91u;
  float z=rf(),k=rf();vec3 q=ball()*(k<.35?.02+.16*z*z:.08+.95*pow(z,.7));if(k<.35)q+=CL;
  vec3 pw=NB+q*SC;
  float m=pow(rf()+.0012,-.85)*(k<.35?.9:.35),t=rf();
  vec3 cl=mix(mix(vec3(1.,.72,.45),vec3(1.,.95,.9),smoothstep(0.,.5,t)),vec3(.6,.74,1.),smoothstep(k<.35?.0:.45,k<.35?.4:.95,t));
  vec3 v=toView(pw-uC.xyz)-vec3(uR.w,0,0);
  float sc=760./max(v.z,1.),fl=min(m*.12*sc*sc*(k<.35?.8:.45),k<.35?20.:11.);
  // reddened by dust in front of it
  vec3 dv=normalize(uC.xyz-pw)/SC;dv=normalize(dv)*.11;float ds=0.;
  for(int i=1;i<6;i++){vec3 p=q+dv*float(i);vec3 w=tn(p*.31+.13,.31).rbr-.5;ds+=smoothstep(-.02,.14,bank(p,w)-p.y)*smoothstep(1.05,.6,length(p));}
  cl*=exp(-vec3(.8,1.15,1.6)*ds*1.4);
  float rp=1.25+.55*log2(1.+fl);
  put(v,rp*step(.02,fl),vec4(cl*min(fl*1.6/(rp*rp)*1.6,9.)*smoothstep(.2,.45,v.z/uP.y),1));
}`;
// a star as a good telescope shows it: a tight core burnt to white, its colour in a halo that falls off softly
const STAR = /*glsl*/`vec3 star(vec3 c,float d,float r){
  float x=d*r*r,f=1.-d,e=exp(-x*2.1)*(.75+.45*r),g=step(1.7,r)*f*f*(.05+.17/(1.+x*1.6));
  return mix(c,vec3(max(c.r,max(c.g,c.b))),.55*exp(-x*1.5)*sat(r-1.2))*e*smoothstep(1.,.7,d)+c*g;}
`;
export const F_PT = COMMON + STAR + /*glsl*/`flat in vec4 c;in float pr;out vec4 o;
void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;o=vec4(star(c.rgb,d,pr),0);}`;

// ---- spiral galaxy: a thick luminous disc split by its dust plane, plus individual stars
export const F_GAL = RAY + /*glsl*/`uniform sampler2D tX;
void main(){
  vec3 rd=ray(),e=eyeP()-GX;vec3 ro=vec3(dot(e,XB),dot(e,XA),dot(e,XC))/520.,d=vec3(dot(rd,XB),dot(rd,XA),dot(rd,XC));
  float mu=max(abs(d.y),.05),t0=-ro.y/d.y;if(t0<0.)t0=1e3;
  vec3 col=vec3(0);float tr=1.;float s=ro.y>0.?1.:-1.;
  // bulge: a bright nucleus in a wide warm glow, split analytically at the dust plane
  float b=dot(ro,d);vec3 qb=ro-b*d;qb.y*=1.3;float d2=dot(qb,qb);
  float bl=.0125/(d2+.0042)*exp(-d2*15.)+2.6*exp(-d2*1500.);
  float fr=sat(.5+(t0+b)*4.5);
  float br=0.;vec3 dc=vec3(0);float du=0.;
  // three layers through the disc give it real thickness in stereo
  for(int i=0;i<3;i++){
    float y=(1.-float(i))*.011*s,t=(y-ro.y)/d.y;if(t<0.)continue;
    vec2 p=(ro+d*t).xz;float r=length(p);if(r>1.1)continue;
    float a=uC.w*.0026;float ca=cos(a),sa=sin(a);p=vec2(p.x*ca+p.y*sa,p.y*ca-p.x*sa);
    vec4 g=texture(tX,p/2.24+.5);g.rga*=g.rga;
    vec3 em=mix(vec3(1.,.62,.32),vec3(.86,.82,.84),smoothstep(.08,.5,r))*g.r*1.05+vec3(.30,.54,1.)*g.g*(.50+.95*g.g)+vec3(1.,.17,.30)*g.a*1.25;
    if(i==1)du=g.b*(1.1+g.b*2.9);
    dc+=em*(i==0?1.:i==1?exp(-du*.5):exp(-du))*.42;
  }
  vec3 ex=exp(-vec3(.62,.95,1.35)*du/pow(mu,.35));
  col=dc*min(.62/mu,1.6)*mix(ex,vec3(1),.06)+mix(vec3(1.,.66,.34),vec3(1.,.86,.66),sat(bl*.5))*bl*(fr+(1.-fr)*ex.x)*.7;
  o=vec4(col,sat((1.-ex.y)*.7));
}`;
export const V_GSTAR = COMMON + QUAD + PCG + POINT_OUT + /*glsl*/`uniform sampler2D tX;
void main(){
  sd=uint(gl_VertexID)*7919u+7u;float r=.05+pow(rf(),.62),a=rf()*6.2832,y=(rf()+rf()-1.)*.03;
  float a0=a;vec2 p=vec2(cos(a),sin(a))*r;
  vec4 g=textureLod(tX,p/2.24+.5,0.);
  // keep stars mostly where the disc is bright
  float w=g.g*g.g*1.6+g.a*.5+g.r*.10+.012,k=rf();
  a+=uC.w*.0026;p=vec2(cos(a),sin(a))*r;
  vec3 pw=GX+(XB*p.x+XC*p.y+XA*y)*520.;
  float t=rf(),h=rf();
  vec3 cl=mix(vec3(.58,.74,1.),vec3(1.,.80,.58),smoothstep(.55,.85,t));float m=.0135*pow(rf()+.0008,-.80);
  if(h<g.a*.35){cl=vec3(1.,.2,.42);m*=2.4;}
  vec3 v=toView(pw-uC.xyz)-vec3(uR.w,0,0);
  float sc=1050./max(v.z,1.);m*=sc*sc*exp(-g.b*1.3*step(y*dot(uC.xyz-GX,XA),0.));
  float rp=1.05+.5*log2(1.+m);
  put(v,k<w&&r<1.05&&m>.007?rp:0.,vec4(cl*m*1.25/(rp*rp),1));
}`;

// ---- stars at infinity
export const V_STAR = COMMON + QUAD + PCG + POINT_OUT + /*glsl*/`
void main(){
  sd=uint(gl_VertexID)*7919u+13u;vec3 d=ball();
  vec3 gp=vec3(-.5199888,.8319821,-.1934358);
  if(rf()<.55)d=normalize(d-gp*dot(d,gp)*(.55+.4*rf()));
  float fl=min(.0060/pow(rf()+.0003,1.06),6.),t=rf();
  // colours of glowing bodies between 3400 and 20000 degrees; faint stars look nearly white
  vec3 k=mix(mix(vec3(1.,.66,.40),vec3(1.,.93,.84),smoothstep(0.,.27,t)),vec3(.70,.82,1.),smoothstep(.34,.85,t));k=mix(k,vec3(1.),.55*smoothstep(.20,.02,fl));
  fl*=mix(1.,.45,smoothstep(1500.,3500.,length(uC.xyz)));
  // under the real sky these anonymous stars step back so the catalogue leads
  fl=mix(fl,min(fl,.05)*.5,uQ.x);
  float rp=1.12+.62*log2(1.+fl*2.2)+1.6*smoothstep(1.2,6.,fl);
  put(toView(d),rp,vec4(k*min(fl*3.9/min(rp*rp,9.),14.),1));
}`;
// catalogue stars and deep-sky objects: a = direction + flux, b = colour + angular radius (0 = star)
export const V_CAT = COMMON + QUAD + /*glsl*/`in vec4 a;in vec4 b;out vec2 q;flat out vec4 c;
void main(){
  q=cor();vec3 v=toView(a.xyz);
  float rp=1.25+.72*log2(1.+a.w*1.1);vec3 k=b.rgb;k=mix(vec3(dot(k,vec3(.33))),k,1.35);k=max(k,0.)*min(a.w*2.4/(rp*rp)*1.7,16.);float soft=-rp;
  if(b.w>0.){rp=max(b.w/(uF.w*uP.w),2.5);k=b.rgb*a.w;soft=1.;}
  c=vec4(k,soft);
  gl_Position=vec4(v.x/uU.w+v.z*(uP.x+q.x*rp*uP.z),v.y/uF.w+v.z*q.y*rp*uP.w,0,v.z);
  if(v.z<=0.)gl_Position=vec4(2,2,0,1);
}`;
export const F_CAT = COMMON + STAR + /*glsl*/`in vec2 q;flat in vec4 c;out vec4 o;
void main(){float d=dot(q,q),k=1.-min(d,1.);o=vec4(c.a>0.?c.rgb*k*k:star(c.rgb,min(d,1.),-c.a),0);}`;
// constellation lines as thin antialiased quads that stop short of their stars
export const V_LINE = COMMON + QUAD + /*glsl*/`in vec3 a;in vec3 b;out vec2 q;flat out float len;
vec4 cl(vec3 d){vec3 v=toView(d);return vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,0,v.z);}
void main(){
  vec2 k=cor();vec4 A=cl(a),B=cl(b);const float W=.02;
  if(A.w<W&&B.w<W){gl_Position=vec4(2,2,0,1);return;}
  if(A.w<W)A=mix(A,B,(W-A.w)/(B.w-A.w));if(B.w<W)B=mix(B,A,(W-B.w)/(A.w-B.w));
  vec2 pa=A.xy/A.w/uP.zw,pb=B.xy/B.w/uP.zw,d=pb-pa;len=length(d);d/=max(len,1e-3);
  vec2 p=(k.x<0.?pa:pb)+vec2(-d.y,d.x)*k.y*2.;
  q=vec2((k.x*.5+.5)*len,k.y*2.);gl_Position=vec4(p*uP.zw,0,1);
}`;
export const F_LINE = COMMON + /*glsl*/`in vec2 q;flat in float len;out vec4 o;
void main(){float g=.022/(uF.w*uP.w),e=min(q.x,len-q.x);o=vec4(vec3(.15,.29,.62)*uQ.x*sat(1.25-abs(q.y))*smoothstep(g*.35,g,e)*.34,0);}`;
// survey photo on the sky: a = centre + tan(half size), b = east + layer, c = north
export const V_PHOTO = COMMON + QUAD + /*glsl*/`in vec4 a;in vec4 b;in vec4 c;out vec2 q;flat out float ly;
void main(){
  q=cor();vec3 v=toView(a.xyz+a.w*(c.xyz*q.y-b.xyz*q.x));ly=b.w;
  gl_Position=vec4(v.x/uU.w+v.z*uP.x,v.y/uF.w,0,v.z);
}`;
export const F_PHOTO = COMMON + /*glsl*/`in vec2 q;flat in float ly;uniform sampler2DArray tP;out vec4 o;
void main(){
  vec2 uv=vec2(.5+q.x*.5,.5-q.y*.5);
  // brightness doubles as depth: brighter detail floats nearer to the viewer
  float l=dot(textureLod(tP,vec3(uv,ly),0.).rgb,vec3(.33));
  vec3 c=max(textureLod(tP,vec3(uv+vec2(uR.w/uP.y*.3*l,0),ly),0.).rgb-.08,0.);
  c*=c;o=vec4(c*(1.1-.55*max(max(c.r,c.g),c.b))*smoothstep(1.,.6,length(q)),0);
}`;

// ---- post: every pass treats the two eyes as separate images, so nothing blurs across the centre line
const EYES = /*glsl*/`precision highp float;out vec4 o;uniform vec4 A,B; // A = source eye size, target eye size; B.xy = second-eye flag, spare
uniform sampler2D t;vec2 L,lo,hi,ts,c;float e;
void eyes(){ts=1./vec2(textureSize(t,0));e=step(A.z,gl_FragCoord.x)*B.x;L=(gl_FragCoord.xy-vec2(e*A.z,0))/A.zw;c=vec2(e*A.x,0)+L*A.xy;lo=vec2(e*A.x+.5,.5);hi=vec2((e+1.)*A.x-.5,A.y-.5);}
vec3 S(float x,float y){return texture(t,clamp(c+vec2(x,y),lo,hi)*ts).rgb;}
`;
export const V_POST = /*glsl*/`precision highp float;void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
// first step: 4x4 box, keeping only light that is brighter than its surroundings should be
export const F_BRIGHT = EYES + /*glsl*/`
vec3 k(vec3 c){c=clamp(c,0.,6e4);float l=max(max(c.r,c.g),c.b);return c*(smoothstep(.35,1.8,l)*.92+.05)/(1.+l*.10);}
void main(){eyes();o=vec4((k(S(-1.,-1.))+k(S(1.,-1.))+k(S(-1.,1.))+k(S(1.,1.)))*.25,1);}`;
export const F_DOWN = EYES + /*glsl*/`void main(){eyes();o=vec4(S(0.,0.)*.5+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125,1);}`;
export const F_UP = EYES + /*glsl*/`uniform float w;void main(){eyes();o=vec4((S(0.,0.)*4.+(S(-1.,0.)+S(1.,0.)+S(0.,-1.)+S(0.,1.))*2.+S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*(.0625*w),1);}`;
export const F_FINAL = EYES + /*glsl*/`uniform sampler2D tB;uniform vec4 C,D,G,K,J; // C = exposure, fade, lens shift, bloom; D = bloom eye size
// headset lenses: G = rendered half width and height (tangents), rendered lens centre, screen lens centre; K = screen half size (tangents), lens strength, edge of view (0 = off); J = colour spread of the lens for red and blue, sharpening
// filmic curve applied half per channel, half to the brightest channel only, so highlights bleach but hues hold
// white is reached only at 29 times the exposure (it was 7), so snow, cloud tops and suns keep their modelling
vec3 cv(vec3 c){return c*(2.51*c+.03)/(c*(2.49*c+.60)+.14);}
vec3 film(vec3 c){
  float m=max(max(c.r,c.g),max(c.b,1e-5));vec3 a=cv(c),b=c/m*cv(vec3(m)).x;
  c=mix(b,a,.45+.4*smoothstep(1.,6.,m));
  float l=dot(c,vec3(.2126,.7152,.0722));return max(mix(vec3(l),c,1.06),0.);
}
float lu(vec3 c){float l=dot(c,vec3(.25,.65,.1));return l/(1.+l);}
vec2 at(vec2 q){float s=1.-2.*e;return vec2(e*A.x,0)+clamp(vec2(q.x/G.x+s*G.z,q.y/G.y)*.5+.5,0.,1.)*A.xy;}
void main(){
  eyes();
  float mk=1.;vec2 q=vec2(0);
  if(K.w>0.){
    // the lens stretches the picture outwards, so squeeze it by the same amount first and straight lines look straight
    vec2 n=L*2.-1.;float s=1.-2.*e;
    q=vec2((n.x-s*G.w)*K.x,n.y*K.y);float r2=dot(q,q);
    q*=1.+K.z*r2*(1.+.35*r2);
    mk=1.-smoothstep(K.w-.1,K.w,length(q));
    n=vec2(q.x/G.x+s*G.z,q.y/G.y);
    L=clamp(n*.5+.5,0.,1.);c=vec2(e*A.x,0)+L*A.xy;
  }
  vec3 h=S(0.,0.);
  if(K.w>0.){
    // brightness of the pixel and its four neighbours, squeezed into 0..1 so stars and suns do not dominate
    float l=lu(h),a=lu(S(-1.,0.)),b=lu(S(1.,0.)),d=lu(S(0.,-1.)),f=lu(S(0.,1.)),l0=l;
    float mn=min(l,min(min(a,b),min(d,f))),mx=max(l,max(max(a,b),max(d,f)));
    // on a clear edge average along it: stair-steps melt, the edge itself stays sharp
    vec2 g=vec2(b-a,f-d);float gl=length(g),k=smoothstep(.05,.22,gl);
    if(k>0.){vec2 v=vec2(-g.y,g.x)/gl;l=mix(l,(lu(S(v.x,v.y))+lu(S(-v.x,-v.y))+l)*.3333,k*.85);}
    // sharpen, but never beyond what the neighbours already show: no bright or dark rims
    float w=-J.z*.2*sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.));
    l=clamp((l+w*(a+b+d+f))/(1.+4.*w),mn,mx);
    // the lens bends blue more than red: show each colour where it will line up again behind the lens
    h.r=texture(t,clamp(at(q*(1.-J.x)),lo,hi)*ts).r;h.b=texture(t,clamp(at(q*(1.+J.y)),lo,hi)*ts).b;
    h*=clamp(l*(1.-l0)/max(l0*(1.-l),1e-5),.4,2.5);
  }
  vec2 bs=1./vec2(textureSize(tB,0));
  vec3 b=texture(tB,clamp(vec2(e*D.x,0)+L*D.xy,vec2(e*D.x+.5,.5),vec2((e+1.)*D.x-.5,D.y-.5))*bs).rgb;
  float z=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),y=fract(52.9829189*fract(dot(gl_FragCoord.yx+17.,vec2(.06711056,.00583715))));
  // the packed picture holds six bits of red and green and five of blue in each doubling: a still grain one step deep hides the steps in soft skies
  h=(h*(1.+(z-.5)*vec3(.0156,.0156,.0312))+b*C.w)*C.x;
  h=film(h);
  h=mix(h*12.92,1.055*pow(max(h,1e-5),vec3(1./2.4))-.055,step(.0031308,h))*C.y;
  o=vec4((h+(z+y-1.)/255.)*mk,1);
}`;
