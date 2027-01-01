"""repairs: holes in the measured heights of Kauai are filled from Copernicus (shifted to fit all round), the sea off Iceland becomes sea by the infrared picture, where water is black"""
import numpy as np, scipy.ndimage as nd
def rd(n,d='raw'):
    b=open(f'{d}/{n}.txt').read().split(); w,h=int(b[3]),int(b[4]); return [float(v) for v in b[:3]],np.fromfile(f'{d}/{n}.f32','<f4').reshape(h,w)
def grid(src,t,T,h,w,o=1):
    y=(t[1]-(T[1]-(np.arange(h)+.5)*T[2]))/t[2]-.5; x=((T[0]+(np.arange(w)+.5)*T[2])-t[0])/t[2]-.5; out=np.empty((h,w),'f4')
    for a in range(0,h,500): Y,X=np.meshgrid(y[a:a+500],x,indexing='ij'); out[a:a+500]=nd.map_coordinates(src,[Y,X],order=o,mode='nearest',prefilter=o>1)
    return out
def pull(d,k): # smooth filling of the unknown part
    if min(d.shape)<4 or k.all(): return np.where(k,d,(d*k).sum()/max(1,k.sum()))
    h,w=d.shape; H,W=h//2*2,w//2*2; a=(d*k)[:H,:W].reshape(H//2,2,W//2,2).sum((1,3)); n=k[:H,:W].reshape(H//2,2,W//2,2).sum((1,3)).astype('f4'); u=pull((a/np.maximum(n,1)).astype('f4'),n>0); y=np.clip((np.arange(h)+.5)/2-.5,0,H//2-1); x=np.clip((np.arange(w)+.5)/2-.5,0,W//2-1); i=np.minimum(y.astype(int),H//2-2); j=np.minimum(x.astype(int),W//2-2); fy=(y-i)[:,None].astype('f4'); fx=(x-j)[None].astype('f4'); U=(u[i][:,j]*(1-fx)+u[i][:,j+1]*fx)*(1-fy)+(u[i+1][:,j]*(1-fx)+u[i+1][:,j+1]*fx)*fy; return np.where(k,d,U)
def fill(n,ct,cop):
    t,a=rd(n); bad=np.isnan(a); s=max(1,int(20/t[2])); lab,m=nd.label(bad[::s,::s]); big=lab==1+np.argmax(nd.sum(bad[::s,::s],lab,range(1,m+1))); sea=np.kron(big,np.ones((s,s),bool))[:a.shape[0],:a.shape[1]]&bad; c=grid(cop,ct,t,*a.shape); sea&=~nd.binary_opening(np.isnan(a)&(c>25),iterations=int(24/t[2])); hole=bad&~sea; k=~bad; d=pull(np.where(k,a-c,0).astype('f4'),k); print(n,'holes %.2f %%'%(100*hole.mean()),'shift',np.percentile(d[hole],[5,50,95]).round(1)); a[hole]=np.maximum(.6,(c+d)[hole]); a.astype('<f4').tofile(f'raw/{n}.f32'); return t,a
ct,cop=rd('kau20','glob'); t,a=fill('kauai_all',ct,cop); fill('kauai',t,np.nan_to_num(a))
b=open('raw/icec.ref.txt').read().split(); T=[float(v) for v in b[:3]]; w,h=int(b[3]),int(b[4]); nir=np.fromfile('raw/icec.ref','<f2').reshape(h,w,4).astype('f4'); it,ia=rd('ice_all'); H=grid(np.nan_to_num(ia),it,T,h,w)-65.3; q=nd.gaussian_filter(nir[...,3],.8); print('nir',np.percentile(q[(H<2)],[5,25,50,75,95]).round(3)); land=(q>.055)&(nir[...,3]>0); land|=(H>9); lab,m=nd.label(land); sz=np.bincount(lab.ravel()); sz[0]=0; land=(sz>1500)[lab]|(H>9); land=nd.binary_opening(land,iterations=1)|(H>9)
seaL,m=nd.label(~land); sz=np.bincount(seaL.ravel()); sz[0]=0; land|=~((sz>800)[seaL]|land); land|=(nir[...,3]==0)&(H>3); print('land %.2f'%land.mean()); shore=(nd.distance_transform_edt(~land)-nd.distance_transform_edt(land))*T[2]
for n in('ice_all','ice_rey','ice_sko'):
    t,a=rd(n); s=grid(shore.astype('f4'),T,t,*a.shape); yy=(t[1]-(np.arange(a.shape[0])+.5)*t[2])<T[1]-20; m=(s>0)&yy[:,None]&~(a-65.3>9); a[m]=np.nan; low=(s<=0)&yy[:,None]&(a-65.3<.7+np.clip(-s,0,60)*.03); a[low]=65.3+.7+np.clip(-s,0,60)[low]*.03; a.astype('<f4').tofile(f'raw/{n}.f32'); print(n,'sea %.3f'%m.mean(),'beach %.3f'%low.mean())
b=open('raw/ice.ref.txt').read().split(); w2,h2=int(b[3]),int(b[4]); c=np.memmap('raw/ice.col','<f4','r+',shape=(h2,w2,5)); j=int((float(b[1])-T[1])/10); n=min(h,h2-j); c[j:j+n,:,4]=shore[:n]; c[:j,:,4]=np.minimum(c[:j,:,4],-60); c.flush()
from PIL import Image; o=np.zeros((h//5,w//5,3),'u1'); s=shore[::5,::5][:h//5,:w//5]; o[...,2]=np.clip(s/4,0,255); o[...,1]=np.where(s<0,120,0); Image.fromarray(o).save('shore_ice.png')
