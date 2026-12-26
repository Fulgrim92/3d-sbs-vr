"""fine.idx + fine.rgb: the 0.1 m photo in 100 m blocks along the corridor, with light, shadows and trees taken out as in alb05 (its gain, carried over by likeness of colour)."""
from land_lib import *
from land_7albedo import noise,ss,LUM
from scipy import ndimage as nd
import tifffile, concurrent.futures as cf, sys
LAND=np.array([(1350,1250),(1250,950),(1190,600)],float)
def blocks():
    h=np.memmap(O+'h05.f32','f4','r',shape=(H,W)); xs=(np.arange(20)+.5)*5; o=[]
    for z0 in range(-1000,6000,100):
        for x0 in range(-1000,3000,100):
            X,Z=np.meshgrid(x0+xs,z0+xs); d=corrdist(X,Z)
            for a,b in zip(LAND[:-1],LAND[1:]): v=b-a; t=np.clip(((X-a[0])*v[0]+(Z-a[1])*v[1])/(v@v),0,1); d=np.minimum(d,np.hypot(X-a[0]-t*v[0],Z-a[1]-t*v[1])+130)
            r=int((Z1-z0-100)*2); c=int((x0-X0)*2); near=d<330
            if near.any() and (h[r:r+200,c:c+200][::10,::10][::-1][near]>=LAKE).any(): o.append((x0,z0))
    return o
def tile(k):
    (e,n),bl=k; t=tifffile.imread(S+f'/swiss/fine/c-{2740+e}-{1220+n}.tif'); A=np.memmap(O+'alb05.rgb','u1','r',shape=(H,W,3)); K5=np.memmap(O+'kind05.u8','u1','r',shape=(H,W)); c5=np.load(T+'c.npy',mmap_mode='r'); P5=np.load(T+'paint.npy',mmap_mode='r'); M5=np.load(T+'matte.npy',mmap_mode='r'); R=[]
    for x0,z0 in bl:
        r=(n*1000+1000-z0-100)*10; q=(x0-e*1000)*10; C=LUT[t[r:r+1000,q:q+1000]]; lc=np.log(C+.0025); r5=int((Z1-z0-100)*2); q5=int((x0-X0)*2)
        iy=np.clip(np.arange(r5-2,r5+202),0,H-1); ix=np.clip(np.arange(q5-2,q5+202),0,W-1); g=lambda a:np.asarray(a[iy[0]:iy[-1]+1,ix[0]:ix[-1]+1])[np.ix_(iy-iy[0],ix-ix[0])]
        a5=np.log(LUT[g(A)]+.0025); l5=np.log(LUT[g(c5)]+.0025); p5=g(P5)/np.float32(255); m5=g(M5)/np.float32(255); wa5=(g(K5)==5).astype('f4')
        j=np.arange(1000); base=j//5+2; fr=(j%5-2)/5.; num=np.zeros((1000,1000,3),'f4'); den=np.zeros((1000,1000),'f4')
        for dy in (-1,0,1):
            for dx in (-1,0,1):
                I_=np.ix_(base+dy,base+dx); L_=l5[I_]; w=np.exp(-((dy-fr)[:,None]**2+(dx-fr)[None]**2)/.7-np.square(lc-L_).sum(-1)/.35).astype('f4')+1e-7; num+=(a5[I_]-L_)*w[...,None]; den+=w
        yy=2+(j+.5)/5-.5; up=lambda a:nd.map_coordinates(a,np.meshgrid(yy,yy,indexing='ij'),order=1,mode='nearest').astype('f4'); m=up(m5); p=up(p5); wa=up(wa5); base5=np.stack([up(a5[...,i]) for i in range(3)],-1); gain=num/den[...,None]
        o=lc+gain; det=o-base5; lim=np.log(1.9); y=det@LUM; o=base5+det*(np.clip(y,-1.5,lim)/np.where(abs(y)<1e-4,1,y)*(abs(y)>=1e-4)+(abs(y)<1e-4))[...,None]*(1-.45*m[...,None])
        n1=noise(r5*5,q5*5,1000,1000,1.,4); n2=noise(r5*5,q5*5,1000,1000,2.5,5); w=np.maximum(ss(.02,.35,p),ss(.05,.5,wa))[...,None]; tx=(.16*n1+.14*n2)*(1-.6*wa); o=o*(1-w)+(base5+tx[...,None])*w
        a=np.clip(np.exp(o)-.0025,.002,.75); y=a@LUM; a*=(np.minimum(y,.54)/np.maximum(y,1e-4))[...,None]; R.append(((x0,z0),np.round(srgb(a)*255).astype('u1')))
    return R
if __name__=='__main__':
    b=blocks(); print(len(b),'blocks',len(b)*3e6/1e9,'GB')
    if len(sys.argv)>1: x,z=map(int,sys.argv[1:3]); r=tile(((x//1000,z//1000),[(x,z)]))[0][1]; Image.fromarray(r).save(T+'fine.png'); t=tifffile.imread(S+f'/swiss/fine/c-{2740+x//1000}-{1220+z//1000}.tif'); q=(x%1000)*10; w=(1000-z%1000-100)*10; Image.fromarray(np.hstack([t[w:w+1000,q:q+1000],r])).save(T+'fine.png'); sys.exit()
    ix={k:i for i,k in enumerate(b)}; G={}
    for k in b: G.setdefault((k[0]//1000,k[1]//1000),[]).append(k)
    F_=np.memmap(O+'fine.rgb.part','u1','w+',shape=(len(b),1000,1000,3)); J=[(k,v[i:i+20]) for k,v in G.items() for i in range(0,len(v),20)]
    with cf.ProcessPoolExecutor(3) as p:
        for r in p.map(tile,J):
            for k,a in r: F_[ix[k]]=a
    F_.flush(); os.rename(O+'fine.rgb.part',O+'fine.rgb')
    def w(n):
        with open(n,'wb') as f: np.array([len(b)],'<u4').tofile(f); np.array(b,'<i4').tofile(f)
    put('fine.idx',w); print('ok')
