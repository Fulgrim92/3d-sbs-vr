"""pictures for the ground seen from high up: land7.py ice_reg|kauai_reg|globe -> glob/NAME.tex uint8 [h][w][4] = colour (sRGB of the reflectance x 1.6) and land 0..255"""
import sys,numpy as np
from PIL import Image; from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None; n=sys.argv[1]; x0,y1,st,w,h=[float(v) for v in open(f'glob/{n}.txt').read().split()]; w,h=int(w),int(h); a=np.memmap(f'glob/{n}.u16','<u2','r',shape=(h,w,3))
if n!='globe':
    z=np.fromfile(f'glob/{n}.f32','<f4').reshape(h,w); land=(nd.uniform_filter((z>.6).astype('f4'),3)); c=a/1e4; bad=(a[...,0]>=9500)&(z<600)|(a.sum(-1)==0); L=land>.5
    c[bad]=[.05,.06,.045]
def enc(c,land):
    o=np.empty(c.shape[:2]+(4,),'u1'); o[...,:3]=np.clip(255*(np.clip(c*1.6,0,1)**(1/2.2))+.5,0,255); o[...,3]=np.clip(land*255+.5,0,255); return o
if n!='globe': o=enc(c,land)
else:
    H=h; A=a; o=np.empty((h,w,4),'u1')
    for r0 in range(0,H,900):
        r1=min(H,r0+900); a=np.asarray(A[r0:r1]); h=H
        water=np.asarray(Image.open('glob/earth-water.png').convert('L').resize((w,h),Image.BICUBIC,box=None).crop((0,r0,w,r1))).astype('f4')/255; c=a.astype('f4')/1e4; r,g,b=[c[...,i] for i in range(3)]; q=np.fromfile('glob/globe_ir.u16','<u2').reshape(H,w)[r0:r1].astype('f4')/1e4; full=r>=.97; LA=90-(np.arange(r0,r1)+.5)[:,None]*st
        snow=full&(np.abs(LA)>58)&(water<.6); sea=((q<.105)&(r<.25))|(a.sum(-1)==0)|(full&~snow); sea|=(water>.97)&(q<.16)&(np.abs(q-r)<.05); c[snow]=.8; land=nd.uniform_filter(1-nd.median_filter(sea.astype('u1'),3).astype('f4'),2)
        bm=(np.asarray(Image.open('glob/earth-blue-marble.jpg').convert('RGB').resize((w,h),Image.BICUBIC,box=None).crop((0,r0,w,r1))).astype('f4')/255)**2.2; top=(LA>72.4)&(a.sum(-1)==0); c=np.where(top[...,None],bm*.9,c); land=np.where(top,np.clip((.5-water)*4+.5,0,1),land)
        lat=np.abs(90-(np.arange(r0,r1)+.5)*st)[:,None]; ice=np.clip((lat-76)/5,0,1)*(land<.5); c=c*(1-ice[...,None])+.75*ice[...,None]; land=np.maximum(land,ice)
        o[r0:r1]=enc(c,land)
o.tofile(f'glob/{n}.tex'); s=max(1,w//1800); p=o[::s,::s].astype('f4'); Image.fromarray((p[...,:3]*(p[...,3:]/255)+np.array([8,30,60])*(1-p[...,3:]/255)).astype('u1')).save(f'glob/{n}_t.jpg',quality=88); print(n,'land',(o[...,3]/255.).mean() if n!='globe' else o[::4,::4,3].mean()/255)
