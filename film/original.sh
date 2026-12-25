#!/bin/bash
# film/original.sh NN START DIR: original (left) and finished film (right), 2 s into the piece that starts at frame START -> DIR/cmp-NN.png
cd "$(dirname "$0")/../filmed"; V="crop=700:700:${4:-600}:${5:-600}"
ffmpeg -v error -y -ss $((10#$2/30+2)) -i skywalk-$1.mp4 -frames:v 1 -vf $V $3/a$1.png & ffmpeg -v error -y -ss 2 -i parts/$1-$2.mp4 -frames:v 1 -vf $V $3/b$1.png & wait
ffmpeg -v error -y -i $3/b$1.png -i $3/a$1.png -filter_complex hstack $3/cmp-$1.png
