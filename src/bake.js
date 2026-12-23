// Procedural textures, rendered once on the GPU at start-up: no image files are shipped.
const HEAD = /*glsl*/`precision highp float;precision highp int;
in vec2 n;out vec4 o;uniform float face;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h33(vec3 i){return vec3(pcg(uvec3(ivec3(i)+20000)))*(1./4294967296.);}
// gradient noise, about -1..1
float gg(vec3 i,vec3 f){return dot(h33(i)*2.-1.,f);}
float gn(vec3 p){
  vec3 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.);
  vec2 e=vec2(0,1);
  return 1.25*mix(mix(mix(gg(i,f),gg(i+e.yxx,f-e.yxx),w.x),mix(gg(i+e.xyx,f-e.xyx),gg(i+e.yyx,f-e.yyx),w.x),w.y),
    mix(mix(gg(i+e.xxy,f-e.xxy),gg(i+e.yxy,f-e.yxy),w.x),mix(gg(i+e.xyy,f-e.xyy),gg(i+1.,f-1.),w.x),w.y),w.z);
}
float fb(vec3 p,int c){float a=.5,s=0.;for(int i=0;i<c;i++){s+=a*gn(p);p=p.yzx*2.03+vec3(17.1,3.7,9.2);a*=.52;}return s;}
float rg(vec3 p,int c){float a=.5,s=0.,w=1.;for(int i=0;i<c;i++){float r=1.-abs(gn(p));r*=r;s+=a*r*w;w=clamp(r*1.5,0.,1.);p=p.yzx*2.07+vec3(5.1,13.7,1.2);a*=.5;}return s;}
vec3 dirOf(){
  float a=n.x,b=n.y;int f=int(face+.5);
  return normalize(f==0?vec3(1,-b,-a):f==1?vec3(-1,-b,a):f==2?vec3(a,1,b):f==3?vec3(a,-1,-b):f==4?vec3(a,-b,1):vec3(-a,-b,-1));
}
float sat(float x){return clamp(x,0.,1.);}
vec3 twist(vec3 p,vec3 c,float r,float a){ // swirl the neighbourhood of c
  float d=length(p-c)/r;if(d>3.)return p;
  float t=a*exp(-d*d);float k=cos(t),s=sin(t);
  return p*k+cross(c,p)*s+c*dot(c,p)*(1.-k);
}
`;

// periodic 3D noise: r = soft fbm, g = billowy cells, b = finer fbm, a = fine cells
export const NOISE = HEAD + /*glsl*/`
float gp(vec3 p,float m){
  vec3 i=floor(p),f=p-i,w=f*f*f*(f*(f*6.-15.)+10.);vec2 e=vec2(0,1);
  #define G(k) gg(mod(i+k,m)+m*7.,f-k)
  return 1.25*mix(mix(mix(G(e.xxx),G(e.yxx),w.x),mix(G(e.xyx),G(e.yyx),w.x),w.y),mix(mix(G(e.xxy),G(e.yxy),w.x),mix(G(e.xyy),G(e.yyy),w.x),w.y),w.z);
}
float fp(vec3 p,float m){return gp(p*m,m)*.55+gp(p*m*2.+.5,m*2.)*.28+gp(p*m*4.,m*4.)*.14;}
float wo(vec3 p,float m){
  p*=m;vec3 i=floor(p),f=p-i;float d=9.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 q=g+h33(mod(i+g,m)+m*3.)-f;d=min(d,dot(q,q));}
  return sqrt(d);
}
void main(){
  vec3 p=vec3(n*.5+.5,face/64.);
  o=vec4(.5+.85*fp(p,4.),1.-(wo(p,4.)*.65+wo(p,8.)*.3),.5+.85*fp(p+.37,8.),wo(p,8.));
}`;

export const SKY = HEAD + /*glsl*/`
void main(){
  vec3 d=dirOf();
  vec3 gp=normalize(vec3(-.5,.8,-.186)),co=normalize(vec3(-.2,.1,.97));
  float lb=dot(d,gp),l=dot(d,co);
  float w1=fb(d*2.3+3.,5),w2=fb(d*6.+w1*1.6,6),w3=fb(d*17.+w2*2.,6);
  float b=lb+.035*w1,ab=abs(b);
  float wd=.075+.085*smoothstep(-.3,1.,l);
  float band=exp(-pow(ab/wd,1.25)),wide=exp(-ab/(wd*2.6));
  float core=exp(-((1.-l)*7.+lb*lb*30.));
  float cloud=sat(.55+1.1*w2+.6*w3);
  // dust: a central rift that forks, plus ragged filaments peeling off it
  vec3 q=d*3.6+vec3(w1,w2,-w1)*.55;
  float f1=rg(q+9.,6),f2=rg(d*9.+w2*1.4+31.,5);
  float rift=exp(-pow(abs(b+.018+.03*w2)/(.022+.03*smoothstep(-.2,1.,l)),2.));
  float dust=smoothstep(.45,.98,f1*(.42+.6*band)+rift*.55*(.75+w2))*smoothstep(.05,.5,wide)+smoothstep(.55,.9,f2)*band*.5;
  float tr=exp(-3.3*dust);
  vec3 ext=pow(vec3(tr),vec3(.80,1.,1.25));
  vec3 warm=vec3(1,.74,.50),cool=vec3(.50,.70,1.10);
  float side=.3+.85*smoothstep(-.9,1.,l);
  vec3 c=mix(cool,warm,smoothstep(-.1,.85,l+w1*.3)*(.35+.65*band))*(band*(.34+cloud*cloud)*.145+wide*.017)*side*ext;
  c+=vec3(1,.74,.46)*core*(.4+.6*cloud)*.26*ext;
  // unresolved star clouds: fine grain that only shows inside the band
  float gr=pow(sat(.5+.9*gn(d*330.)),6.)+.7*pow(sat(.5+.9*gn(d*190.+7.)),7.);
  c+=mix(cool,warm,.5+.5*gn(d*60.))*gr*band*side*tr*(.04+.14*cloud);
  // glowing hydrogen along the plane
  float h2=pow(sat(.5+.75*gn(d*9.+5.)),5.)*pow(sat(.62+w3),2.);
  c+=vec3(1,.15,.28)*h2*band*.62*sat(tr*1.5);
  c+=vec3(.5,.09,.16)*smoothstep(.1,.55,fb(d*2.3+4.,6))*.010+vec3(.05,.11,.32)*smoothstep(.05,.55,fb(d*1.9+11.,6))*.014;
  o=vec4(c+vec3(.0011,.0014,.0024),1);
}`;

const TERRAIN = /*glsl*/`
vec3 wp;
float hgt(vec3 m){
  wp=vec3(fb(m*1.5+1.,4),fb(m*1.5+21.,4),fb(m*1.5+41.,4));
  float c=fb(m*1.12+wp*.75+7.3,9)*1.5+.035;
  float r=rg(m*3.1+wp*.9+2.,7);
  return c+smoothstep(.02,.3,c)*(r-.25)*.62;
}
`;
// surface colour (square-root encoded), water in alpha
export const TERRA_A = HEAD + TERRAIN + /*glsl*/`
void main(){
  vec3 m=dirOf();float h=hgt(m),lat=abs(m.y);
  float n1=fb(m*4.+wp*2.,6),n2=fb(m*19.,5),n3=fb(m*2.2+60.,5);
  float temp=1.04-1.25*pow(lat,1.9)-max(h-.3,0.)*.9+n1*.2;
  float wet=.72+.34*cos(lat*7.4)+n3*.85-max(h,0.)*.25;
  vec3 forest=mix(vec3(.016,.052,.012),vec3(.036,.088,.018),sat(.5+n2)),grass=vec3(.070,.120,.026),savanna=vec3(.17,.155,.055),desert=mix(vec3(.42,.29,.13),vec3(.47,.27,.12),sat(.5+n1*1.5)),tundra=vec3(.13,.12,.085),rock=vec3(.17,.145,.12);
  vec3 c=mix(desert,savanna,smoothstep(.12,.34,wet+n2*.2));
  c=mix(c,grass,smoothstep(.3,.5,wet+n2*.15));c=mix(c,forest,smoothstep(.46,.68,wet+n2*.25));
  c=mix(tundra,c,smoothstep(.16,.36,temp));
  c=mix(c,rock,smoothstep(.34,.6,h+n2*.12));
  c*=.82+.5*n2;
  float ice=smoothstep(.13,.05,temp+n2*.06);c=mix(c,vec3(.82,.86,.92),ice);
  float sea=smoothstep(.006,-.006,h);
  float shelf=exp(min(h,0.)*17.);
  vec3 w=mix(vec3(.0015,.009,.040),vec3(.005,.034,.085),exp(min(h,0.)*4.));
  w=mix(w,vec3(.018,.15,.17)*(.9+.4*n1),shelf*.75*smoothstep(.35,.7,temp));
  float pack=smoothstep(.02,-.05,temp-.05+n1*.14+n2*.09);w=mix(w,vec3(.72,.8,.86),pack);
  c=mix(c,w,sea);
  o=vec4(sqrt(clamp(c,0.,1.)),sea*(1.-pack));
}`;
// relief as an offset from the sphere normal, city lights in alpha
export const TERRA_B = HEAD + TERRAIN + /*glsl*/`
void main(){
  vec3 m=dirOf(),t=normalize(cross(m,abs(m.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(m,t);
  const float e=.0016;
  float h=hgt(m),hx=hgt(normalize(m+t*e)),hy=hgt(normalize(m+b*e));
  vec3 g=(t*(max(hx,0.)-max(h,0.))+b*(max(hy,0.)-max(h,0.)))/e;
  vec3 nn=normalize(m-g*.085);
  float temp=1.02-1.25*pow(abs(m.y),1.7)-max(h-.12,0.)*1.1;
  float hab=smoothstep(.0,.012,h)*smoothstep(.5,.2,h)*smoothstep(.2,.45,temp)*(.35+.65*exp(-max(h,0.)*16.));
  float reg=smoothstep(-.05,.4,fb(m*3.3+80.,4)+.1);
  float sp=pow(sat(.5+gn(m*150.)),4.),dots=smoothstep(.45,.8,gn(m*95.+3.)),web=pow(1.-abs(gn(m*21.+gn(m*60.)*.25)),14.);
  float metro=pow(sat(.5+.8*gn(m*13.+40.)),6.)*2.4;
  float city=sat(hab*(.25+.75*reg)*(metro*(.5+sp*2.4)+web*(.2+sp*1.5)+dots*.75*sat(.45+metro))*1.35);
  o=vec4((nn-m)*1.4+.5,city);
}`;
export const CLOUD = HEAD + /*glsl*/`
void main(){
  vec3 m=dirOf(),q=m;
  // a handful of cyclones wind the weather up
  const vec4 S[8]=vec4[8](vec4(.55,.52,.66,.23),vec4(-.7,.5,.5,.2),vec4(.2,-.58,.79,.24),vec4(-.35,-.62,-.7,.22),vec4(.86,-.42,-.3,.17),vec4(-.15,.66,-.73,.25),vec4(-.92,-.3,.25,.13),vec4(.72,.27,-.64,.12));
  float eye=1.;
  for(int i=0;i<8;i++){vec3 c=normalize(S[i].xyz);q=twist(q,c,S[i].w,sign(c.y)*4.2);eye*=1.-.8*exp(-dot(m-c,m-c)/(S[i].w*S[i].w*.006));}
  vec3 w=vec3(fb(q*2.+9.,4),fb(q*2.+29.,4),fb(q*2.+49.,4));
  float lat=abs(m.y);
  float cov=.16*exp(-pow((m.y-.06)/.1,2.))+.12*exp(-pow((lat-.74)/.2,2.))-.16*exp(-pow((lat-.36)/.15,2.))-.115;
  float big=fb(q*vec3(2.3,3.4,2.3)+w*1.1,5),mid=fb(q*vec3(8,11,8)+w*3.,7),fine=fb(q*46.+w*5.,5);
  float d=big*1.15+cov+mid*.62;
  float c=smoothstep(.03,.46,d+fine*.3);
  // broken cumulus fields fill the gaps
  c=max(c,smoothstep(.14,.44,fine+mid*.7+big*.45+cov*.6-.03)*.7);
  float ci=smoothstep(.0,.5,rg(q*vec3(3,7,3)+w*2.4+70.,6)-.62+big*.7)*.7;
  o=vec4(c*mix(.75,1.,sat(.5+fine*1.5))*eye,ci,0,1);
}`;
export const MOON = HEAD + /*glsl*/`
// crater field: returns relief and its gradient in one go
vec4 cr(vec3 m,float f,float lim){
  vec3 p=m*f,i0=floor(p);vec4 h=vec4(0);
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 i=i0+vec3(x,y,z);uvec3 u=pcg(uvec3(ivec3(i+f*31.)+20000));vec3 r=vec3(u&0xffffu)/65536.;
    if(r.x>lim)continue;
    vec3 c=i+.5+(vec3(u>>16u)/65536.-.5)*.8;
    float L=length(c);if(abs(L-f)>.6)continue;
    float R=mix(.12,.44,r.y*r.y);
    vec3 dl=p-c*(f/L);float dd=length(dl)+1e-5,d=dd/R;if(d>2.)continue;
    float q=sat((d-.3)/.7),w=d<1.?.13:.33,e=(d-1.)/w,rim=exp(-e*e)*.3,pk=R>.3?exp(-d*d*90.)*.3:0.,A=R*mix(.35,1.,r.z)/f;
    h+=vec4(A*(.5*(q*q*(3.-2.*q)-1.)+rim+pk),A*f/R*(6.*q*(1.-q)/1.4-2.*e/w*rim-180.*d*pk)*dl/dd);
  }
  return h;
}
float mare(vec3 m){return smoothstep(-.02,.17,fb(m*1.25+vec3(4.2,1,0),5));}
void main(){
  vec3 m=dirOf(),t=normalize(cross(m,abs(m.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(m,t);
  const float e=.0014;float ma=mare(m);
  vec4 h=cr(m,2.3,.35)*(1.-.8*ma)+cr(m,5.,.5)*(1.-.6*ma)+cr(m,11.,.5)*(1.-.4*ma)+cr(m,24.,.5)+cr(m,52.,.5)+cr(m,105.,.45);
  float f0=fb(m*7.+3.,8);
  vec3 g=h.yzw+(t*(fb(normalize(m+t*e)*7.+3.,8)-f0)+b*(fb(normalize(m+b*e)*7.+3.,8)-f0))/e*.02*(1.-.7*ma);
  g-=m*dot(m,g);
  vec3 nn=normalize(m-g*.95);
  float al=mix(.62,.27,mare(m))*(1.+.4*fb(m*6.,6)+.18*fb(m*60.,4));
  // rayed young craters
  const vec3 Y[4]=vec3[4](vec3(.35,-.75,.55),vec3(-.6,.2,.75),vec3(.1,.5,-.85),vec3(-.8,-.45,-.4));
  for(int i=0;i<4;i++){vec3 c=normalize(Y[i]),u=normalize(cross(c,vec3(.3,1,.1))),v=cross(c,u),q=m-c;
    float d=length(q),a=atan(dot(q,v),dot(q,u));
    float s=pow(sat(.5+.75*gn(vec3(cos(a),sin(a),float(i))*7.)),3.)+.6*pow(sat(.5+.7*gn(vec3(cos(a),sin(a),2.+float(i))*19.)),4.);
    al+=s*exp(-d*3.2)*smoothstep(.02,.07,d)*.42*sat(.75+fb(m*30.,3))+.25*exp(-d*d*700.);}
  o=vec4((nn-m)*.8+.5,sat(al*.9));
}`;
export const GIANT = HEAD + /*glsl*/`
vec3 curl(vec3 p){const float e=.05;vec2 k=vec2(e,0);
  float a1=gn(p+k.yxy+7.)-gn(p-k.yxy+7.),a2=gn(p+k.yyx+3.)-gn(p-k.yyx+3.),b1=gn(p+k.yyx+11.)-gn(p-k.yyx+11.),b2=gn(p+k.xyy+7.)-gn(p-k.xyy+7.),c1=gn(p+k.xyy+3.)-gn(p-k.xyy+3.),c2=gn(p+k.yxy+11.)-gn(p-k.yxy+11.);
  return vec3(a1-a2,b1-b2,c1-c2)/(2.*e);}
void main(){
  vec3 m=dirOf(),q=m;
  vec3 gs=normalize(vec3(.75,-.36,.5));
  // squash latitude round the great storm so the swirl is oval, then wind it up
  vec3 dg=m-gs;float sd=length(vec3(dg.x,dg.y*2.1,dg.z))/.27;
  q=mix(q,twist(q,gs,.2,5.5),smoothstep(1.4,.5,sd));
  for(int i=0;i<7;i++){float f=float(i);vec3 r=h33(vec3(f,3,9));float a=r.x*6.2832,la=r.y>.5?-.55-.12*r.z:.42+.2*r.z;vec3 c=vec3(sqrt(1.-la*la)*vec2(cos(a),sin(a)),la).xzy;q=twist(q,c,.045+.05*r.z,3.5);}
  float jet=.5+.5*sin(m.y*24.);
  for(int i=0;i<4;i++){float f=5.*exp2(float(i));q+=curl(q*vec3(f*.5,f*1.5,f*.5))*vec3(1,.42,1)*(.1/f)*(.45+jet);}
  float y=q.y+.012*fb(q*vec3(3,8,3),4);
  float b1=gn(vec3(1.3,y*5.2,4.)),b2=gn(vec3(7.7,y*13.,2.)),b3=gn(vec3(3.1,y*33.,8.)),b4=gn(vec3(9.1,y*90.,5.));
  float t=.46+.40*sin(y*17.+b1*2.6)+b2*.42+b3*.26;
  vec3 cream=vec3(.80,.66,.45),ochre=vec3(.60,.35,.16),rust=vec3(.32,.125,.055),pale=vec3(.90,.84,.72);
  vec3 c=mix(rust,ochre,smoothstep(.05,.42,t));c=mix(c,cream,smoothstep(.32,.68,t));c=mix(c,pale,smoothstep(.72,1.05,t+b4*.12));
  float st=fb(q*vec3(6,62,6)+3.,5),fi=fb(q*vec3(22,70,22)+30.,5);
  c*=1.+st*.6+fi*.36;
  c=mix(c,c*vec3(.72,.86,1.1),smoothstep(.1,.5,b2-b1*.4)*.4);
  // polar haze
  float pl=smoothstep(.62,.95,abs(y));c=mix(c,vec3(.27,.36,.44)*(1.+st*.35+.25*sin(y*70.)),pl*.85);
  // the storm: brick core, pale collar
  float ring=smoothstep(1.25,1.,sd)*smoothstep(.62,.86,sd);
  c=mix(c,vec3(.72,.25,.11)*(1.+st*.5+fi*.5),smoothstep(.92,.55,sd)*.88);
  c=mix(c,pale,ring*.65);
  o=vec4(sqrt(clamp(c,0.,1.)),sat(.5+st*.5+fi*.4));
}`;
// ring profile: colour + optical depth along the radius
export const RING = HEAD + /*glsl*/`
void main(){
  float x=n.x*.5+.5;vec3 p=vec3(0,.5,.5);
  float a=0.,s=0.,q=.5,f=9.;
  for(int i=0;i<7;i++){s+=q*gn(vec3(x*f,f,2.));f*=2.15;q*=.66;}
  float r=1.-abs(gn(vec3(x*36.,3.,1.)));
  float inner=smoothstep(.0,.05,x)*smoothstep(.27,.2,x),mid=smoothstep(.2,.28,x)*smoothstep(.615,.6,x),outer=smoothstep(.645,.66,x)*smoothstep(1.,.975,x);
  float d=inner*(.17+.22*s+.16*r*r)+mid*(.78+.55*s)+outer*(.56+.38*s);
  d+=.10*smoothstep(.61,.63,x)*smoothstep(.65,.63,x)*step(.0,s);
  d*=1.-.93*exp(-pow((x-.885)/.0045,2.));d*=1.-.6*exp(-pow((x-.335)/.003,2.))-.6*exp(-pow((x-.47)/.004,2.));
  vec3 c=mix(vec3(.5,.4,.31),vec3(.88,.77,.61),sat(d*1.05+gn(vec3(x*14.,8,1))*.35));
  c=mix(c,vec3(.7,.7,.72),outer*.5+inner*.35);
  o=vec4(c,sat(d));
}`;
// spiral galaxy seen from above: old stars, young stars, dust, glowing hydrogen
export const GALAXY = HEAD + /*glsl*/`
void main(){
  vec2 p=n*1.12;float r=length(p),th=atan(p.y,p.x);
  float w=fb(vec3(p*2.4,1.),6),w2=fb(vec3(p*7.,4.),6),w3=fb(vec3(p*21.,7.),6);
  float ph=th-log(r+.04)*3.4+w*.55;
  float arm=pow(.5+.5*cos(ph*2.),2.4),arm2=pow(.5+.5*cos(ph*2.+1.9+w),5.)*.45*smoothstep(.3,.6,r);
  float disc=exp(-r*3.1)*smoothstep(1.1,.72,r);
  float old=disc*(.34+.6*arm)*(1.+.35*w2);
  float yng=(arm*1.25+arm2)*exp(-r*1.5)*smoothstep(.07,.26,r)*smoothstep(1.08,.65,r)*sat(.5+1.2*w2+.9*w3);
  // dust runs along the inner edge of each arm and feathers outwards
  float lane=pow(.5+.5*cos(ph*2.+.95+w2*.9+w3*.35),9.),fil=rg(vec3(p*6.+w*1.4,2.),7);
  float dust=(lane*.95+smoothstep(.42,.8,fil)*.6*(arm+.35))*smoothstep(.05,.15,r)*smoothstep(1.,.5,r)*(.65+.8*w2+.5*w3);
  float h2=pow(sat(.5+.85*gn(vec3(p*46.,3.))),9.)*sat(.6+w2*1.5)*arm*smoothstep(.15,.3,r)*smoothstep(1.,.7,r)*2.6;
  o=vec4(sqrt(sat(old)),sqrt(sat(yng)),sat(dust),sqrt(sat(h2)));
}`;
// sunlight left after crossing the air: x = sun height, y = altitude
export const AIR = HEAD + /*glsl*/`
void main(){
  float mu=mix(-.36,1.,n.x*.5+.5);float h=(n.y*.5+.5)*.2;
  float r=6.+h,b=r*mu,L=-b+sqrt(max(b*b-r*r+6.2*6.2,0.)),dt=L/40.;vec3 od=vec3(0);
  for(int i=0;i<40;i++){float t=(float(i)+.5)*dt,q=max(sqrt(r*r+t*t+2.*t*r*mu)-6.,-.02);
    od+=vec3(exp(-q/.03),exp(-q/.012),exp(-pow((q-.075)/.03,2.)))*dt;}
  float mh=-sqrt(max(1.-36./(r*r),0.));
  vec3 T=exp(-(vec3(1.35,4.3,9.6)*od.x+vec3(2.4)*od.y+vec3(.6,1.35,.05)*od.z))*smoothstep(-.035,.012,mu-mh);
  o=vec4(T,1);
}`;
