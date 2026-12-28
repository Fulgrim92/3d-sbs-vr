#!/bin/bash
# bash look.sh FROM TO NAME : contact sheet chk/NAME.jpg of the finished pieces FROM..TO, and the check for jumps
cd "$(dirname "$0")"; L=chk/$3.txt; for n in $(seq $1 $2); do f=$(printf 'out/p%03d.mp4' $n); [ -s $f ] && echo "file '$PWD/$f'"; done > $L
ffmpeg -v error -y -f concat -safe 0 -i $L -c copy chk/$3.mp4 || exit 1; nice ffmpeg -v error -y -skip_frame nokey -i chk/$3.mp4 -vf "crop=1920:2160:0:0,scale=480:540,tile=5x2" -frames:v 1 -q:v 3 chk/$3.jpg &
nice ../../ice-env/bin/python ../../wt/fly/film/scan.py chk/$3.mp4 2>&1 | cut -c1-600; wait
