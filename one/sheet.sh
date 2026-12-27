# sheet.sh OUT W H COLS  "sec yaw pitch fov" ...   several looks on one sheet
O=$1; W=$2; H=$3; C=$4; shift 4; D=$(mktemp -d); A=(); i=0; for v in "$@"; do set -- $v; A+=($1 $2 $3 $4 $W $H $D/$(printf %02d $i).ppm); i=$((i+1)); done
./one -v "${A[@]}" 2> sheet.log; /tmp/claude-0/s/584410812072/scratchpad/ice-env/bin/python - "$D" "$O" $C <<'Y'
import sys,glob; from PIL import Image
f=sorted(glob.glob(sys.argv[1]+'/*.ppm')); c=int(sys.argv[3]); p=[Image.open(x) for x in f]; w,h=p[0].size; o=Image.new('RGB',(w*c,h*((len(p)+c-1)//c)))
for i,x in enumerate(p): o.paste(x,(i%c*w,i//c*h))
o.save(sys.argv[2],quality=90)
Y
