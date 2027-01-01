"""adds what the height data lacks: the stacks of Reynisdrangar; and finds the way of the water: rivers and falls -> raw/NAME.wat uint8 (0..255 = middle of the water) on a grid of 2 m, raw/falls.txt"""
import numpy as np, scipy.ndimage as nd
def rd(n):
    b=open(f'raw/{n}.txt').read().split(); w,h=int(b[3]),int(b[4]); return [float(v) for v in b[:3]],np.fromfile(f'raw/{n}.f32','<f4').reshape(h,w)
rng=np.random.default_rng(4)
def stacks():
    t,a=rd('ice_rey'); OX,OZ,SEA=1284000,-2636000,65.3; X0,X1,Z0,Z1=-150,420,-620,-100; i0,j0=int((X0+OX-t[0])/2),int((t[1]-OZ-Z1)/2); n,m=(X1-X0)//2,(Z1-Z0)//2; x=X0+(np.arange(n)+.5)*2; z=Z1-(np.arange(m)+.5)*2; X,Z=np.meshgrid(x,z); N=lambda s:nd.zoom(rng.random((m//s+4,n//s+4)),s,order=3)[:m,:n]-.5
    h=np.full(X.shape,-9.); sd=np.full(X.shape,1e4)
    for cx,cz,H,rx,rz,an in((62,-215,31,17,24,.4),(96,-262,66,20,34,.7),(128,-318,50,16,26,.5),(150,-352,58,13,15,.2),(205,-428,38,15,30,.9),(30,-176,12,14,12,0)):
        c,s=np.cos(an),np.sin(an); u=((X-cx)*c-(Z-cz)*s)/rx; v=((X-cx)*s+(Z-cz)*c)/rz; r=np.sqrt(u*u+v*v)+.55*N(8)+.35*N(4); y=H*np.clip((1.12-r)*1.9,-.2,1)**.62*(1-.33*np.clip(r,0,1)**1.4)*(1+.30*N(6)) if 0 else H*(np.clip((1.12-r)*1.9,0,1)**.55)*(1-.42*np.clip(r+.35*u,0,1.3))*(1+.35*N(6)); y=np.where(r<1.12,y,-9); h=np.maximum(h,y); sd=np.minimum(sd,(r-1.1)*min(rx,rz))
    q=a[j0:j0+m,i0:i0+n]; q[:]=np.where(h>.8,np.fmax(h+SEA,q),q); a.astype('<f4').tofile('raw/ice_rey.f32')
    b=open('raw/ice.ref.txt').read().split(); w2,h2=int(b[3]),int(b[4]); c=np.memmap('raw/ice.col','<f4','r+',shape=(h2,w2,5)); d=nd.distance_transform_edt(~(h>.8))*2; I=((X+OX-float(b[0]))/10).astype(int); J=((float(b[1])-OZ-Z)/10).astype(int); S=c[J[2::5,2::5],I[2::5,2::5],4]; c[J[2::5,2::5],I[2::5,2::5],4]=np.where(S>0,np.minimum(S,d[2::5,2::5]+4),S); k=(d[2::5,2::5]<12); C=c[J[2::5,2::5],I[2::5,2::5],:4]; C[k]=[.035,.033,.03,.05]; c[J[2::5,2::5],I[2::5,2::5],:4]=C; c.flush(); print('stacks',h.max().round(1))
def water(n,OX,OZ,SEA,X0,X1,Z0,Z1,starts,thr):
    t,a=rd(n); i0,j0=int((X0+OX-t[0])/2),int((t[1]-OZ-Z1)/2); W,H=(X1-X0)//2,(Z1-Z0)//2; h=np.nan_to_num(a[j0:j0+H,i0:i0+W],nan=SEA-6)-SEA; import heapq # fill the pits, water runs over the lowest lip (priority flood), then count what runs through every cell
    s=2; g=h[::s,::s]; H2,W2=g.shape; f=np.full(g.shape,1e9); to=np.full(g.size,-1,np.int64); done=np.zeros(g.shape,bool); q=[]
    for j in range(H2):
        for i in (0,W2-1): f[j,i]=g[j,i]; heapq.heappush(q,(float(f[j,i]),j,i)); done[j,i]=True
    for i in range(W2):
        for j in (0,H2-1):
            if not done[j,i]: f[j,i]=g[j,i]; heapq.heappush(q,(float(f[j,i]),j,i)); done[j,i]=True
    G=g.tolist(); D=done.tolist(); T=to.tolist(); order=[]; nb=[(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]
    while q:
        y,j,i=heapq.heappop(q); order.append(j*W2+i)
        for v,u in nb:
            b,c=j+v,i+u
            if 0<=b<H2 and 0<=c<W2 and not D[b][c]: D[b][c]=True; T[b*W2+c]=j*W2+i; heapq.heappush(q,(max(y+1e-4,G[b][c]),b,c))
    A=np.ones(g.size); 
    for k in reversed(order):
        if T[k]>=0: A[T[k]]+=A[k]
    A=A.reshape(g.shape); print(n,'flow',np.percentile(A,[50,90,99,99.9]).round(),A.max()); o=np.zeros(g.shape,'f4'); area=A*16.
    for lo,hi,r in thr: m=(area>=lo)&(area<hi)&(g>.3); d=nd.distance_transform_edt(~m)*4; o=np.maximum(o,np.clip(1.25-d/r,0,1))
    o=nd.zoom(o,2,order=1)[:H,:W]; (np.clip(o,0,1)*255).astype('u1').tofile(f'raw/{n}.wat'); open(f'raw/{n}.wat.txt','w').write(f'{X0} {Z1} 2 {o.shape[1]} {o.shape[0]}\n'); from PIL import Image; gy,gx=np.gradient(h,2); l=np.clip(.5+.4*(-gx-gy)/np.sqrt(1+gx*gx+gy*gy),0,1); im=np.stack([l,l,l],-1)*200; im[o>.3]=[60,160,255]; Image.fromarray(im.astype('u1')[::2,::2]).save(f'wat_{n}.png')
def fall():
    t,a=rd('ice_sko'); X=t[0]-1284000+(np.arange(a.shape[1])+.5)*2; Z=t[1]+2636000-(np.arange(a.shape[0])+.5)*2; i=slice(*np.searchsorted(X,[-28720,-28540])); j=slice(int((Z[0]-2780)/2),int((Z[0]-2540)/2)); x,z=np.meshgrid(X[i],Z[j]); q=a[j,i]-65.3; r=np.hypot((x+28636)/1.15,z-2672); m=np.clip((r-26)/5,0,1)**.7; g=np.clip((np.abs(x+28640)-14)/9,0,1); g=np.where((z<2672)&(z>2590),g,1); q=np.minimum(q,24+np.minimum(m,g)*(q-24)+0*q); q=np.where(q<24,q,24+(np.minimum(m,g))*(q-24)); a[j,i]=q+65.3; a.astype('<f4').tofile('raw/ice_sko.f32')
if __name__=='__main__': fall(); stacks()
water('ice_sko',1284000,-2636000,65.3,-31000,-26000,-900,6900,None,((2.5e6,1e12,13),(6e5,2.5e6,4)))
water('kauai',432000,2452000,0,-4000,5000,-3400,3400,None,((3e4,2e5,3.2),(2e5,2e6,5),(2e6,1e12,9)))
