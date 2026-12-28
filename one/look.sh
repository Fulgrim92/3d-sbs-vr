#!/bin/bash
# bash look.sh FROM : contact sheet of the finished pieces from FROM on, and the check for jumps
cd "$(dirname "$0")"; for f in out/p[0-9][0-9][0-9].mp4; do n=$(basename $f .mp4); [ $((10#${n#p})) -ge $1 ] && echo "file '$PWD/$f'"; done > l.txt
ffmpeg -v error -y -f concat -safe 0 -i l.txt -c copy chk/b.mp4; nice ffmpeg -v error -y -skip_frame nokey -i chk/b.mp4 -vf "crop=1920:2160:0:0,scale=480:540,tile=6x2" -frames:v 1 -q:v 3 chk/b.jpg &
nice ../../ice-env/bin/python ../../wt/fly/film/scan.py chk/b.mp4 2>&1 | cut -c1-600; wait
