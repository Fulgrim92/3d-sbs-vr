#!/bin/bash
# sound, captions and name tracks of all scenes, then film/films.json for the app: film/tracks.sh DIR [stop ...]
# DIR holds film-page.html (film/build.py). RUN = what to put before each command (default: nice -n 5). A scene whose NN.json is there already is left as it is; with stops named, only those are made (again).
# Every track is worked out by the clock of the film, with chance from a fixed seed: the same page gives the same sound, to within the last bit of rounding. The last lines say how loud each one is.
R=$(cd "$(dirname "$0")/.." && pwd); cd "$1" || exit 1; shift; for s in "$@"; do rm -f $(printf %02d $((s+1))).json; done
for s in ${@:-7 9 2 3 8 4 5 6 0 1 10 11 12 13 14 15 16}; do n=$(printf %02d $((s+1))); [ -f $n.json ] || { ${RUN:-nice -n 5} node "$R/film/shoot.cjs" film-page.html $n.tmp.json $s && mv $n.tmp.wav $n.wav && mv $n.tmp.json $n.json || echo "$n NOT taken: the page reported errors (its sound is in $n.tmp.wav)"; }; done
for f in [0-9][0-9].wav; do echo "$f $(ffmpeg -hide_banner -i $f -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E '^ +(I|LRA|Peak):' | tr -s ' ' | tr '\n' ' ')"; done
python3 -c "
import json,glob,sys
L=[json.load(open(f)) for f in sorted(glob.glob('[0-9][0-9].json'))]
for j in L: j.pop('peak',None)
open(sys.argv[1]+'/film/films.json','w').write(json.dumps(L,ensure_ascii=False,separators=(',',':'))); print(len(L),'scenes')" "$R"
