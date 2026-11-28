#!/bin/zsh
# Gera uma folha da cidade: run.sh blocks | venues | cars | houses
n=$1; shift
[ -f $n.png ] && exit 0
codex exec --skip-git-repo-check --sandbox workspace-write -c approval_policy='"never"' -i ref_city.png -i style_room.png "$@" - < ${n}_prompt.txt > $n.log 2>&1
