#!/bin/bash
# film/keep.sh PATTERN: keeps the film queue running and returns when a new line with PATTERN (or a failure) is in the log, or after 115 minutes
cd "$(dirname "$0")/.."; touch filmed/log.txt; n=$(wc -l < filmed/log.txt); e=$((SECONDS+6900)); again=0
while [ $SECONDS -lt $e ]; do
  if ! pgrep -f "film/queue.py" > /dev/null; then tail -n 1 filmed/log.txt | grep -q "END$" && break; again=$((again+1)); [ $again -gt 5 ] && { echo "queue keeps stopping"; break; }; echo "$(date +%H:%M) starting the queue"; rm -f filmed/parts/*.tmp.mp4; setsid nohup python3 film/queue.py $PWD/filmed/film-page.html $PWD/filmed 4 >> filmed/queue.out 2>&1 < /dev/null & fi
  tail -n +$((n+1)) filmed/log.txt | grep -q "$1\|FAILED" && break
  [ "$(free -m | awk 'NR==2{print $7}')" -lt 1500 ] && { echo "memory low"; break; }; [ "$(df -m --output=avail . | tail -1)" -lt 4000 ] && { echo "disk low"; break; }
  sleep 15
done
date; tail -n +$((n+1)) filmed/log.txt; cat filmed/queue.out; ls -l filmed/*.mp4 2>/dev/null; df -h . | tail -1; free -m | sed -n 2p
