# Shows what the glasses show: python3 film/look.py FRAME YAW PITCH FOV OUT.png [width of one eye, 700]
#   FRAME = a picture from shoot.cjs (format 360, any size) or a film followed by @seconds; both eyes side by side, left eye left. YAW to the right, PITCH up, FOV = across, in degrees.
#   Several views in one picture, below each other: "0,90,180,270" as YAW (and as many values as PITCH, or one for all).  EYE=cross swaps the eyes for squinting, EYE=l shows the left one only, EYE=red makes a red-cyan picture.
import os,subprocess,sys
import numpy as np
from PIL import Image
def load(f):
    if '@' in f:
        f,t=f.rsplit('@',1); r=subprocess.run(['ffmpeg','-v','error','-ss',t,'-i',f,'-frames:v','1','-f','image2pipe','-c:v','png','-'],capture_output=True).stdout
        import io; return np.asarray(Image.open(io.BytesIO(r)).convert('RGB'),np.float32)
    return np.asarray(Image.open(f).convert('RGB'),np.float32)
def atlas(d): # film/atlas.glsl, line for line; d = (..., 3)
    x,y,z=d[...,0],d[...,1],d[...,2]; a=np.abs(d); ax,ay,az=a[...,0],a[...,1],a[...,2]; e=lambda t:t*(4-np.abs(t))/3
    with np.errstate(divide='ignore',invalid='ignore'):
        u,v=e(x/ay),e(z/ay); w=.125*(1-v*v)-v+1; c=np.stack([1504+412*u,np.where(y>0,540-268*w,548+268*w)],-1)
        f=np.stack([544+540*e(x/z),544-540*e(y/z)],-1); b=np.stack([960+256*e(-x/az),1624-532*e(y/az)],-1)
        s=e(-z/ax); q=354+350*(s+.134*(1-s*s)); s=np.stack([np.where(x>0,q,1920-q),1624-532*e(y/ax)],-1)
    k=lambda m:m[...,None]; cap=ay>=np.maximum(ax,az)
    return np.where(k(cap),c,np.where(k(z>=ax),f,np.where(k(az>=ax),b,s)))/np.array([1920.,2160.])
def rays(yaw,pitch,fov,w,h):
    t=np.tan(np.radians(fov)/2); X,Y=np.meshgrid(((np.arange(w)+.5)/w*2-1)*t,(1-(np.arange(h)+.5)/h*2)*t*h/w); a,b=np.radians(yaw),np.radians(pitch); s,c,S,C=np.sin(a),np.cos(a),np.sin(b),np.cos(b)
    F=np.array([s*C,S,c*C]); R=np.array([c,0,-s]); U=np.array([-s*S,C,-c*S]); return F+X[...,None]*R+Y[...,None]*U
def tex(P,uv): # linear filter, like the player
    h,w=P.shape[:2]; x=np.clip(uv[...,0]*w-.5,0,w-1.001); y=np.clip(uv[...,1]*h-.5,0,h-1.001); i=x.astype(int); j=y.astype(int); f=(x-i)[...,None]; g=(y-j)[...,None]
    return (P[j,i]*(1-f)+P[j,i+1]*f)*(1-g)+(P[j+1,i]*(1-f)+P[j+1,i+1]*f)*g
def view(P,yaw,pitch,fov=90,w=700,h=None): # both eyes
    W=P.shape[1]//2; uv=atlas(rays(yaw,pitch,fov,w,h or w)); return tex(P[:,:W],uv),tex(P[:,W:],uv)
if __name__=='__main__':
    f,yaw,pitch,fov,out=sys.argv[1:6]; w=int(sys.argv[6]) if len(sys.argv)>6 else 700; P=load(f); Y=[float(v) for v in yaw.split(',')]; Q=[float(v) for v in pitch.split(',')]; Q=Q*len(Y) if len(Q)==1 else Q; Y=Y*len(Q) if len(Y)==1 else Y; E=os.environ.get('EYE',''); L=[]
    for a,b in zip(Y,Q):
        l,r=view(P,a,b,float(fov),w)
        L.append(l if E=='l' else np.stack([l[...,0],r[...,1],r[...,2]],-1) if E=='red' else np.concatenate([r,l] if E=='cross' else [l,r],1))
    if E in('l','red') and len(L)>1: # two views in a row
        if len(L)%2: L.append(L[-1]*0)
        L=[np.concatenate(L[i:i+2],1) for i in range(0,len(L),2)]
    Image.fromarray(np.clip(np.concatenate(L,0)+.5,0,255).astype(np.uint8)).save(out)
