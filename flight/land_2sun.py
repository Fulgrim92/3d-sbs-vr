"""Sun of the photo: for each 500 m square the direction whose cast shadows (surface model) explain the dark places best."""
from land_lib import *
from scipy import ndimage as nd
import concurrent.futures as cf
h=np.load(T+'h.npy',mmap_mode='r'); g=np.load(T+'over.npy',mmap_mode='r'); c=np.load(T+'c.npy',mmap_mode='r')
def tile(r,q,m=120):
    y0,x0=r*1000,q*1000; y1,x1=min(H,y0+1000),min(W,x0+1000); a,b,p,o=max(0,y0-m*2),max(0,x0-m*2),min(H,y1+m*2),min(W,x1+m*2)
    s=zoom2(h[a:p,b:o]+g[a:p,b:o]/100.,4).astype('f4'); im=zoom2(LUT[c[a:p,b:o]].mean(-1),4); I=np.log(im+.006); I=I-nd.gaussian_filter(I,20)
    gy,gx=np.gradient(s,2.); land=(s>LAKE+.5); inn=np.zeros_like(land); inn[(y0-a)//4:(y0-a)//4+250,(x0-b)//4:(x0-b)//4+250]=1; land&=inn
    if land.sum()<15000: return None
    def score(az,el):
        l=cast(s,2.,az,el,160,.04); A,E=np.radians(az),np.radians(el); n=1/np.sqrt(1+gx*gx+gy*gy); sh=np.clip((-gx*np.sin(A)*np.cos(E)+gy*np.cos(A)*np.cos(E)+np.sin(E))*n,0,1)*l+.25; q=np.log(sh); q=q-nd.gaussian_filter(q,20); u,v=q[land],I[land]; return np.corrcoef(u,v)[0,1]
    best=max((score(a_,e_),a_,e_) for a_ in range(90,271,15) for e_ in (30,42,54))
    for st in (6,2.5,1): best=max((score(best[1]+i*st,best[2]+j*st),best[1]+i*st,best[2]+j*st) for i in (-1,0,1) for j in (-1,0,1)); best=max((score(best[1]+i*st,best[2]+j*st),best[1]+i*st,best[2]+j*st) for i in (-1,0,1) for j in (-1,0,1))
    return best
if __name__=='__main__':
    R=np.full((14,8,3),np.nan)
    for r in range(14):
        for q in range(8):
            t=tile(r,q)
            if t: R[r,q]=t
        print(r,' '.join('  -  ' if np.isnan(v[0]) else f'{v[1]:.0f}/{v[2]:.0f}({v[0]:.2f})' for v in R[r]),flush=True)
    np.save(T+'sun.npy',R)
