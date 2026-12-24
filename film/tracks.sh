#!/bin/bash
# sound, captions and name tracks of all scenes, then film/films.json for the app: film/tracks.sh DIR
cd "$1" && for s in 6 2 9 4 0 3 10 5 1 11 12 8 7 13; do n=$(printf %02d $((s+1))); [ -f $n.json ] || { nice -n 5 node $OLDPWD/film/shoot.cjs film-page.html $n.tmp.json $s && mv $n.tmp.wav $n.wav && mv $n.tmp.json $n.json; }; done
python3 -c "
import json,glob
L=[json.load(open(f)) for f in sorted(glob.glob('[0-9][0-9].json'))]
for j in L: j.pop('peak',None)
open('$OLDPWD/film/films.json','w').write(json.dumps(L,ensure_ascii=False,separators=(',',':'))); print(len(L),'scenes')"
