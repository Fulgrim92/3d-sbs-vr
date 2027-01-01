import sys; from PIL import Image   # crop.py OUT "frame x0 y0 x1 y1" ...
p=[]
for a in sys.argv[2:]: f,*b=map(int,a.split()); p.append(Image.open('pic/%05d.ppm'%f).crop(b))
w,h=p[0].size; c=2; W=Image.new('RGB',(w*c,h*((len(p)+1)//2)))
for i,x in enumerate(p): W.paste(x,(i%c*w,i//c*h))
W.save(sys.argv[1])
