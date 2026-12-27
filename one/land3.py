"""clean colours: land3.py NAME HEIGHTS SEA SUNEL SUNAZ : takes away clouds and the light of the day the picture was taken, adds the way to the shore -> NAME.col float32 [h][w][5]: r g b green(0..1) shore (metres, + at sea, - on land)"""
import sys,numpy as np
from scipy import ndimage as nd
n,hn,sea,el,az=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:6]); g=lambda p:[float(v) for v in open(p).read().split()]
x0,y1,st,w,h=g(f'raw/{n}.ref.txt'); w,h=int(w),int(h); a=np.fromfile(f'raw/{n}.ref','<f2').reshape(h,w,4).astype('f4')
X0,Y1,ST,W,H=g(f'raw/{hn}.txt'); W,H=int(W),int(H); z=np.memmap(f'raw/{hn}.f32','<f4','r',shape=(H,W)); k=st/ST
if k>=1: k=int(k); z=np.asarray(z[:h*k,:w*k]).reshape(h,k,w,k); land=(np.nan_to_num(z,nan=-9)>sea+.6).mean((1,3)); z=np.nan_to_num(z,nan=sea).mean((1,3))
else: z=nd.zoom(np.nan_to_num(np.asarray(z),nan=sea),1/k,order=1)[:h,:w]; land=(z>sea+.8).astype('f4')
gy,gx=np.gradient(z,st); e,b=np.radians(el),np.radians(az); q=np.sqrt(1+gx**2+gy**2); lit=(-gx*np.sin(b)*np.cos(e)+gy*np.cos(b)*np.cos(e)+np.sin(e))/q
L=nd.binary_opening(land>.5,iterations=2); lab,m=nd.label(L); sz=nd.sum(L,lab,range(1,m+1)); L=np.isin(lab,1+np.where(sz>60)[0]); shore=nd.distance_transform_edt(~L)*st-nd.distance_transform_edt(L)*st
if n.startswith('kauai'): cl=(a[...,2]>.13)&(a[...,0]>.13)&L; cl|=((a[...,3]<.13)&L&(shore<-1500))
else: cl=np.zeros_like(L)
cl=nd.binary_dilation(nd.binary_opening(cl,iterations=2),iterations=7)&L
c=a[...,:3]*(np.sin(e)/np.maximum(lit,.33))[...,None]**.75; ok=(L&~cl).astype('f4'); f=np.zeros_like(c); 
for s in (6,30,140): 
    t=nd.gaussian_filter(ok,s); u=np.stack([nd.gaussian_filter(c[...,i]*ok,s) for i in range(3)],-1)/np.maximum(t,1e-6)[...,None]; m=(f.sum(-1)==0)&(t>.08); f[m]=u[m]
c=np.where((ok>0)[...,None],c,f); v=np.clip(((a[...,3]-a[...,0])/np.maximum(a[...,3]+a[...,0],.02)-.35)/.4,0,1); v[cl]=.9; v[~L]=0
np.concatenate([np.clip(c,.004,.95),v[...,None],shore[...,None]],-1).astype('<f4').tofile(f'raw/{n}.col'); print(n,'cloud',cl.mean().round(3),'green',v[L].mean().round(2),'mean',c[L].mean(0).round(3))
