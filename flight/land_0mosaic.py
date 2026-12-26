"""Raw km tiles -> one raster 8000 x 14000 (0.5 m) of heights, height above ground (cm) and photo (box mean of the 0.1 m photo)."""
import numpy as np, tifffile, os, concurrent.futures as cf
S='/tmp/claude-0/s/584410812072/scratchpad'; F=S+'/swiss/fine/'; T=S+'/flight/tmp/'
H=np.lib.format.open_memmap(T+'h.npy','w+','f4',(14000,8000)); G=np.lib.format.open_memmap(T+'over.npy','w+','u2',(14000,8000)); C=np.lib.format.open_memmap(T+'c.npy','w+','u1',(14000,8000,3))
def one(k):
    e,n=k; r=(1225-n)*2000; c=(e-2739)*2000; t=f'-{e}-{n}.tif'
    h=tifffile.imread(F+'h'+t); s=tifffile.imread(F+'s'+t); H[r:r+2000,c:c+2000]=h; G[r:r+2000,c:c+2000]=np.clip((s-h)*100,0,65000)
    a=tifffile.imread(F+'c'+t); o=np.empty((2000,2000,3),'f4')
    for i in range(0,2000,250):
        b=a[i*5:(i+250)*5].astype('f4')/255; b*=b; o[i:i+250]=np.sqrt(b.reshape(250,5,2000,5,3).mean((1,3)))
    C[r:r+2000,c:c+2000]=np.round(o*255); return k
with cf.ThreadPoolExecutor(2) as p:
    for k in p.map(one,[(e,n) for n in range(1225,1218,-1) for e in range(2739,2743)]): print(k,flush=True)
