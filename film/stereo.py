# Is the depth right in every direction? python3 film/stereo.py PICTURE360 YAW=PICTURE180 ...  The second kind is the same moment taken with FMT=180 YAW=90 (ordinary stereo with the head really
# turned, so its middle is the truth). Compares small patches round the middle (within 8 degrees): how far each lies more to the right in the left eye's view, in degrees (positive = nearer than infinity).
import sys
import numpy as np
from PIL import Image
import look
def eq(P,d): # equirect half sphere
    h,w=P.shape[:2]; d=d/np.linalg.norm(d,axis=-1,keepdims=True); u=.5+np.arctan2(d[...,0],d[...,2])/np.pi; v=.5-np.arcsin(d[...,1])/np.pi; return look.tex(P,np.stack([u,v],-1))
FOV=30; W=600; f=W/2/np.tan(np.radians(FOV/2))
def disp(l,r,x,y,n=24,m=60): # patch of the left eye found in the right eye's view: x left - x right, to a tenth of a pixel
    a=l[y-n:y+n,x-n:x+n]; 
    if a.std()<4: return None
    c=np.array([np.abs(a-r[y-n:y+n,x-n-s:x+n-s]).mean() for s in range(-m//3,m)]); k=int(c.argmin())
    if k in(0,len(c)-1) or c[k]>.5*np.median(c): return None
    p,q,s=c[k-1],c[k],c[k+1]; return k-m//3+(p-s)/(2*(p-2*q+s)+1e-9)
P=look.load(sys.argv[1])
for a in sys.argv[2:]:
    yaw,g=a.split('='); G=look.load(g); w=G.shape[1]//2
    for pitch in(0,-25,25):
        A=look.view(P,float(yaw),pitch,FOV,W); d=look.rays(0,pitch,FOV,W,W); B=(eq(G[:,:w],d),eq(G[:,w:],d)); A=[i.mean(2) for i in A]; B=[i.mean(2) for i in B]; L=[]
        for y in range(90,520,43):
            for x in range(140,470,33):
                p,q=disp(*A,x,y),disp(*B,x,y)
                if p is not None and q is not None: L.append((p,q))
        L=np.degrees(np.array(L)/f)
        if len(L): print('yaw %s pitch %d: %d patches, here %.3f..%.3f degrees, truth %.3f..%.3f, mean difference %.3f, largest %.3f, both the same sign %d%%'%(yaw,pitch,len(L),*L[:,0].min(keepdims=1),*L[:,0].max(keepdims=1),L[:,1].min(),L[:,1].max(),np.abs(L[:,0]-L[:,1]).mean(),np.abs(L[:,0]-L[:,1]).max(),100*np.mean((L[:,0]>-.03)==(L[:,1]>-.03))))
