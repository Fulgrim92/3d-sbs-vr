#!/bin/bash
# film/check.sh NN DIR: numbers and six pictures (DIR/NN.png) of a finished scene
f=$(dirname "$0")/../filmed/skywalk-$1.mp4; mkdir -p "$2"; T=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $f)
ffprobe -v error -show_entries stream=codec_name,codec_tag_string,width,height,level,nb_frames,duration -of compact $f
ffprobe -v error -select_streams v -show_entries packet=size,flags,pts_time -of csv=p=0 $f | awk -F, '{s=int($1); b[s]+=$2*8/1e6; if($3~/K/)k++} END{for(i in b){t+=b[i]; if(b[i]>m)m=b[i]} print "keyframes",k,"Mbit/s: peak",m,"mean",t/length(b)}'
ffmpeg -hide_banner -i $f -vn -af volumedetect,silencedetect=n=-60dB:d=1 -f null - 2>&1 | grep -oE "(mean_vol|max_vol|silence_).*"
i=0; a=(); for p in .04 .2 .4 .6 .8 .97; do ffmpeg -v error -y -ss $(echo "$T*$p" | bc -l) -i $f -frames:v 1 -vf scale=1280:-1 $2/$1-$i.png & a+=(-i $2/$1-$i.png); i=$((i+1)); done; wait
ffmpeg -v error -y "${a[@]}" -filter_complex "xstack=inputs=6:layout=0_0|w0_0|0_h0|w0_h0|0_h0+h1|w0_h0+h1" $2/$1.png
