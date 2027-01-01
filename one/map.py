"""map.py OUT NAME OX OZ SEA X0 X1 Z0 Z1 GRID [way] : shaded map in the coordinates of the place, with the way of the camera"""
import sys,numpy as np; from PIL import Image,ImageDraw
out,n=sys.argv[1:3]; ox,oz,sea,X0,X1,Z0,Z1,g=map(float,sys.argv[3:11]); b=open(f'raw/{n}.txt').read().split(); x0,z1,st=map(float,b[:3]); w,h=int(b[3]),int(b[4]); a=np.memmap(f'raw/{n}.f32','<f4','r',shape=(h,w)); i0,i1=[int((v+ox-x0)/st) for v in(X0,X1)]; j0,j1=[int((z1-oz-v)/st) for v in(Z1,Z0)]; W=900; k=max(1,(i1-i0)//W); q=np.array(a[max(0,j0):j1:k,max(0,i0):i1:k])-sea; s=st*k; gy,gx=np.gradient(np.nan_to_num(q),s); l=np.clip(.55+.5*(-gx-gy)/np.sqrt(1+gx*gx+gy*gy)*.8,0,1); H=np.clip(np.nan_to_num(q)/1500,0,1); c=np.stack([.35+.6*H,.55+.3*H,.3+.6*H],-1)*l[...,None]; c[np.isnan(q)]=[.1,.25,.5]; im=Image.fromarray((c*255).astype('u1')); d=ImageDraw.Draw(im); px=lambda x,z:((x-X0)/s,(Z1-z)/s)
for x in np.arange(np.ceil(X0/g)*g,X1,g): d.line([px(x,Z0),px(x,Z1)],fill=(255,255,255,60)); d.text(px(x,Z1),'%d'%x,fill=(255,255,0))
for z in np.arange(np.ceil(Z0/g)*g,Z1,g): d.line([px(X0,z),px(X1,z)],fill=(255,255,255)); d.text(px(X0,z),'%d'%z,fill=(255,255,0))
if len(sys.argv)>11:
    v=np.fromfile('way.bin','<f8').reshape(-1,24); ice=int(n[:3]=='ice'); sc=.97395 if ice else 1.0045; v[:,20:22]/=sc; v0=[(i,r) for i,r in enumerate(v) if r[10]==ice]
    for i,r in v0:
        if i%10==0: x,y=px(r[20],r[21]); d.ellipse([x-1,y-1,x+1,y+1],fill=(255,0,0))
        if i%60==0 and 0<=x<im.width and 0<=y<im.height: d.text((x+3,y),'%d'%(i//30),fill=(255,80,255))
im.save(out)
