#!/bin/bash
# bash save.sh   puts the finished pieces on the branch film-one, so that they outlive this machine
cd "$(dirname "$0")"; mkdir -p save; cd save
[ -d .git ] || { git init -q -b film-one; git remote add origin https://github.com/Fulgrim92/3d-sbs-vr; git config user.name Claude; git config user.email noreply@anthropic.com; git config core.compression 0; git config http.postBuffer 60000000; }
for f in ../out/p[0-9][0-9][0-9].mp4; do [ -e "$(basename $f)" ] || ln "$f" .; done
git add p*.mp4; git diff --cached --quiet || git commit -qm "One Earth: finished pieces"
for t in 1 2 3 4; do git push -q origin film-one 2>&1 | tail -2; [ "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/film-one | cut -f1)" ] && { echo "SAVED $(git ls-files | wc -l)"; exit 0; }; sleep $((t*4)); done; echo "NOT SAVED"; exit 1
