"""h05.f32: heights 0.5 m without trees, cliffs smoothed along their contours, lake bed invented."""
from land_lib import *
from scipy import ndimage as nd
h=np.load(T+'h.npy').astype('f4')
# the lake: the level part that hangs together
low=zoom2(h,2)  # 1 m
flat=nd.binary_opening((low<LAKE+.12)&(nd.maximum_filter(low,5)-nd.minimum_filter(low,5)<.25),iterations=2)
lab,n=nd.label(flat); sz=np.bincount(lab.ravel()); sz[0]=0; k=[i for i in np.argsort(sz)[::-1][:5]]; print('level areas m2',sz[k])
lake=lab==k[0]; del lab,flat
lake=nd.binary_dilation(lake,iterations=6)&(low<LAKE+.10); lake=nd.binary_closing(lake,iterations=2)&(low<LAKE+.3)
np.save(T+'lake1.npy',lake)
# smoothing of the land
g=nd.gaussian_filter(h,1.3); s=contour(h,g,.5); s=contour(s,nd.gaussian_filter(s,1.3),.5); del g; h=nd.gaussian_filter(s,.45); del s
# bed: depth from the distance to the shore and the slope of the land behind it
hh,ww=lake.shape; x=np.arange(ww)+.5-1000; z=6000-(np.arange(hh)+.5)
r0=4000  # rows south of z=2000 only
lk=lake[r0:]; d,(iy,ix)=nd.distance_transform_edt(lk,return_indices=True); iy=iy.astype('i4'); ix=ix.astype('i4'); d=d.astype('f4')
sm=nd.gaussian_filter(low[r0:],8); gy,gx=np.gradient(sm); sl=np.hypot(gx,gy); sl=nd.maximum_filter(sl,25); slope=np.clip(sl*.9,.12,1.1)[iy,ix]
X,Z=np.meshgrid(x,z[r0:]); beach=np.clip((X-900)/150,0,1)*np.clip((1420-Z)/80,0,1)*np.clip((Z+50)/100,0,1); slope=slope*(1-beach)+(1/6.)*beach
slope=nd.gaussian_filter(slope.astype('f4'),12)
rng=np.random.default_rng(5); nz=sum(nd.zoom(rng.normal(size=(hh//q+3,ww//q+3)),q,order=3)[r0:hh,:ww]*q for q in (32,)).astype('f4') if 0 else nd.gaussian_filter(rng.normal(size=lk.shape).astype('f4'),9)*23
e=np.maximum(d-.5,0); dep=slope*.62*np.minimum(e,14)+slope*np.maximum(e-14,0)*1.15  # a shallow shelf first
dep=60*np.tanh(dep/60)*(1+.16*nz*np.clip(e/12,0,1)); dep=np.where(lk,np.maximum(dep,.05),-.05).astype('f4')
dep=nd.gaussian_filter(dep,.8)
D=nd.zoom(dep,2,order=1,grid_mode=True,mode='nearest'); m=np.repeat(np.repeat(lk,2,0),2,1)
m=nd.gaussian_filter(m.astype('f4'),1.2)>.5
b=h[r0*2:]; b[m]=LAKE-np.maximum(D[m],.04); q=~m; b[q]=np.where(nd.binary_dilation(m,iterations=3)[q],np.maximum(b[q],LAKE+.03),b[q])
# everything else that is below the level (measuring faults, the pit behind the station) stays above the water
w=~m&(b<LAKE+.03); print('lifted',w.sum()); b[w]=LAKE+.03
print(h.min(),h.max(),(h<LAKE).sum()/4e6,'km2 water'); assert np.isfinite(h).all()
put('h05.f32',lambda n:h.astype('<f4').tofile(n))
