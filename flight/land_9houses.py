"""houses.msh: buildings with roof colours of the photo (per roof plane, without its light), walls in Swiss tones, windows near the corridor."""
from land_lib import *
from scipy import ndimage as nd
import mshio, collections
B=np.load(T+'b.npz'); tri,typ,bid,art=B['tri'].astype('f8'),B['typ'],B['bid'],B['art']; c=np.load(T+'c.npy',mmap_mode='r'); lit=np.load(T+'lit.npy',mmap_mode='r'); over=np.load(T+'over.npy',mmap_mode='r'); strip=np.load(T+'strip.npy'); foot=np.load(T+'foot.npy',mmap_mode='r'); h=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); SUNS=eval(open(T+'suns.txt').read())
LUM=np.array([.25,.65,.1]); n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); ar=np.linalg.norm(n,axis=1)/2; k=(ar>1e-4)&(typ<2); tri,typ,bid,n,ar=tri[k],typ[k],bid[k],n[k],ar[k]; n/=2*ar[:,None]
ord_=np.argsort(bid,kind='stable'); tri,typ,bid,n,ar=tri[ord_],typ[ord_],bid[ord_],n[ord_],ar[ord_]; st=np.r_[0,np.flatnonzero(np.diff(bid))+1,len(bid)]
P=[];C=[];N=[];I=[]; nv=0; rng=np.random.default_rng(11); nwin=0; stats=collections.Counter()
def emit(t,nn,col,mat):  # t (k,3,3)
    global nv
    k=len(t); P.append(t.reshape(-1,3).astype('f4')); N.append(np.broadcast_to(nn,(k*3,3)).astype('f4')); C.append(np.tile(np.r_[np.round(srgb(np.asarray(col,'f4'))*255),mat].astype('u1'),(k*3,1))); I.append(np.arange(nv,nv+k*3).reshape(-1,3)); nv+=k*3
def quad(a,b,c_,d,nn,col,mat): emit(np.array([[a,b,c_],[a,c_,d]]),nn,col,mat)
def smp(a,x,z): return a[np.clip(((Z1-z)*2).astype(int),0,H-1),np.clip(((x-X0)*2).astype(int),0,W-1)]
RENDER=[(.62,.59,.52),(.66,.64,.60),(.60,.53,.40),(.55,.50,.42),(.63,.55,.36),(.50,.40,.30),(.52,.52,.51),(.58,.42,.30),(.64,.62,.55),(.42,.44,.42)]; TIMBER=[(.115,.062,.032),(.085,.050,.030),(.16,.095,.052),(.20,.125,.07),(.10,.075,.055)]; SHUT=[(.05,.10,.055),(.14,.045,.03),(.10,.06,.035),(.20,.21,.21),(.05,.08,.12)]
for s,e in zip(st[:-1],st[1:]):
    t,ty,nn,a=tri[s:e],typ[s:e],n[s:e],ar[s:e]; b=bid[s]; cen=t.mean((0,1)); area=a[(ty==0)].sum(); w_=strip[int(np.clip((Z1-cen[2])/100,0,strip.shape[0]-1)),int(np.clip((cen[0]-X0)/100,0,strip.shape[1]-1))]
    az,el=np.radians(SUNS[w_]); sun=np.array([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)]); near=corrdist(cen[0],cen[2])<1000; gnd0=float(smp(h,np.array([cen[0]]),np.array([cen[2]]))[0]); hgt=t[...,1].max()-gnd0
    if (ty==0).any():  # houses that were unfinished when they were measured: lifted to the surface model
        q_=t[ty==0].mean(1); d_=q_[:,1]-(smp(h,q_[:,0],q_[:,2])+smp(over,q_[:,0],q_[:,2])/100.); lo_,md_,hi_=np.percentile(d_,[15,50,85])
        if -9<md_<-1.6 and hi_-lo_<4 and area>90: t=t.copy(); u_=t[...,1]>gnd0+1.8; t[...,1][u_]-=md_; hgt-=md_; stats['lifted']+=1
    # roofs: planes
    R=np.flatnonzero(ty==0); nr=np.where(nn[R][:,1:2]<0,-nn[R],nn[R]); key=np.c_[np.round(nr*8),np.round((nr*t[R][:,0]).sum(1)/ .6)]; _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); planes=[]
    for q in range(inv.max()+1 if len(R) else 0):
        j=R[inv==q]; w=rng.random((len(j),40,2)); w=np.where(w.sum(-1,keepdims=True)>1,1-w,w); pt=(t[j][:,None,0]+(t[j][:,None,1]-t[j][:,None,0])*w[...,:1]+(t[j][:,None,2]-t[j][:,None,0])*w[...,1:]); wt=np.repeat(a[j],40); pt=pt.reshape(-1,3); m=nr[inv==q][0]
        L_=smp(lit,pt[:,0],pt[:,2])/255.; col=LUT[smp(c,pt[:,0],pt[:,2])]; y=col@LUM; o=wt>0; ok=o&(L_>.8); f_=ok.sum()/max(o.sum(),1); u=ok if ok.sum()>12 else o; lo,hi=np.percentile(y[u],[25,85]); v=u&(y>=lo)&(y<=hi+1e-6); cc=np.average(col[v],axis=0,weights=wt[v])
        E=(.16+max(0,float(m@sun)))/(.16+.80); 
        if ok.sum()<=12: E=.10
        planes.append([j,m,cc/max(E,.08)**.85,f_*min(1,E),a[j].sum()])
    if planes:
        W_=np.array([p[3]**2*p[4]+1e-3 for p in planes]); mean=(np.array([p[2] for p in planes])*W_[:,None]).sum(0)/W_.sum(); mean=np.maximum(mean,.02); mean[1]=min(mean[1],1.03*max(mean[0],mean[2])); my=mean@LUM
        for j,m,cc,q,A in planes:
            w=np.clip(q*1.3-.1,0,1)*min(1,A/6); col=cc*w+mean*(1-w); y=max(col@LUM,1e-3); col=col*np.clip(y,my*.55,my*1.8)/y; col[1]=min(col[1],1.04*max(col[0],col[2])); y=col@LUM; col=col*1.05*y**.4; y=max(col@LUM,1e-3); g_=np.clip(y,.028,.42)/y; emit(t[j],m,np.clip(col*g_,.01,.6),7 if y>.36 and area>300 else 0)
    # walls
    J=np.flatnonzero(ty==1)
    if not len(J): stats['no walls']+=1; continue
    barn=(area>140 and gnd0>520 and rng.random()<.6) or (area<60 and gnd0>520); hill=gnd0>500 or cen[2]>1500
    if art[b]=='klein': tim=rng.random()<.45; big=False
    else: big=area>650 and gnd0<480; tim=(barn or rng.random()<(.55 if hill else .14)) and not big and hgt<16
    if gnd0>1050: tim=rng.random()<.75
    if 'Lagertank' in art[b]: base=np.array((.45,.46,.45)); tim=False
    elif 'Treibhaus' in art[b]: base=np.array((.45,.52,.50))
    elif big: base=np.array([(.52,.53,.53),(.40,.42,.43),(.58,.57,.54),(.33,.35,.37),(.50,.45,.38)][rng.integers(5)])
    else: base=np.array((TIMBER if tim else RENDER)[rng.integers(5 if tim else 10)])
    base=base*rng.uniform(.88,1.08); stats['timber' if tim else 'big' if big else 'render']+=1; sock=np.array((.50,.48,.44)) if tim and not barn else base*.75; shut=np.array(SHUT[rng.integers(5)]); has_sh=rng.random()<(.8 if tim else .45) and not big and not barn
    nw=nn[J].copy(); nw[:,1]=0; l=np.linalg.norm(nw,axis=1); ok=l>.5; J=J[ok]; nw=nw[ok]/l[ok][:,None]; flip=(nw[:,0]<-1e-6)|((abs(nw[:,0])<=1e-6)&(nw[:,2]<0)); nc=np.where(flip[:,None],-nw,nw); key=np.c_[np.round(nc*10),np.round((nc*t[J][:,0]).sum(1)/.35)]; _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel()
    for q in range(inv.max()+1 if len(J) else 0):
        j=J[inv==q]; T_=t[j]; m=nc[inv==q][0]; mid=T_.mean((0,1))
        big_=np.argmax(a[j]); mp=T_[big_].mean(0); s1=smp(foot,np.array([mp[0]+m[0]*1.3]),np.array([mp[2]+m[2]*1.3]))[0]==b+1; s2=smp(foot,np.array([mp[0]-m[0]*1.3]),np.array([mp[2]-m[2]*1.3]))[0]==b+1
        if s1 and not s2: m=-m
        emit(T_,m,base,0)
        if not near or 'tank' in art[b] or 'Mauer' in art[b] or art[b]=='Hochkamin' or (s1 and s2): continue
        ux=np.array([m[2],0,-m[0]]); U=T_@ux; V_=T_[...,1]; u0,u1=U.min(),U.max(); L=u1-u0
        if L<2.4: continue
        o0=T_[0,0]; off=(T_[0,0]*m).sum(); pos=lambda u,y,d:ux*u+m*(off+d)+np.array([0,y,0]); gx=np.linspace(u0+.4,u1-.4,5); gp=np.array([pos(u,0,.8) for u in gx]); g=float(np.max(smp(h,gp[:,0],gp[:,2]))); top=V_.max()
        T2=np.stack([U,V_],-1); d=T2[:,1]-T2[:,0]; f_=T2[:,2]-T2[:,0]; det=d[:,0]*f_[:,1]-d[:,1]*f_[:,0]; okd=abs(det)>1e-6
        def inside(u,v): r=np.array([u,v])-T2[:,0]; x=(r[:,0]*f_[:,1]-r[:,1]*f_[:,0])/np.where(okd,det,1); y=(d[:,0]*r[:,1]-d[:,1]*r[:,0])/np.where(okd,det,1); return bool((okd&(x>=-1e-3)&(y>=-1e-3)&(x+y<=1.001)).any())
        if tim and not barn and g+2.3<top and L>4:  # white base storey
            if all(inside(u,g+2.2) for u in (u0+.05,u1-.05)): quad(pos(u0,g-1,.02),pos(u1,g-1,.02),pos(u1,g+2.45,.02),pos(u0,g+2.45,.02),m,(.60,.575,.52),0)
        if barn and rng.random()<.8: 
            if L>7 and g+3.3<top and rng.random()<.5 and all(inside(u,g+3.2) for u in ((u0+u1)/2-1.6,(u0+u1)/2+1.6)): c0=(u0+u1)/2; quad(pos(c0-1.6,g,.05),pos(c0+1.6,g,.05),pos(c0+1.6,g+3.1,.05),pos(c0-1.6,g+3.1,.05),m,base*.45,0)
            continue
        fl=3.0 if big else 2.75; k_=int(max(1,L//(3.4 if big else 2.9))); ww,wh=(2.2,1.2) if big else (1.05,1.3); door=rng.integers(k_) if rng.random()<.35 else -1
        for f in range(int((top-g)/fl)+1):
            y0=g+.95+f*fl
            for i in range(k_):
                u=u0+(i+.5)*L/k_; A_,B_=u-ww/2-.12,u+ww/2+.12
                if not all(inside(x,y) for x in (A_,B_) for y in (y0-.1,y0+wh+.12)): continue
                if rng.random()<.10: continue
                lo=y0; 
                if f==0 and i==door: lo=g+.05
                q4=lambda a0,a1,b0,b1,dd,col,mt:quad(pos(a0,b0,dd),pos(a1,b0,dd),pos(a1,b1,dd),pos(a0,b1,dd),m,col,mt)
                q4(u-ww/2-.09,u+ww/2+.09,lo-.09,y0+wh+.09,.035,(.66,.65,.62) if not big else (.2,.2,.21),0); q4(u-ww/2,u+ww/2,lo,y0+wh,.05,(.10,.06,.04) if lo<y0 else (.022,.028,.034),0 if lo<y0 else 5); nwin+=1
                if not big: q4(u-.03,u+.03,lo,y0+wh,.06,(.66,.65,.62),0)
                if has_sh and L/k_>2.5 and lo==y0 and inside(u-ww/2-.72,y0+.1) and inside(u+ww/2+.72,y0+.1) and inside(u-ww/2-.72,y0+wh) and inside(u+ww/2+.72,y0+wh):
                    for sg in (-1,1): c0=u+sg*(ww/2+.42); q4(c0-.29,c0+.29,y0-.05,y0+wh+.05,.045,shut,0)
P=np.concatenate(P);N=np.concatenate(N);C=np.concatenate(C);I=np.concatenate(I); print(stats,'windows',nwin,'triangles',len(I)); put('houses.msh',lambda f:mshio.save(f,P,C,I,N))
