"""Cast shadows and sun share of the photo for each flight strip's sun; every 100 m cell takes the sun that explains it best. -> lit.npy, inc.npy (u8, 0.5 m)"""
from land_lib import *
from scipy import ndimage as nd
SUNS=eval(open(T+'suns.txt').read())
h=np.load(T+'h.npy').astype('f4'); S_=h+np.load(T+'over.npy')/np.float32(100); hs=nd.gaussian_filter(h,1.6); del h
c=np.load(T+'c.npy',mmap_mode='r'); lg=np.empty((H//2,W//2),'f4')
for y in range(0,H,500): lg[y//2:y//2+250]=np.log(zoom2(LUT[c[y:y+500]]@np.array([.25,.65,.1],'f4'),2)+.004)
hp=lambda a:a-nd.gaussian_filter(a,15)
I_=hp(lg); del lg; sc=[]; lits=[]; incs=[]
gy,gx=np.gradient(hs,.5); nn=1/np.sqrt(gx*gx+gy*gy+1); land=(zoom2(S_,2)>LAKE+.5)
box=lambda a: nd.uniform_filter(zoom2(a,100),3)
for az,el in SUNS:
    A,E=np.radians(az),np.radians(el); L_=cast(S_,.5,az,el,220,.03); inc=np.clip((-gx*np.sin(A)*np.cos(E)+gy*np.cos(A)*np.cos(E)+np.sin(E))*nn,0,1)
    q=hp(np.log(zoom2(L_*inc,2)+.07))*land; sc.append(box(q*I_)/np.sqrt(box(q*q)*box(I_*I_*land)+1e-6)); lits.append(np.round(L_*255).astype('u1')); incs.append(np.round(inc*255).astype('u1')); del L_,inc,q; print(az,el,round(float(np.nanmean(sc[-1])),3),flush=True)
sc=np.array(sc); w=nd.median_filter(sc.argmax(0),7,mode='nearest'); print('\n'.join(''.join(map(str,r)) for r in w)); np.save(T+'strip.npy',w)
W_=nd.zoom(np.stack([nd.gaussian_filter((w==k).astype('f4'),.6) for k in range(len(SUNS))]),(1,10,10),order=1,grid_mode=True,mode='nearest').argmax(0); W_=np.repeat(np.repeat(W_,20,0),20,1)
np.save(T+'lit.npy',np.choose(W_,lits)); np.save(T+'inc.npy',np.choose(W_,incs))
