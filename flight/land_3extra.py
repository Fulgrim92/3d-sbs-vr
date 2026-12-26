"""Small houses that the building model lacks (camp site, huts): rectangles with a gabled roof fitted to the surface model; added to b.npz and foot.npy."""
from land_lib import *
from scipy import ndimage as nd
from PIL import ImageDraw
import shutil
if not os.path.exists(T+'b0.npz'): shutil.copy(T+'b.npz',T+'b0.npz'); shutil.copy(T+'foot.npy',T+'foot0.npy')
B=np.load(T+'b0.npz'); foot=np.load(T+'foot0.npy'); h=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); ov=np.load(T+'over.npy',mmap_mode='r'); c=np.load(T+'c.npy',mmap_mode='r')
im=Image.fromarray(foot.astype('i4')); dr=ImageDraw.Draw(im); nb=len(B['art']); tri=[B['tri']];typ=[B['typ']];bid=[B['bid']];art=list(B['art']); cnt=0; boxes=[]
for y0 in range(0,H,1000):
  for x0 in range(0,W,1000):
    s=np.s_[max(0,y0-20):y0+1020,max(0,x0-20):x0+1020]; N=nd.median_filter(ov[s]/np.float32(100),3); C=LUT[c[s]]; g=np.array(h[s]); Y=C.mean(-1); ex=(C[...,1]*1.0-np.maximum(C[...,0],C[...,2]*1.05))/(Y+.01); ex=nd.uniform_filter(ex,5)
    gy,gx=np.gradient(nd.uniform_filter(g,9),.5); lap=nd.uniform_filter(np.abs(N-nd.uniform_filter(N,5)),5)
    m=(N>1.9)&(N<9)&(ex<.07)&(np.hypot(gx,gy)<.45)&(lap<.34)&(g>LAKE+.3)&(g<1500)&~nd.binary_dilation(foot[s]>0,iterations=3); m=nd.binary_opening(m,iterations=2); m=nd.binary_dilation(m,iterations=1); lab,n=nd.label(m)
    for i,o in enumerate(nd.find_objects(lab),1):
        q=lab[o]==i; a=q.sum()*.25
        if a<9 or a>420: continue
        py,px=np.nonzero(q); py=py+o[0].start; px=px+o[1].start; cy,cx=py.mean(),px.mean()
        if not(y0<=cy+s[0].start<y0+1000 and x0<=cx+s[1].start<x0+1000): continue
        best=None
        for t in np.radians(np.arange(0,90,3)):
            u=(px-cx)*np.cos(t)+(py-cy)*np.sin(t); v=-(px-cx)*np.sin(t)+(py-cy)*np.cos(t); u0,u1=np.percentile(u,[1,99]);v0,v1=np.percentile(v,[1,99]); A=(u1-u0+1)*(v1-v0+1)
            if best is None or A<best[0]: best=(A,t,u0-.5,u1+.5,v0-.5,v1+.5)
        A,t,u0,u1,v0,v1=best
        if a*4/A<.72 or min(u1-u0,v1-v0)<4.5: continue
        z=N[py,px]+g[py,px]; gr=float(np.percentile(g[py,px],20)); eave=float(np.percentile(z,15)); rid=float(np.percentile(z,96)); 
        if np.percentile(g[py,px],95)-np.percentile(g[py,px],5)>1.7 and gr<520: continue  # a bridge
        if eave-gr<1.6: eave=gr+1.8
        if rid-eave<.4: rid=eave+.05
        rid=min(rid,eave+.55*min(u1-u0,v1-v0)*.5)
        if u1-u0<v1-v0: t+=np.pi/2; u0,u1,v0,v1=v0,v1,-u1,-u0
        P=lambda u,v,y:(X0+(cx+s[1].start+.5+u*np.cos(t)-v*np.sin(t))*.5,y,Z1-(cy+s[0].start+.5+u*np.sin(t)+v*np.cos(t))*.5); vm=(v0+v1)/2; e_=.6; lo=gr-1.5
        a_,b_,c_,d_=[P(u,v,eave) for u,v in ((u0-e_,v0-e_),(u1+e_,v0-e_),(u1+e_,v1+e_),(u0-e_,v1+e_))]; r0,r1=P(u0-e_,vm,rid),P(u1+e_,vm,rid)
        T_=[(a_,b_,r1),(a_,r1,r0),(c_,d_,r0),(c_,r0,r1)]; K=[0]*4
        ea=eave+(rid-eave)*e_/max(.5,(v1-v0)/2+e_)
        for (p,q_) in (((u0,v0),(u1,v0)),((u1,v0),(u1,v1)),((u1,v1),(u0,v1)),((u0,v1),(u0,v0))): w=[P(*p,lo),P(*q_,lo),P(*q_,ea),P(*p,ea)]; T_+=[(w[0],w[1],w[2]),(w[0],w[2],w[3])]; K+=[1,1]
        T_+=[(P(u0,v0,ea),P(u0,v1,ea),P(u0,vm,rid-.03)),(P(u1,v0,ea),P(u1,v1,ea),P(u1,vm,rid-.03))]; K+=[1,1]
        tri.append(np.array(T_,'f4')); typ.append(np.array(K,'u1')); bid.append(np.full(len(K),nb+cnt)); art.append('klein'); cnt+=1
        dr.polygon([((p[0]-X0)*2-.5,(Z1-p[2])*2-.5) for p in (a_,b_,c_,d_)],fill=nb+cnt); boxes.append((a_[0],a_[2],a))
print(cnt,'extra houses'); np.savez(T+'b.npz',tri=np.concatenate(tri),typ=np.concatenate(typ),bid=np.concatenate(bid),art=np.array(art)); np.save(T+'foot.npy',np.asarray(im).astype('u2'))
