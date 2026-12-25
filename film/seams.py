# Do the six faces fit? python3 film/seams.py PICTURE..., taken with FMT=cube node film/shoot.cjs ... Every face goes on a little beyond its 90 degrees, so along each of the twelve edges
# two faces show the same directions. Prints for each eye the mean difference there (of 255), and for comparison the difference to the pixel beside it; the worst place is named.
import sys
import numpy as np
from PIL import Image
N=['front','right','back','left','up','down']; E=[(544/540,544/540),(1.012,536/532),(1.005,536/532),(1.012,536/532),(416/412,1.022),(416/412,1.022)]; bend=lambda t:t*(4-np.abs(t))/3 # as KIND in rig.js
F=[[[1,0,0],[0,1,0],[0,0,1]],[[0,0,-1],[0,1,0],[1,0,0]],[[-1,0,0],[0,1,0],[0,0,-1]],[[0,0,1],[0,1,0],[-1,0,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[1,0,0],[0,0,1],[0,-1,0]]]; F=np.array(F,float)
def get(P,e,i,d):
    R=P.shape[0]//2; q=d@F[i].T; u=(bend(q[...,0]/q[...,2])/E[i][0]*.5+.5)*R-.5; v=(.5-bend(q[...,1]/q[...,2])/E[i][1]*.5)*R-.5; x=np.clip(u.astype(int),0,R-2); y=np.clip(v.astype(int),0,R-2); a=(u-x)[...,None]; b=(v-y)[...,None]; T=P[e*R:e*R+R,i*R:i*R+R]
    return (T[y,x]*(1-a)+T[y,x+1]*a)*(1-b)+(T[y+1,x]*(1-a)+T[y+1,x+1]*a)*b
for f in sys.argv[1:]:
    P=np.asarray(Image.open(f).convert('RGB'),float); R=P.shape[0]//2
    for e in(0,1):
        L=[]
        for i in range(6):
            for j in range(i+1,6):
                if abs(F[i][2]@F[j][2])>.5: continue
                s=np.linspace(-.99,.99,R)[:,None]; w=np.linspace(-.0024,.0024,3)[:,None,None]; d=F[i][2]*(1+w)+F[j][2]*(1-w)+np.cross(F[i][2],F[j][2])*s
                a,b=get(P,e,i,d),get(P,e,j,d); D=np.abs(a-b).mean(2).mean(0); B=np.abs(np.diff(a,axis=1)).mean(); k=np.convolve(D,np.ones(9)/9,'same'); m=k.argmax(); L.append((D.mean(),B,k[m],N[i]+'/'+N[j],float(s[m,0])))
        L.sort(reverse=True); print(f.split('/')[-1],'LR'[e],'mean %.2f (beside %.2f)'%(np.mean([l[0] for l in L]),np.mean([l[1] for l in L])),'| worst:',*['%s %.2f, up to %.1f at %.2f;'%(l[3],l[0],l[2],l[4]) for l in L[:3]])
