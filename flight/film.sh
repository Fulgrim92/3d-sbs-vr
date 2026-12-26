#!/bin/bash
# Films the flight in pieces of 60 pictures: bash film.sh OUT PIECE...   goes on where it stopped; every piece is finished or not there at all
cd "$(dirname "$0")"; O=$1; shift; mkdir -p "$O"
for p in "$@"; do f=$(printf %s/p%03d.mp4 "$O" "$p"); [ -s "$f" ] && continue; a=$((p*60)); s=$(date +%s)
  set -o pipefail; ./fly $a $((a+60)) -raw 2>>"$O/fly.log" | (head -c $((60*3840*2160*3)); [ "$(head -c 1 | wc -c)" = 0 ] || { echo "piece $p: bytes that do not belong to the pictures" >> "$O/log"; exit 9; }) | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 3840x2160 -r 30 -i - -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -c:v libx265 -preset medium -crf 22 -maxrate 40000k -bufsize 40000k -x265-params "log-level=error:keyint=60:min-keyint=60:scenecut=0:open-gop=0:aq-mode=3:vbv-maxrate=40000:vbv-bufsize=40000:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -tag:v hvc1 -video_track_timescale 15360 "$f.part.mp4" || { echo "piece $p failed" >> "$O/log"; exit 1; }
  n=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$f.part.mp4"); [ "$n" = 60 ] || { echo "piece $p has $n pictures" >> "$O/log"; exit 1; }
  mv "$f.part.mp4" "$f"; echo "$p $(( $(date +%s)-s ))s $(stat -c %s "$f")" >> "$O/log"; done
