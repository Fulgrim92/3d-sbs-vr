"""the way of the film -> way.bin: for every picture 24 numbers (float64), see frame() in one.cpp. Every key holds: second, place, x, z (metres on the map of the place) or lat/lon, height, looking direction (true azimuth), height angle and true azimuth of the sun there ..."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PC, CubicSpline as CS
D=np.pi/180; RE=6371e3; T_END=256
def ll(la,lo): return np.array([np.cos(la*D)*np.cos(lo*D),np.cos(la*D)*np.sin(lo*D),np.sin(la*D)])
class P:
    def __init__(s,la,lo,turn): s.y=ll(la,lo); s.e=np.cross([0,0,1],s.y); s.e/=np.linalg.norm(s.e); s.n=np.cross(s.y,s.e); a=turn*D; s.z=s.n*np.cos(a)+s.e*np.sin(a); s.x=s.e*np.cos(a)-s.n*np.sin(a)
    def at(s,x,z): r=np.hypot(x,z)/RE; d=(s.x*x+s.z*z)/max(1e-9,np.hypot(x,z)); return s.y*np.cos(r)+d*np.sin(r)
    def inv(s,n): a,b,c=n@s.x,n@s.z,n@s.y; q=np.hypot(a,b); g=np.arctan2(q,c)*RE; return a/max(q,1e-15)*g,b/max(q,1e-15)*g
ICE=P(63.40194,-19.02921,25.9477); KAU=P(22.17188,-159.65957,-.2476)
def sun(p,el,az): return p.y*np.sin(el*D)+(p.n*np.cos(az*D)+p.e*np.sin(az*D))*np.cos(el*D)
exec(open('src/keys.py').read())
N=T_END*30; t=np.arange(N)/30; o=np.zeros((N,24)); K=np.array([k[0] for k in WAY],float); pos=np.array([k[1] for k in WAY]); from scipy.ndimage import gaussian_filter1d as GF
q=GF(PC(K,pos,axis=0)(t),18,axis=0,mode='nearest'); q/=np.linalg.norm(q,axis=1)[:,None]; alt=np.exp(PC(K,np.log(np.array([k[2] for k in WAY],float)+3))(t))-3; alt=np.exp(GF(np.log(alt+3),14,mode='nearest'))-3-GF(PC([k[0] for k in DIVE],[k[1] for k in DIVE])(np.clip(t,DIVE[0][0],DIVE[-1][0])),4,mode='nearest')
o[:,:3]=q; o[:,3]=alt; F=np.array([k[3] for k in WAY]); f=GF(PC(K,F,axis=0)(t),25,axis=0,mode='nearest'); f-=q*(f*q).sum(1)[:,None]; o[:,4:7]=f/np.linalg.norm(f,axis=1)[:,None]
ks=np.array([k[0] for k in SUN],float); s=PC(ks,np.array([k[1] for k in SUN]),axis=0)(t); o[:,7:10]=s/np.linalg.norm(s,axis=1)[:,None]; o[:,10]=t<T_SWITCH
for c,name in ((11,EXPO),(12,AURORA),(13,ERUPT),(14,CLOUDY),(15,HALF),(16,CB),(17,CT),(18,CA),(19,CD),(22,MIST),(23,RAIN)): k=np.array(name,float); v=k[:,1]; o[:,c]=np.exp(PC(k[:,0],np.log(v))(np.clip(t,k[0,0],k[-1,0]))) if c in(11,15,19) else PC(k[:,0],v)(np.clip(t,k[0,0],k[-1,0]))
# the nearer the ground, the slower: at most 1.2 heights a second and 8 metres on top
v=np.linalg.norm(np.gradient(q,axis=0),axis=1)*30*(RE+alt); lim=np.where(t<221,np.maximum(alt,0)*1.3+11,np.maximum(alt,0)*1.6+15); win=((t>36.5)&(t<63))|((t>205)&(t<233.4)); from scipy.ndimage import maximum_filter1d as MF
r=np.where(win,np.maximum(1,v/lim),1.); hid=(t>65)&(t<71.5); r[hid]=.33; r=np.exp(GF(np.log(np.where(hid,r,MF(r,15))),22)); T=np.concatenate([[0],np.cumsum((r[1:]+r[:-1])/2)/30]); N2=int(T[-1]*30/60)*60; tn=np.arange(N2)/30; sn=np.interp(tn,T,t); ice=sn<T_SWITCH
o=np.column_stack([np.interp(sn,t,o[:,c]) for c in range(24)]); o[:,10]=ice; o[:,4:7]/=np.linalg.norm(o[:,4:7],axis=1)[:,None]; q=o[:,:3]/np.linalg.norm(o[:,:3],axis=1)[:,None]; o[:,:3]=q; alt=o[:,3]; print('old second -> second of the film:',' '.join('%d>%.1f'%(k,np.interp(k,t,T)) for k in range(30,257,5))); N=N2; t=tn; np.save('warp.npy',np.stack([np.arange(len(T))/30,T])); T_END=N/30; T_DIVE=np.interp(232,np.arange(len(T))/30,T)
for i in range(N): o[i,20:22]=(ICE if o[i,10] else KAU).inv(q[i])
def ground(ice,x,z,r):
    m=-9
    for n,sc,ox,oz,sea in ((('ice_rey',.97395,1284000,-2636000,65.3),('ice_sko',.97395,1284000,-2636000,65.3),('ice_all',.97395,1284000,-2636000,65.3)) if ice else (('kauai',1.0045,432000,2452000,0),('kauai_all',1.0045,432000,2452000,0))):
        if n not in FL: b=open(f'raw/{n}.txt').read().split(); FL[n]=[float(v) for v in b[:3]],np.memmap(f'raw/{n}.f32','<f4','r').reshape(int(b[4]),int(b[3]))
        t,a=FL[n]; i=int((x/sc+ox-t[0])/t[2]); j=int((t[1]-oz-z/sc)/t[2]); k=max(1,int(r/sc/t[2]))
        if k<i<a.shape[1]-k and k<j<a.shape[0]-k: q=a[j-k:j+k+1,i-k:i+k+1]; return (-9 if np.isnan(q).all() else np.nanmax(q)-sea)
    return m
FL={}; cl=[(i/30,ground(o[i,10]>.5,o[i,20],o[i,21],0),ground(o[i,10]>.5,o[i,20],o[i,21],25),o[i,3]) for i in range(0,N,15) if o[i,3]<2600]
print('second: height | ground below, highest within 25 m:',' '.join('%.0f:%d|%d,%d'%(s,h,max(0,g),max(0,m)) for s,g,m,h in cl[::3])); bad=[(s,int(h-m)) for s,g,m,h in cl if h-m<4 and s<T_DIVE]; print('TOO CLOSE' if bad else 'way is free',bad)
o.astype('<f8').tofile('way.bin'); v=np.linalg.norm(np.diff(q,axis=0),axis=1)*(RE+alt[1:])*30; print(N,'pictures;  second: height, km/h over ground:',[(int(x),int(alt[x*30]),int(v[min(N-2,x*30)]*3.6)) for x in range(0,int(T_END),10)])
