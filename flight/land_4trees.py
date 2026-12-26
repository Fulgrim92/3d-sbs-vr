"""trees.bin: every tree of the surface model. Tops = local maxima, crowns = watershed. Writes also crown.npy (0.5 m, 1 = under a crown)."""
from land_lib import *
from scipy import ndimage as nd
from skimage.segmentation import watershed
import concurrent.futures as cf, sys
M=60; dt=np.dtype([('x','<f4'),('y','<f4'),('z','<f4'),('h','<f4'),('r','<f4'),('c','u1',3),('k','u1')])
def tile(k):
    y0,x0=k; a,b=max(0,y0-M),max(0,x0-M); p,q=min(H,y0+1000+M),min(W,x0+1000+M)
    c=LUT[np.load(T+'c.npy',mmap_mode='r')[a:p,b:q]]; N=np.load(T+'over.npy',mmap_mode='r')[a:p,b:q]/np.float32(100); ft=np.load(T+'foot.npy',mmap_mode='r')[a:p,b:q]>0; h=np.array(np.memmap(O+'h05.f32','f4','r',shape=(H,W))[a:p,b:q])
    water=h<LAKE; ft=nd.binary_dilation(ft,iterations=2); N=np.where(water|ft,0,N).astype('f4'); N0=N
    Y=c@np.array([.25,.65,.1],'f4'); gy,gx=np.gradient(nd.gaussian_filter(h,2),.5); sl=np.hypot(gx,gy)
    # the surface model minus the ground is false on cliffs: ask for green there, and for more height
    G=nd.uniform_filter((c[...,1]*1.0-np.maximum(c[...,0]*1.02,c[...,2]))/(Y+.02),7); dark=nd.uniform_filter(Y,7)
    green=(G>.03)|(dark<.05); N=np.where((G<-.02)&(dark>.10)&(N<9),0,N)  # bare rock, gravel, roofs, cars
    N=np.where((sl>1.4)&~green,0,N); N=np.where(sl>2.2,N-1.2*(sl-2.2),N); N[N<0]=0
    N=np.minimum(N,nd.grey_opening(N,footprint=np.array([[0,1,1,0],[1,1,1,1],[1,1,1,1],[0,1,1,0]]))+.6)  # wires, masts
    N=np.minimum(N,48.)
    s=nd.gaussian_filter(N,.9); pk=peaks(s,.5,.75,.062,1.1); m=np.zeros(s.shape,'i4'); m.ravel()[pk]=np.arange(1,len(pk)+1); mask=N>1.
    if len(pk)==0: return np.zeros(0,dt),k,np.zeros((1000,1000),'u1')
    w=watershed(-s,m,mask=mask); n=len(pk)+1; ar=np.bincount(w.ravel(),minlength=n)*.25; ar[0]=0
    # crown colour from its brighter half (the lit side)
    f_=w>0; mY=np.bincount(w[f_],Y[f_],n)/np.maximum(np.bincount(w[f_],minlength=n),1); u=f_&(Y>=mY[w]*.95)
    col=np.stack([np.bincount(w[u],c[...,i][u],n) for i in range(3)],1)/np.maximum(np.bincount(w[u],minlength=n),1)[:,None]
    py,px=np.divmod(pk,s.shape[1]); top=np.maximum(N[py,px],s[py,px]); i=np.arange(1,n)
    # pointed or round: height lost 1.5 m from the top
    ring=np.mean([s[np.clip(py+int(round(3*np.sin(t))),0,s.shape[0]-1),np.clip(px+int(round(3*np.cos(t))),0,s.shape[1]-1)] for t in np.arange(8)*np.pi/4],0); drop=(s[py,px]-ring)/1.5
    r=np.sqrt(ar[i]/np.pi); rough=nd.uniform_filter(N*N,5)-nd.uniform_filter(N,5)**2
    ok=(ar[i]>=1.5)&(top>1.2)&(py+a>=y0)&(py+a<y0+1000)&(px+b>=x0)&(px+b<x0+1000)
    ok&=~((rough[py,px]<.02)&(top>2.5)&(G[py,px]<.05))  # flat tops: tanks, bridges, containers
    X=X0+(px+b+.5)*.5; Z=Z1-(py+a+.5)*.5; gnd=h[py,px]; ok&=gnd>LAKE+.1
    t=np.zeros(n-1,dt); t['x'],t['y'],t['z'],t['h']=X,gnd,Z,top
    cc=col[i]; y=cc@np.array([.25,.65,.1]); t['r']=np.clip(r*1.12,.5,np.minimum(7,1.2+.28*top)); feat=np.stack([y,drop,cc[:,0]/(cc[:,1]+1e-4),cc[:,2]/(cc[:,1]+1e-4)],1).astype('f4')
    crown=(nd.binary_dilation(w>0,iterations=1)&~ft)[y0-a:y0-a+1000,x0-b:x0-b+1000].astype('u1')
    return t[ok],k,crown,cc[ok].astype('f4'),feat[ok]
if __name__=='__main__':
    C=np.zeros((H,W),'u1'); R=[];A=[];B=[]
    with cf.ProcessPoolExecutor(3) as p:
        for o in p.map(tile,[(y,x) for y in range(0,H,1000) for x in range(0,W,1000)]):
            t,(y,x),cr=o[:3]; C[y:y+1000,x:x+1000]=cr
            if len(t): R.append(t);A.append(o[3]);B.append(o[4])
    t=np.concatenate(R);c=np.concatenate(A);F_=np.concatenate(B); np.savez(T+'trees_raw.npz',t=t,c=c,f=F_); np.save(T+'crown.npy',C); print(len(t),'trees; crowns cover',C.mean()*28,'km2'); print(np.percentile(t['h'],[5,25,50,75,95,99.9]),np.percentile(t['r'],[5,50,95]))
    for lo in range(400,2400,200):
        m=(t['y']>=lo)&(t['y']<lo+200)&(t['h']>6)
        if m.sum(): print(lo,m.sum(),np.round(np.percentile(F_[m],[10,50,90],axis=0),3).tolist())
