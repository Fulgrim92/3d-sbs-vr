"""the way of the film -> way.bin: for every picture 24 numbers (float64), see frame() in one.cpp. Every key holds: second, place, x, z (metres on the map of the place) or lat/lon, height, looking direction (true azimuth), height angle and true azimuth of the sun there ..."""
import numpy as np
from scipy.interpolate import PchipInterpolator as PC, CubicSpline as CS
D=np.pi/180; RE=6371e3; T_END=240
def ll(la,lo): return np.array([np.cos(la*D)*np.cos(lo*D),np.cos(la*D)*np.sin(lo*D),np.sin(la*D)])
class P:
    def __init__(s,la,lo,turn): s.y=ll(la,lo); s.e=np.cross([0,0,1],s.y); s.e/=np.linalg.norm(s.e); s.n=np.cross(s.y,s.e); a=turn*D; s.z=s.n*np.cos(a)+s.e*np.sin(a); s.x=s.e*np.cos(a)-s.n*np.sin(a)
    def at(s,x,z): r=np.hypot(x,z)/RE; d=(s.x*x+s.z*z)/max(1e-9,np.hypot(x,z)); return s.y*np.cos(r)+d*np.sin(r)
    def inv(s,n): a,b,c=n@s.x,n@s.z,n@s.y; q=np.hypot(a,b); g=np.arctan2(q,c)*RE; return a/max(q,1e-15)*g,b/max(q,1e-15)*g
ICE=P(63.40194,-19.02921,25.9477); KAU=P(22.17188,-159.65957,-.2476)
def sun(p,el,az): return p.y*np.sin(el*D)+(p.n*np.cos(az*D)+p.e*np.sin(az*D))*np.cos(el*D)
exec(open('src/keys.py').read())
N=T_END*30; t=np.arange(N)/30; o=np.zeros((N,24)); K=np.array([k[0] for k in WAY],float); pos=np.array([k[1] for k in WAY]); q=CS(K,pos,axis=0,bc_type='clamped')(t); q/=np.linalg.norm(q,axis=1)[:,None]; alt=np.exp(PC(K,np.log(np.array([k[2] for k in WAY],float)+3))(t))-3
o[:,:3]=q; o[:,3]=alt; F=np.array([k[3] for k in WAY]); f=CS(K,F,axis=0,bc_type='clamped')(t); f-=q*(f*q).sum(1)[:,None]; o[:,4:7]=f/np.linalg.norm(f,axis=1)[:,None]
ks=np.array([k[0] for k in SUN],float); s=PC(ks,np.array([k[1] for k in SUN]),axis=0)(t); o[:,7:10]=s/np.linalg.norm(s,axis=1)[:,None]; o[:,10]=t<T_SWITCH
for c,name in ((11,EXPO),(12,AURORA),(13,ERUPT),(14,CLOUDY),(15,HALF),(16,CB),(17,CT),(18,CA),(19,CD)): k=np.array(name,float); v=k[:,1]; o[:,c]=np.exp(PC(k[:,0],np.log(v))(np.clip(t,k[0,0],k[-1,0]))) if c in(11,15,19) else PC(k[:,0],v)(np.clip(t,k[0,0],k[-1,0]))
for i in range(N): o[i,20:22]=(ICE if o[i,10] else KAU).inv(q[i])
o.astype('<f8').tofile('way.bin'); v=np.linalg.norm(np.diff(q,axis=0),axis=1)*(RE+alt[1:])*30; print(N,'pictures;  second: height, km/h over ground:',[(int(x),int(alt[x*30]),int(v[min(N-2,x*30)]*3.6)) for x in range(0,T_END,10)])
