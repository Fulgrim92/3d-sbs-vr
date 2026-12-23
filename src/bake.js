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
  float w1=fb(d*2.1+3.,4),w2=fb(d*5.+w1*1.4,5);
  vec3 q=d+vec3(w1,w2,-w1)*.075;
  float b=lb+.03*w1+.012*w2,ab=abs(b),ctr=smoothstep(-.25,1.,l);
  // light: a smooth thin disc, brighter and thicker towards the core, piled up into star clouds
  float wd=.045+.055*ctr,thin=exp(-pow(ab/wd,1.2)),wide=exp(-ab/(wd*2.6));
  float cl=sat(.5+1.35*fb(q*4.3+20.,5));cl*=cl*1.15;
  float core=exp(-((1.-l)*9.+lb*lb*42.));
  float side=(.34+1.05*ctr*ctr)*(.35+1.3*sat(.5+1.3*fb(d*2.7+33.,3)));
  // dust: optical depth spreads over a wide range, so lanes are inky with thin smoky edges, and threads peel off the plane
  float n=fb(q*6.5+7.,7),f1=rg(q*4.6+9.,7),f2=rg(q*15.+w2+31.,5);
  float env=exp(-pow(abs(b+.010+.050*w2+.03*w1)/(.013+.027*ctr),1.7))*smoothstep(-.42,.18,w1+.45*ctr),out2=exp(-ab/.085)*smoothstep(-1.9,.6,l);
  float tau=env*exp2(4.6*n+1.9)+out2*(exp2(9.*(f1-.62)+3.2*n)*1.25+exp2(11.*(f2-.66))*.45);
  tau=min(tau,7.);
  vec3 ext=exp(-tau*vec3(.70,.96,1.30));
  vec3 warm=vec3(1,.77,.50),cool=vec3(.56,.74,1.12),k=mix(cool,warm,sat(ctr*1.05*(.25+.55*thin+.55*cl)+w1*.35));
  // a little light stands in front of the dust
  vec3 c=k*((thin*(.16+1.25*cl)*.235+wide*.021)*side)*(ext*.95+.05*vec3(1.,.8,.7));
  c+=vec3(1,.80,.54)*core*(.35+.9*cl)*.36*ext;
  // unresolved suns: fine grain that only shows inside the band
  float g0=sat(.5+.9*gn(d*330.)),g1=sat(.5+.9*gn(d*190.+7.));g0*=g0*g0;g1*=g1*g1;
  c+=mix(cool,warm,.5+.6*gn(d*60.))*(g0*g0+.8*g1*g1)*(thin*side+core*.7)*ext.g*(.05+.20*cl);
  // glowing hydrogen: small ragged knots strung along the plane, a few of them bright
  float h1=pow(sat(.36+.82*gn(q*17.+5.)),7.)*smoothstep(.0,.5,w1+.32),h2=.35+exp2(5.*(f1-.62));
  c+=vec3(1,.25,.34)*h1*thin*thin*h2*1.05*(.15+ext.g)*(.75+side);
  c+=vec3(.5,.08,.13)*smoothstep(.1,.55,fb(d*2.3+4.,5))*.007+vec3(.06,.12,.30)*smoothstep(.05,.55,fb(d*1.9+11.,5))*.010;
  c=max(mix(vec3(dot(c,vec3(.33))),c,1.16),0.);
  o=vec4(c+vec3(.0009,.0012,.0021),1);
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
  float n1=fb(m*4.+wp*2.,5),n2=fb(m*19.,5),n3=fb(m*2.2+60.,4),rv=rg(m*11.+wp*1.5,6);
  float temp=1.04-1.25*pow(lat,1.9)-max(h-.3,0.)*.9+n1*.2;
  float wet=.72+.34*cos(lat*7.4)+n3*.85-max(h,0.)*.25;
  vec3 forest=mix(vec3(.013,.036,.012),vec3(.030,.064,.018),sat(.5+n2)),grass=vec3(.066,.088,.030),savanna=vec3(.160,.128,.062),desert=mix(vec3(.43,.30,.16),vec3(.44,.24,.12),sat(.5+n1*1.5)),tundra=vec3(.13,.12,.085),rock=vec3(.17,.145,.12);
  vec3 c=mix(desert,savanna,smoothstep(.12,.34,wet+n2*.2));
  c=mix(c,grass,smoothstep(.3,.5,wet+n2*.15));c=mix(c,forest,smoothstep(.46,.68,wet+n2*.25));
  // valleys: green threads through dry land, darker and wetter through the woods, with pale ridges between
  c=mix(c,forest*1.25,smoothstep(.62,.86,rv)*.75);c*=1.18-.42*smoothstep(.25,.75,rv);
  c=mix(tundra,c,smoothstep(.16,.36,temp));
  c=mix(c,rock,smoothstep(.34,.6,h+n2*.12));
  c*=.9+.6*n2;
  float ice=smoothstep(.13,.05,temp+n2*.06);c=mix(c,vec3(.82,.86,.92),ice);
  float sea=smoothstep(.006,-.006,h);
  float shelf=exp(min(h,0.)*34.)*sat(.55+1.3*n1+.5*n2);
  vec3 w=mix(vec3(.0016,.0075,.029),vec3(.0035,.020,.056),exp(min(h,0.)*5.)*(.8+.6*n3));
  w=mix(w,vec3(.022,.17,.18)*(.9+.4*n1),shelf*.8*smoothstep(.35,.7,temp));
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
  float sp=pow(sat(.5+1.1*gn(m*240.)),5.),dots=smoothstep(.42,.75,gn(m*130.+3.)),web=pow(1.-abs(gn(m*23.+gn(m*60.)*.3)),22.);
  float metro=pow(sat(.46+.85*gn(m*17.+40.)),7.)*2.6;
  float city=sat(hab*(.25+.75*reg)*(metro*(.30+sp*3.2)+web*(.16+sp*2.2)+dots*.6*sat(.35+metro))*1.35);
  o=vec4((nn-m)*1.4+.5,city);
}`;
// weather: r = height of the cloud tops (0 = clear), g = thin high ice cloud
export const CLOUD = HEAD + /*glsl*/`
// distance to the nearest of scattered points, 0 at their hearts
float ce(vec3 p){vec3 i=floor(p),f=p-i;float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),q=g+h33(i+g+70.)-f;d=min(d,dot(q,q));}return sqrt(d);}
void main(){
  vec3 m=dirOf(),q=m;
  // a handful of cyclones wind the weather up
  const vec4 S[8]=vec4[8](vec4(.55,.52,.66,.23),vec4(-.7,.5,.5,.2),vec4(.2,-.58,.79,.24),vec4(-.35,-.62,-.7,.22),vec4(.86,-.42,-.3,.17),vec4(-.15,.66,-.73,.25),vec4(-.92,-.3,.25,.13),vec4(.72,.27,-.64,.12));
  float eye=1.,cy=0.;
  for(int i=0;i<8;i++){vec3 c=normalize(S[i].xyz);q=twist(q,c,S[i].w,sign(c.y)*3.4);float d=dot(m-c,m-c)/(S[i].w*S[i].w);eye*=1.-.9*exp(-d*260.);cy+=exp(-d*2.2);}
  vec3 w=vec3(fb(q*2.+9.,4),fb(q*2.+29.,4),fb(q*2.+49.,4)),v=normalize(mix(m,q,.6));
  float lat=abs(m.y);
  float cov=.15*exp(-pow((m.y-.06)/.1,2.))+.15*exp(-pow((lat-.72)/.2,2.))-.09*exp(-pow((lat-.36)/.13,2.))-.055+.18*cy;
  // long fronts: thin folds of the flow drawn out into arcs, with a sharp leading edge and a ragged tail
  float big=fb(q*vec3(2.3,3.6,2.3)+w*1.2,5),fr=1.-abs(gn(q*vec3(1.9,3.4,1.9)+w*1.5+5.));fr=smoothstep(.72,1.,fr);
  float mid=fb(v*vec3(8,12,8)+w*2.6,5),fine=fb(v*37.+w*4.+mid,4);
  float d=big*1.15+cov+fr*.34*sat(.6+big*2.+cov*2.)+mid*.55;
  float c=smoothstep(.03,.50,d+fine*.30);c*=.42+.58*smoothstep(-.05,1.05,d*.9+mid*.8+fine*.75);
  // over the quiet seas thin sheets split into cells, elsewhere fair-weather heaps stand in rows along the wind
  float f=fb(m*3.1+w*.9+90.,4)+cov*.3,k=ce(m*78.+w*8.+fine*1.3);
  float sheet=smoothstep(.12,.40,f)*smoothstep(.85,.15,k+fine*.8)*.42;
  float st=.5+.5*sin(dot(v,normalize(vec3(.4,.9,.2)))*150.+w.x*30.),heap=smoothstep(.26,1.05,fine*1.5+mid*.6+st*.24+smoothstep(-.02,-.3,f)*.25+.04)*.85;
  c=max(c,max(sheet,heap));
  // ice cloud is combed out by the high winds
  float ci=smoothstep(.02,.55,fb(q*vec3(3,7,3)+w*2.+70.,3)+big*.5+fr*.25)*(.45+.55*sat(.5+1.4*fb(q*vec3(9,46,9)+w*vec3(6,20,6),4)))*.8;
  o=vec4(c*eye,ci,0,1);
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
  vec4 h1=cr(m,2.3,.42),h2=cr(m,5.,.6),h3=cr(m,11.,.62),h4=cr(m,24.,.66),h5=cr(m,52.,.66),h6=cr(m,105.,.6);
  vec4 h=h1*(1.-.8*ma)+h2*(1.-.65*ma)+h3*(1.-.5*ma)+h4*(1.-.35*ma)+h5+h6;
  // fresh rims are bright and old floors dull, so the ground keeps its texture even under a high sun
  float rl=h1.x*1.6+h2.x*3.2+h3.x*6.5*(1.-.4*ma)+h4.x*14.+h5.x*28.+h6.x*46.;
  float f0=fb(m*7.+3.,8);
  vec3 g=h.yzw+(t*(fb(normalize(m+t*e)*7.+3.,8)-f0)+b*(fb(normalize(m+b*e)*7.+3.,8)-f0))/e*.02*(1.-.7*ma);
  g-=m*dot(m,g);
  vec3 nn=normalize(m-g*.95);
  float al=mix(.60,.25,ma)*(1.+.34*fb(m*6.,6)+.30*fb(m*60.,4))*(1.+clamp(rl*.62,-.32,.62));
  // rayed young craters
  const vec3 Y[4]=vec3[4](vec3(.35,-.75,.55),vec3(-.6,.2,.75),vec3(.1,.5,-.85),vec3(-.8,-.45,-.4));
  float rw=fb(m*9.+5.,4),rp=sat(.35+1.6*fb(m*21.,4));
  for(int i=0;i<4;i++){vec3 c=normalize(Y[i]),u=normalize(cross(c,vec3(.3,1,.1))),v=cross(c,u),q=m-c;
    float d=length(q),a=atan(dot(q,v),dot(q,u))+rw*.22*smoothstep(.0,.5,d),f=float(i);
    float s=pow(sat(.42+.75*gn(vec3(cos(a),sin(a),f)*6.)),4.)*1.3+.8*pow(sat(.46+.75*gn(vec3(cos(a),sin(a),2.+f)*17.)),5.);
    al+=s*(.25+rp)*exp(-d*3.4)*smoothstep(.02,.07,d)*.34+.20*exp(-d*d*900.);}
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
  for(int i=0;i<4;i++){float f=5.*exp2(float(i));q+=curl(q*vec3(f*.5,f*1.5,f*.5))*vec3(1,.42,1)*(.13/f)*(.5+jet);}
  float y=q.y+.012*fb(q*vec3(3,8,3),4);
  float b1=gn(vec3(1.3,y*5.2,4.)),b2=gn(vec3(7.7,y*13.,2.)),b3=gn(vec3(3.1,y*33.,8.)),b4=gn(vec3(9.1,y*90.,5.));
  float t=.46+.40*sin(y*17.+b1*2.6)+b2*.46+b3*.34+b4*.10;
  vec3 cream=vec3(.82,.70,.52),ochre=vec3(.60,.39,.22),rust=vec3(.35,.155,.080),pale=vec3(.90,.86,.78);
  vec3 c=mix(rust,ochre,smoothstep(.05,.42,t));c=mix(c,cream,smoothstep(.32,.68,t));c=mix(c,pale,smoothstep(.72,1.05,t+b4*.12));
  float st=fb(q*vec3(6,62,6)+3.,5),fi=fb(q*vec3(22,70,22)+30.,5);
  c*=1.+st*.6+fi*.36;
  c=mix(c,c*vec3(.66,.84,1.12),smoothstep(.05,.45,b2-b1*.4)*.5);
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
  d*=1.+.55*gn(vec3(x*60.,2.,9.))+.42*gn(vec3(x*170.,5.,3.))+.30*gn(vec3(x*420.,1.,7.));d+=.10*smoothstep(.61,.63,x)*smoothstep(.65,.63,x)*step(.0,s);
  d*=1.-.93*exp(-pow((x-.885)/.0045,2.));d*=1.-.6*exp(-pow((x-.335)/.003,2.))-.6*exp(-pow((x-.47)/.004,2.));
  vec3 c=mix(vec3(.47,.39,.32),vec3(.90,.80,.65),sat(d*1.05+gn(vec3(x*14.,8,1))*.4));
  c=mix(c,vec3(.74,.71,.67)*(1.+.25*s),outer*.6+inner*.45);
  o=vec4(c,sat(d));
}`;
// spiral galaxy seen from above: old stars, young stars, dust, glowing hydrogen
export const GALAXY = HEAD + /*glsl*/`
vec2 tw(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,p.y*c-p.x*s);}
void main(){
  vec2 p=n*1.12;float r=length(p),th=atan(p.y,p.x),lr=log(r+.04);
  // the same place in a disc with its winding partly undone: noise laid out there comes back sheared, as spurs that leave the arms at an angle
  vec2 u=tw(p,lr*1.9),u2=tw(p,lr*.75);
  float w=fb(vec3(p*2.2,1.),5),w2=fb(vec3(u*6.5,4.)+w*.5,6),w3=fb(vec3(u2*19.,7.)+w2*.8,6);
  float ph=2.*(th-lr*3.4+w*.5),k=ph+w2*.7;
  float arm=.5+.5*cos(ph),ar=pow(arm,2.2),rid=pow(.5+.5*cos(k-.25),5.),ar2=pow(.5+.5*cos(ph+2.5+w*2.),6.)*smoothstep(.28,.5,r);
  float ed=smoothstep(1.1,.62,r),disc=exp(-r*3.5)*ed;
  float old=disc*(.42+.75*ar)*(1.+.3*w2);
  float cl=sat(.40+.95*w2+1.35*w3);
  float yng=(rid*1.35+ar*.35+ar2*.55)*exp(-r*1.35)*smoothstep(.09,.27,r)*ed*(.10+cl*cl*2.5);
  // young clusters: tight blue-white knots on the crest of the arm
  float kn=pow(sat(.5+.85*gn(vec3(p*70.,9.))),10.);yng+=kn*sat(rid+ar2*.6)*smoothstep(.12,.25,r)*ed*1.6*sat(.6+w2*2.);
  // dust: a crisp lane on the inner edge of each arm that feathers into spurs, and thin threads between the arms
  float ln=.5+.5*cos(k+1.15+w3*1.1+w2*.5),lane=pow(ln,20.)*.95+.62*pow(ln,4.)*sat(.18+2.*w2+2.4*w3);
  float f1=rg(vec3(u*5.5+w*.6,2.),7),f2=rg(vec3(u2*9.+w2*.9,5.),7);
  float dust=(lane*1.05+exp2(9.*(f1-.80))*(.25+.75*ar)+exp2(10.*(f2-.80))*.60*(.25+ar))*smoothstep(.035,.12,r)*smoothstep(1.02,.45,r);
  float h2=pow(sat(.5+.85*gn(vec3(p*60.+w3*.5,3.))),7.)*pow(.5+.5*cos(k+.5),4.)*smoothstep(.13,.27,r)*smoothstep(1.,.7,r)*sat(.5+w2*2.)*3.2;
  o=vec4(sqrt(sat(old)),sqrt(sat(yng)),sat(dust*.62),sqrt(sat(h2)));
}`;
// sunlight left after crossing the air: x = sun height, y = altitude
export const AIR = HEAD + /*glsl*/`
void main(){
  float mu=mix(-.36,1.,n.x*.5+.5);float h=(n.y*.5+.5)*.13;
  float r=6.+h,b=r*mu,L=-b+sqrt(max(b*b-r*r+6.13*6.13,0.)),dt=L/40.;vec3 od=vec3(0);
  for(int i=0;i<40;i++){float t=(float(i)+.5)*dt,q=max(sqrt(r*r+t*t+2.*t*r*mu)-6.,-.02);
    od+=vec3(exp(-q/.018),exp(-q/.008),exp(-pow((q-.045)/.018,2.)))*dt;}
  float mh=-sqrt(max(1.-36./(r*r),0.));
  vec3 T=exp(-(vec3(2.25,7.2,16.)*od.x+vec3(3.6)*od.y+vec3(1.,2.25,.08)*od.z))*smoothstep(-.035,.012,mu-mh);
  o=vec4(T,1);
}`;
