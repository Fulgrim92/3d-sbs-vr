# The pictures on the buttons of the app's first page: python3 film/previews.py FOLDER_WITH_FILMS [STOP...] -> android/pre/STOP-0..2.jpg
import json,os,sys
H=os.path.dirname(os.path.abspath(__file__)); sys.path.pop(0) # film/queue.py must not stand in for Python's own
from concurrent.futures import ThreadPoolExecutor
sys.path.append(H)
import look
from PIL import Image
# stop: three times (second, turned right, up, width in degrees)
W={18:[(126,0,6,85),(286,25,2,85),(46,40,0,80)],0:[(32,0,2,85),(14,0,6,80),(4,0,4,90)],1:[(38,-4,0,48),(26,-2,2,52),(6,-8,2,75)],14:[(86,-12,6,92),(60,-10,4,88),(12,0,-3,80)],2:[(38,2,3,85),(14,-4,3,85),(90,3,2,85)],3:[(14,18,5,72),(64,0,3,85),(38,0,0,85)],
4:[(10,16,2,80),(52,8,0,62),(30,0,0,85)],5:[(30,-12,2,72),(10,-12,3,80),(52,-10,3,75)],16:[(106,-38,0,78),(16,24,-2,62),(62,8,-10,50)],6:[(12,-6,4,82),(36,-4,4,80),(60,-8,0,75)],15:[(70,48,10,80),(54,2,2,82),(128,0,2,85)],
7:[(32,2,-2,58),(14,2,-2,52),(4,-2,-2,52)],8:[(34,0,0,62),(14,0,0,60),(24,0,0,46)],9:[(40,0,-6,56),(18,0,-6,42),(28,2,-6,50)],10:[(46,8,0,85),(20,14,0,75),(6,14,0,80)],11:[(40,0,2,80),(28,0,2,62),(18,0,2,58)],12:[(46,0,-3,62),(32,0,-3,52),(20,2,-2,50)],13:[(20,-10,4,60),(34,4,2,85),(50,-6,4,75)]}
F={f['stop']:f for f in json.load(open(H+'/films.json'))}; O=H+'/../android/pre/'; os.makedirs(O,exist_ok=True)
def one(a):
    k,i,(t,y,p,f)=a; P=look.load(f"{sys.argv[1]}/skywalk-{F[k]['src']+1:02d}.mp4@{t}"); im=Image.fromarray(look.view(P,y,p,f,1280,720)[0].clip(0,255).astype('u1')).resize((640,360),Image.LANCZOS); im.save(f'{O}{k}-{i}.jpg',quality=84,optimize=True,progressive=False)
with ThreadPoolExecutor(4) as ex: list(ex.map(one,[(k,i,w) for k in W if len(sys.argv)<3 or str(k) in sys.argv[2:] for i,w in enumerate(W[k])]))
print('done')
