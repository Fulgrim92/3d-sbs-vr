package dev.skywalk.three;

/** The one small program that the graphics chip runs, and the shape of the lenses. */
class Glass {
    static final float LONG = .82f, TALL = .29f, MIDST = -.73f; // the menu: half its width and height as slopes from its middle, which hangs this far down (radians) before it is moved to where he looks
    static final float CW = .74f, CT = -.08f, CB = -.58f; // the caption: half width, top and bottom, as slopes from the middle of the view
    static final int SIZE = 1024, CAP = 346, MENU = 362; // the picture that holds both: the caption's height and, below it, the menu's

    static final String VERT = "attribute vec2 a;varying vec2 n;void main(){n=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
    /** head = first line; the film comes either from the video chip or, in tests, from an ordinary picture */
    static String frag(boolean chip) { return frag(chip, false); }
    /** hall = no film, but the evening sky with the round wall of all scenes: Q = the wall's half width (angle), top and bottom (slopes), how visible; K = the scene he looks at: angle, slope, how far it has come forward; P = its two pictures, the fading between them, how long the newer one has been there (0 .. 1) */
    static String frag(boolean chip, boolean hall) {
        return (chip && !hall ? "#extension GL_OES_EGL_image_external:require\n" : "") + "precision highp float;varying vec2 n;" + (hall ? "uniform sampler2D wa,li;uniform vec4 Q,K,P;" : "uniform " + (chip ? "samplerExternalOES" : "sampler2D") + " v;") + "uniform sampler2D p;uniform mat3 H;uniform mat4 M;"
            + "uniform vec4 L,F,T,G;uniform vec2 B;uniform float A,W;" // W = the evening sky that is shown while the first film is being loaded // A = 1: the film shows the whole sphere (film/FORMAT.md), 0: the front half; B = the little bar: how full, how visible; // L = eye spacing, half screen (slopes), lens strength; F = brightness of film, menu, caption, share of the waiting time; T = menu's direction, eyes swapped, height of its middle (radians), dot shown; G = middle of the picture, height between the eyes, size, step of the fitting
            + "vec2 atlas(vec3 d){vec3 a=abs(d);vec2 p;if(a.y>=max(a.x,a.z)){p=d.xz/a.y;p*=(4.-abs(p))/3.;float w=.125*(1.-p.y*p.y)-p.y+1.;p=vec2(1504.+412.*p.x,d.y>0.?540.-268.*w:548.+268.*w);}else if(d.z>=a.x){p=d.xy/d.z;p*=(4.-abs(p))/3.;p=544.+vec2(540.,-540.)*p;}else if(a.z>=a.x){p=vec2(-d.x,d.y)/a.z;p*=(4.-abs(p))/3.;p=vec2(960.+256.*p.x,1624.-532.*p.y);}else{p=vec2(-d.z,d.y)/a.x;p*=(4.-abs(p))/3.;float x=354.+350.*(p.x+.134*(1.-p.x*p.x));p=vec2(d.x>0.?x:1920.-x,1624.-532.*p.y);}return p/vec2(1920.,2160.);}" // the same as film/atlas.glsl
            + "float ln(float a){return smoothstep(.0065,.0035,abs(a));}float in2(float a,float b,float c){return step(b,a)*step(a,c);}"
            + "vec4 lay(vec2 t,float a){vec4 c=texture2D(p,t);return c*a;}"
            + "vec3 dots(vec3 d,float n,float m,float z){vec3 g=d*n,i=floor(g);vec3 h=fract(sin(vec3(dot(i,vec3(127.1,311.7,74.7)),dot(i,vec3(269.5,183.3,246.1)),dot(i,vec3(113.5,271.9,124.6))))*4375.85);float a=smoothstep(z,0.,length(fract(g)-.5-(h-.5)*.6))*step(m,fract(h.x*7.+h.y));return mix(vec3(1.,.82,.6),vec3(.7,.84,1.),h.z)*a*a*(.35+.65*h.y);}"
            + "float ridge(float a,float k){return .5+.26*sin(a*3.+k)+.16*sin(a*7.+k*3.)+.14*abs(sin(a*8.5+k))+.07*abs(sin(a*19.+k*2.))+.035*abs(sin(a*41.));}"
            + (hall ? "vec3 tile(vec2 e,float i,float z){e=clamp(e/z,-.495,.495);return texture2D(li,vec2(e.x+.5,(i+.5-e.y)*.25)).rgb;}" : "")
            + "void main(){"
            + "float e=step(.5,n.x),s=1.-2.*e;vec2 k=vec2((n.x*2.-e)*2.-1.,n.y*2.-1.);"
            // the lens stretches the picture outwards, so it is squeezed by the same amount first
            + "vec2 q=vec2((k.x-s*L.x)*L.y,(k.y-G.x-s*G.y)*L.z);float r=dot(q,q);q*=1.+L.w*r*(1.+.35*r);float R=length(q);q/=G.z;"
            + "if(R>1.25){gl_FragColor=vec4(0.,0.,0.,1.);return;}"
            + "vec3 d=H*normalize(vec3(q,1.));float x=atan(d.x,d.z),y=asin(clamp(d.y,-1.,1.));"
            + (hall ? "vec3 c=vec3(0.);" : "float o=abs(e-T.y);vec2 u=A>.5?atlas(d):vec2(0.);if(A>.5)u=vec2((clamp(u.x,.0006,.9994)+o)*.5,1.-u.y);else u=vec2((clamp(x/3.14159265+.5,.0006,.9994)+o)*.5,clamp(y/3.14159265+.5,.0006,.9994));"
            + "vec3 c=texture2D(v,(M*vec4(u,0.,1.)).xy).rgb*(A>.5?1.:smoothstep(1.565,1.46,abs(x)))*F.x;")
            + "if(W>0.){vec3 b=H*normalize(vec3(q.x-s*.016,q.y,1.)),m=H*normalize(vec3(q.x-s*.006,q.y,1.));vec3 v0=d;float l=smoothstep(-.105,-.109,d.y);if(d.y<-.107){v0.y=-.214-d.y;b.y=-.214-b.y;m.y=-.214-m.y;}float g=exp(-max(v0.y+.03,0.)*4.5),z=atan(d.x,d.z);vec3 w=mix(vec3(.018,.035,.11),vec3(.62,.25,.15),g*g*(.55+.45*d.z))+vec3(.10,.05,.13)*g+dots(v0,34.,.74,.17)*(1.-g*.8)+.5*dots(v0,71.,.80,.24)*(1.-g);"
            + "w=mix(vec3(.13,.085,.14)*(.6+.4*d.z)+.03,w,smoothstep(0.,.006,v0.y-ridge(z,0.)*.13-.015));w=mix(vec3(.02,.022,.045),w,smoothstep(0.,.006,m.y-ridge(atan(m.x,m.z),2.)*.12+.075));c+=W*(w*(1.-.45*l)+1.3*dots(b,6.,.42,.075)*vec3(1.,.75,.5));}" // an evening: far stars, two rows of mountains, and lights that hang nearer
            + (hall ? "if(Q.w>0.){vec3 h=H*normalize(vec3(q.x-s*.012,q.y,1.));float a=atan(h.x,h.z),t=h.y/max(length(h.xz),.05);"
            + "if(abs(a)<Q.x&&t<Q.y&&t>Q.z){vec4 b=texture2D(wa,vec2(a/(2.*Q.x)+.5,(Q.y-t)/(Q.y-Q.z)))*Q.w;c=c*(1.-b.a)+b.rgb*(1.-.45*K.z);}"
            // the one he looks at comes forward and comes to life
            + "if(K.z>0.){h=H*normalize(vec3(q.x-s*(.012+.009*K.z),q.y,1.));vec2 m=(vec2(atan(h.x,h.z),h.y/max(length(h.xz),.05))-K.xy)/(1.+.14*K.z),z=abs(m)-vec2(" + (Hall.W / 2 - .02f) + "," + (Hall.H / 2 - .02f) + ");float g=length(max(z,0.))+min(max(z.x,z.y),0.)-.02;"
            + "c*=1.-.65*K.z*Q.w*smoothstep(.06,0.,g);if(g<.012){vec2 e=m/vec2(" + Hall.W + "," + Hall.H + ");vec3 b=mix(tile(e,P.x,1.11+.06*P.w),tile(e,P.y,1.05+.06*P.w),P.z);vec4 o=texture2D(li,vec2(clamp(e.x,-.495,.495)+.5,(3.5-clamp(e.y,-.495,.495))*.25));b=b*(1.-o.a)+o.rgb;"
            + "b=mix(b,vec3(.9,.95,1.),smoothstep(.0035,.0015,abs(g-.0005))*K.z);c=mix(c,b,smoothstep(.0035,.001,g-.001)*Q.w*min(1.,K.z*2.5));}}}" : "")
            // the patterns of the fitting; in the first two each eye sees its own half
            + "float f=G.w,one=f>.5&&f<2.5?1.-e:1.,up=f>.5?.66:0.;vec3 tint=e<.5?vec3(1.,.85,.25):vec3(.35,.75,1.);"
            + "if(f>.5&&f<4.5){c=vec3(0.);vec2 j=abs(q);"
            + "if(f<1.5)c=vec3(.4)*ln(q.y)*in2(j.x,.14,.5)+tint*ln(q.x)*in2(q.y*s,.05,.2);"
            + "else if(f<2.5)c=vec3(.4)*ln(q.x)*in2(-q.y,.08,.5)+tint*ln(q.y)*in2(-q.x*s,.05,.3);"
            + "else if(f<3.5){float z=length(q);c=vec3(.6)*(ln(abs(fract(z/.2+.5)-.5)*.2)*step(.1,z)*(z<.3?1.:.6)+(ln(q.x)+ln(q.y))*step(z,.1));}"
            + "else{vec2 z=abs(fract(q/.2+.5)-.5)*.2;c=vec3(.35,.45,.6)*max(ln(z.x),ln(z.y))*(max(j.x,j.y)>.3?1.:.4);}}"
            + "if(F.y>0.){float i=d.x*sin(T.x)+d.z*cos(T.x),z=d.y*sin(T.z)+i*cos(T.z);vec2 m=vec2(d.x*cos(T.x)-d.z*sin(T.x),d.y*cos(T.z)-i*sin(T.z))/max(z,.01);m.x-=s*.012;"
            + "if(z>.1&&abs(m.x)<" + LONG + "&&abs(m.y)<" + TALL + "){vec4 a=lay(vec2(m.x/" + LONG * 2 + "+.5,(" + CAP + ".+(.5-m.y/" + TALL * 2 + ")*" + MENU + ".)/" + SIZE + ".),F.y);c=c*(1.-a.a)+a.rgb;}}"
            + "float w=q.x-(f>.5?0.:s*.012);if(F.z*one>0.&&abs(w)<" + CW + "&&q.y-up<" + CT + "&&q.y-up>" + CB + "){vec4 a=lay(vec2(w/" + CW * 2 + "+.5,(" + CT + "-q.y+up)/" + (CT - CB) + "*" + CAP + "./" + SIZE + ".),F.z);c=c*(1.-a.a)+a.rgb;}"
            // the dot that shows where he looks, with a ring that fills while he waits
            + "if(T.w>0.){float z=length(vec2(w,q.y)),g=atan(w,q.y)/6.2831853;g=g<0.?g+1.:g;float a=smoothstep(.009,.006,z)+smoothstep(.006,.003,abs(z-.038))*(g<F.w?1.:.28);c=mix(c,vec3(.85,.92,1.),min(a,1.)*T.w*one);}"
            // the bar that fills before the menu opens: thin, just under the middle of the view
            + "if(B.y>0.){vec2 z=vec2(q.x-s*.012,q.y+.13);float l=length(vec2(max(abs(z.x)-.085,0.),z.y)),a=smoothstep(.0045,.0025,l);c*=1.-.6*B.y*smoothstep(.02,.003,l);c=mix(c,vec3(.92,.96,1.),a*B.y*(z.x<-.0885+.177*B.x?.95:.28));}"
            + "gl_FragColor=vec4(c*smoothstep(1.25,1.15,R),1.);}";
    }

    float spacing, bend = .35f, wide, high, tilt, middle, zoom = 1; // tilt = how much higher the left eye's picture sits, because phones lie crooked in their holders
    private final float mm;
    Glass(float mm) { this.mm = mm; spacing = Math.max(0, Math.min(.4f, 1 - 61.5f / (mm / 2))); }
    /** screen in pixels: slopes from the middle of one eye's half to its edges, for a lens of 43 mm */
    void screen(int w, int h) { high = Math.max(.6f, Math.min(1, mm * h / w / 2 / 43)); wide = high * (w / 2f) / h; }
}
