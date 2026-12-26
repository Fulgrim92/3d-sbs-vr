"""alb05.rgb, kind05.u8, paint.npy: the photo without its sunlight, shadows and trees.   usage: land_7albedo.py [x z half NAME] = test crop"""
from land_lib import *
from scipy import ndimage as nd
import concurrent.futures as cf, sys
M=240; LUM=np.array([.25,.65,.1],'f4'); DEF=np.array([2.85,3.1,2.1],'f4'); SKY=.2; SINE=.8
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1).astype('f4'))
def pp(v,w):
    """push-pull: v (h,w,c) where w=1, smooth continuation elsewhere"""
    h,q=w.shape
    if min(h,q)<=3: s=max(float(w.sum()),1e-6); return np.broadcast_to((v*w[...,None]).sum((0,1))/s,v.shape).astype('f4')
    H2,Q2=(h+1)//2,(q+1)//2; pv=np.zeros((H2*2,Q2*2,v.shape[2]),'f4'); pw=np.zeros((H2*2,Q2*2),'f4'); pv[:h,:q]=v*w[...,None]; pw[:h,:q]=w
    s=pw.reshape(H2,2,Q2,2).sum((1,3)); vv=pv.reshape(H2,2,Q2,2,-1).sum((1,3))/np.maximum(s,1e-6)[...,None]; lo=pp(vv,np.minimum(s,1)); lo=np.stack([nd.gaussian_filter(lo[...,k],.7) for k in range(lo.shape[2])],-1)
    up=np.stack([nd.zoom(lo[...,k],2,order=1,grid_mode=True,mode='nearest') for k in range(lo.shape[2])],-1)[:h,:q]; return v*w[...,None]+up*(1-w[...,None])
def nc(v,w,s): g=nd.gaussian_filter(w,s); return np.stack([nd.gaussian_filter(v[...,k]*w,s) for k in range(v.shape[2])],-1)/np.maximum(g,1e-5)[...,None],g
up2=lambda a,k,sh: np.stack([nd.zoom(a[...,i],k,order=1,grid_mode=True,mode='nearest') for i in range(a.shape[2])],-1)[:sh[0],:sh[1]]
def noise(y,x,h,w,s,seed):
    f_=T+f'n{s}_{seed}.npy'
    if not os.path.exists(f_): n=nd.gaussian_filter(np.random.default_rng(seed*100+int(s*10)).normal(size=(2048,2048)).astype('f4'),s,mode='wrap'); np.save(T+f'n{s}_{seed}.tmp{os.getpid()}.npy',n/n.std()); os.replace(T+f'n{s}_{seed}.tmp{os.getpid()}.npy',f_)
    n=np.load(f_,mmap_mode='r'); return n[np.ix_((np.arange(y,y+h)+seed*311)%2048,(np.arange(x,x+w)+seed*177)%2048)]
def work(y0,x0,n=1000,dbg=False):
    a,b=max(0,y0-M),max(0,x0-M); p,q=min(H,y0+n+M),min(W,x0+n+M); R=np.s_[a:p,b:q]; hh,ww=p-a,q-b
    c8=np.load(T+'c.npy',mmap_mode='r')[R]; C=LUT[c8]; h=np.array(np.memmap(O+'h05.f32','f4','r',shape=(H,W))[R]); crown=np.load(T+'crown.npy',mmap_mode='r')[R]>0; foot=np.load(T+'foot.npy',mmap_mode='r')[R]>0
    lit=np.load(T+'lit.npy',mmap_mode='r')[R]/np.float32(255); inc=np.load(T+'inc.npy',mmap_mode='r')[R]/np.float32(255); over=np.load(T+'over.npy',mmap_mode='r')[R]
    water=h<LAKE; lg=np.log(C+.0025); Y=C@LUM; lY=np.log(Y+.0025); gx=nd.gaussian_filter(h,1.6); gy,gx=np.gradient(gx,.5); sl=np.hypot(gx,gy)
    wetp=(h<LAKE+1.6)&~water&(nd.uniform_filter(C[...,2],5)>1.25*nd.uniform_filter(C[...,0],5))&(nd.uniform_filter(C[...,1],5)<1.25*nd.uniform_filter(C[...,2],5))&nd.binary_dilation(water,iterations=30); pm=crown|nd.binary_dilation(foot,iterations=1)|nd.binary_dilation(wetp,iterations=3); near=nd.binary_dilation(pm,iterations=2)
    # reference: colour of lit open ground nearby
    good=((nd.minimum_filter(lit,3)>.9)&~near&~water&(inc>.25)&(nd.uniform_filter(Y,5)>.045)).astype('f4'); 
    shade=np.log((SKY+np.maximum(inc,0))/(SKY+SINE)); flat=lg-.6*shade[...,None]
    z4=lambda v:v[:hh//4*4,:ww//4*4].reshape(hh//4,4,ww//4,4,-1).mean((1,3)); gw=z4(good)[...,0]; gv=z4(flat*good[...,None])/np.maximum(gw,1e-4)[...,None]
    v,g=nc(gv,gw,2.5); ref=pp(v,np.clip(g*4,0,1)); ref=np.pad(ref,((0,1),(0,1),(0,0)),'edge'); ref=up2(ref,4,(hh,ww)); refY=np.log(np.exp(ref)@LUM)
    r=lY-refY; geo=nd.gaussian_filter(nd.maximum_filter(1-lit,5),1.)
    blue=ss(.25,.6,(lg[...,2]-lg[...,1])-(ref[...,2]-ref[...,1]))*ss(-1.2,-1.9,r)
    m=ss(-.45,-1.5,r)*np.maximum(np.clip(geo*1.3,0,1),blue*.8); m=np.where(water,0,m)
    # strength of the correction: from the shadow's own mean brightness nearby, not far from the usual value
    sw=((m>.85)&~near).astype('f4'); sv,sg=nc(lg,sw,6); loc=np.clip(ref-sv,DEF-1.3,DEF+.35); u=ss(.02,.15,sg)[...,None]; k=DEF*(1-.7*u)+loc*.7*u
    den=np.stack([nd.gaussian_filter(lg[...,i],.8) for i in range(3)],-1); src=lg+(den-lg)*(ss(.5,1,m)*ss(-3.6,-4.6,lY)*.6)[...,None]
    o=src-(.6*shade*(1-m)*np.where(crown,0,1))[...,None]+k*m[...,None]
    # soft edges: a pixel that is part lit is a mixture in linear light; and nothing in a shadow may end far above its lit neighbours
    core=nd.minimum_filter(np.clip(geo*1.3,0,1)*m,5); kk=(k@LUM); rho=np.exp(np.clip(nd.gaussian_filter(lY,.6)-refY,-6,0)); al=np.clip((1-rho)/(1-np.exp(-kk)),0,1); mixg=-np.log(np.maximum(1-al*(1-np.exp(-kk)),1e-3)); edge=(1-core)*ss(0,.12,m)
    o=o+((mixg-kk*m)*edge*1.)[...,None]*(k/kk[...,None]); over_=(o@LUM)-refY; o=o-(np.maximum(over_-.12,0)*.8*ss(0,.1,m))[...,None]
    ch=o-(o@LUM)[...,None]; rc=ref-(ref@LUM)[...,None]; st_=ss(1.,1.9,nd.gaussian_filter(sl,1))[...,None]; rc=rc+(np.array([.03,.0,-.075],'f4')-rc)*st_*.85; pl=np.maximum(m*.4,edge*.85); pl=pl+(np.maximum(pl,.72*m)-pl)*st_[...,0]; o=o+(rc-ch)*pl[...,None]
    under=np.maximum(refY-1.05-nd.gaussian_filter(o@LUM,1.),0); dead=(under>.5)&~water; o=o+(under*.85*np.where(water|nd.binary_dilation(foot,iterations=16),0,1))[...,None]
    A=np.exp(o)-.0025; A=np.clip(A,.001,1.2)
    y=A@LUM; A=A*(1.05*np.power(np.maximum(y,1e-3),.4))[...,None]
    # spring-brown and dry grass towards early summer green
    y=A@LUM; rg=A[...,0]/A[...,1]; bg=A[...,2]/A[...,1]; dry=ss(.62,.9,rg)*(1-ss(.5,.68,bg)); alt=ss(1700,1100,h)*.35+.35; tgt=y[...,None]*np.array([.62,1.22,.32],'f4'); A=A+(tgt-A)*(dry*alt)[...,None]
    grass=ss(.10,.32,(A[...,1]-np.maximum(A[...,0],A[...,2]))/(A@LUM+.01))*ss(1000,1500,h); gm,gg=nc(A,grass*(m<.5)*(~near),12); gm=np.where((gg>.01)[...,None],gm,np.array([.055,.088,.025],'f4')); want=np.array([.055,.085,.025],'f4'); f_=np.clip(want/np.maximum(gm,.004),.45,1.6)**.8; A=A*(1+(f_-1)*grass[...,None])
    # ground under trees and houses
    ok=((m<.6)&~dead&~nd.binary_dilation(pm,iterations=4)&~water).astype('f4'); la=np.log(np.maximum(A,.002)); gr=.12+ss(0,.25,(A[...,1]-np.maximum(A[...,0],A[...,2]))/(A@LUM+.01)); base=np.exp(pp(la,ok*np.where(nd.gaussian_filter(foot.astype('f4'),12)>.03,gr,1)))
    n1,n2,n3=noise(a,b,hh,ww,1.,1),noise(a,b,hh,ww,4.,2),noise(a,b,hh,ww,14.,3); tex=np.exp(.10*n1+.10*n2+.10*n3)
    F_=nd.gaussian_filter(crown.astype('f4'),16); wf=ss(.45,.8,F_)*(1-.6*ss(1.1,2,sl)); t=ss(-.4,1.9,n2*.6+n3*.8+n1*.3)[...,None]
    floor=(np.array([.026,.040,.014],'f4')*(1-t)+np.array([.043,.038,.019],'f4')*t)*np.exp(.22*n1+.12*n2)[...,None]
    paint=base*tex[...,None]*.88; paint=paint+(floor-paint)*(wf*.85)[...,None]
    P=nd.gaussian_filter(nd.binary_dilation(pm,iterations=1).astype('f4'),.8); P=np.maximum(P,wf*np.maximum(m,.55)); P=np.where(water,0,P); A=A+(paint-A)*P[...,None]
    # nearly upright faces show rock, whatever hangs over them in the photo
    st_=ss(1.7,3.,nd.gaussian_filter(sl,.8)); ye=np.clip((A@LUM)*1.5,.13,.30)[...,None]; rock=np.array([1.06,.995,.90],'f4')*ye*np.exp(.10*n1+.10*n2+.10*n3)[...,None]; gr_=ss(.0,.2,(A[...,1]-np.maximum(A[...,0],A[...,2]))/(A@LUM+.01)); A=A+(rock-A)*(st_*(.35+.55*gr_))[...,None]
    # the bed of the lake
    d=LAKE-h; X=X0+(np.arange(b,q)+.5)*.5; Z=Z1-(np.arange(a,p)+.5)*.5; delta=ss(850,1100,X)[None,:]*ss(1500,1300,Z)[:,None]
    st=np.exp(.07*n1+.05*n2+.09*n3)[...,None]; sand=np.array([.31,.285,.23],'f4')*delta[...,None]+np.array([.22,.215,.17],'f4')*(1-delta[...,None]); t1=ss(.8,6,d+n3*.5)[...,None]; t2=ss(5,28,d)[...,None]
    bed=sand*(1-t1)+np.array([.20,.24,.165],'f4')*t1; bed=bed*(1-t2)+np.array([.07,.13,.105],'f4')*t2; w_=nd.gaussian_filter(water.astype('f4'),1.)[...,None]; wet=ss(1.2,0,h-LAKE)*(1-w_[...,0])*ss(1.2,.4,sl); A=np.where(water[...,None],bed*st,A*(1-.25*wet[...,None]))
    y=A@LUM; kn=np.where(y>.26,.26+.20*(1-np.exp(-(y-.26)/.20)),np.maximum(y,.008)); A*=(kn/np.maximum(y,1e-4))[...,None]; A=np.clip(A,.002,.75)
    # what it is
    y=A@LUM; sat=(A.max(-1)-A.min(-1))/(A.max(-1)+.01); sat=nd.gaussian_filter(sat,1.5); ex=nd.gaussian_filter((A[...,1]-np.maximum(A[...,0],A[...,2]))/(y+.01),1.5); grey=(ex<.13)&(sat<.52)|(ex<-.02)
    K=np.zeros(h.shape,'u1'); gf=grey.astype('f4'); ll=la@LUM; mu=nd.gaussian_filter(ll*gf,3)/np.maximum(nd.gaussian_filter(gf,3),.02); rough=nd.gaussian_filter(np.abs(ll-mu)*gf,4)/np.maximum(nd.gaussian_filter(gf,4),.02)
    K[grey]=2; K[grey&((sl>.95)|((h>1500)&(sl<.6)&(rough>.12)))]=1; K[(sl>1.5)&(ex<.3)]=1
    town=(h<1000)&(sl<.45); K[grey&town&(rough<.20)&((h>LAKE+2.2)|(X[None,:]>1450))]=4; K=nd.median_filter(K,7); K[(P>.5)&(wf>.4)]=3; K[(P>.5)&(wf<=.4)&(K==3)]=0; K[nd.binary_dilation(foot,iterations=1)]=4; K[water]=5
    s=np.s_[y0-a:y0-a+n,x0-b:x0-b+n]; out=np.round(srgb(A[s])*255).astype('u1')
    if dbg: return out,np.array(c8[s]),m[s],K[s],P[s]
    return y0,x0,out,K[s],np.round(P[s]*255).astype('u1'),np.round(m[s]*255).astype('u1')
def run(a): return work(*a)
if __name__=='__main__':
    if len(sys.argv)>1:
        x,z,r=map(float,sys.argv[1:4]); n=int(r*4); y0,x0=int((Z1-z-r)*2),int((x-r-X0)*2); o,c,m,K,P=work(y0,x0,n,True); pal=np.array([[90,170,60],[150,150,160],[220,200,150],[60,80,30],[220,60,60],[40,120,200]],'u1')
        Image.fromarray(np.vstack([np.hstack([c,o]),np.hstack([(np.dstack([m,P,m*0])*255).astype('u1'),pal[K]])])).save(T+sys.argv[4]+'.png'); sys.exit()
    for s_,k in ((1.,1),(4.,2),(14.,3)): noise(0,0,1,1,s_,k)
    A=np.memmap(O+'alb05.rgb.part','u1','w+',shape=(H,W,3)); K=np.memmap(O+'kind05.u8.part','u1','w+',shape=(H,W)); P=np.lib.format.open_memmap(T+'paint.npy','w+','u1',(H,W)); MM=np.lib.format.open_memmap(T+'matte.npy','w+','u1',(H,W))
    with cf.ProcessPoolExecutor(3) as p:
        for y,x,o,k,q,m in p.map(run,[(y,x) for y in range(0,H,1000) for x in range(0,W,1000)]): A[y:y+1000,x:x+1000]=o; K[y:y+1000,x:x+1000]=k; P[y:y+1000,x:x+1000]=q; MM[y:y+1000,x:x+1000]=m
    A.flush();K.flush(); os.rename(O+'alb05.rgb.part',O+'alb05.rgb'); os.rename(O+'kind05.u8.part',O+'kind05.u8')
    a=A[::8,::8]; Image.fromarray(np.array(a)).save(T+'alb_ov.png'); print('done')
