import subprocess,sys,numpy as np
from PIL import Image
# strip.py EXE OUT W H f f f ... : pictures ahead and, below, the change to the next one times 6
e,o,W,H=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); F=list(map(int,sys.argv[5:])); im=Image.new('RGB',(W*3,H*len(F)))
for j,f in enumerate(F):
    r=subprocess.run([e,'-m',str(f-1),str(f+1),'1',str(W),str(H)],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL).stdout; p=np.frombuffer(r,'u1').reshape(-1,H,W,3).astype(int)
    for k,x in enumerate((p[0],p[1],np.clip(np.abs(p[1]-p[0])*4,0,255))): im.paste(Image.fromarray(x.astype('u1')),(k*W,j*H))
im.save(o,quality=90)
