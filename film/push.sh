#!/bin/bash
# push.sh PIECES BRANCH: puts the pieces on a branch of their own, a few at a time, so that a broken connection costs little. Can be started again.
set -e; export GIT_NO_LAZY_FETCH=1; U=$(git -C "$(dirname "$(readlink -f "$0")")" remote get-url origin 2>/dev/null || echo https://github.com/Fulgrim92/3d-sbs-vr); cd "$1"
[ -d .git ] || { git init -q -b "$2"; git remote add origin "$U"; git config user.name Claude; git config user.email noreply@anthropic.com; git config core.compression 0; git config http.postBuffer 60000000; }
for f in *.[0-9][0-9][0-9]; do [ "$(git hash-object "$f")" = "$(git rev-parse -q --verify "HEAD:$f" 2>/dev/null)" ] && continue; git add "$f"; git update-ref HEAD "$(git commit-tree "$(git write-tree --missing-ok)" $(git rev-parse -q --verify HEAD | sed "s/^/-p /") -m "$f")"; for t in 1 2 3 4; do git push -q origin "$2" 2>&1 | tail -2 && [ "$(git rev-parse HEAD)" = "$(git ls-remote origin "refs/heads/$2" | cut -f1)" ] && break; echo "again $f"; sleep $((t * 4)); done; echo "$f"; done
# "git commit" would fetch every old film again in a copy without contents, so the commit is made by hand
# all there = the branch on the server is ours, and every piece in it has exactly the content of the file here (a film made again keeps its piece names)
for f in *.[0-9][0-9][0-9]; do [ "$(git hash-object "$f")" = "$(git rev-parse -q --verify "HEAD:$f")" ] || { echo "WRONG $f"; exit 1; }; done
[ "$(git rev-parse HEAD)" = "$(git ls-remote origin "refs/heads/$2" | cut -f1)" ] && echo ALL_THERE
