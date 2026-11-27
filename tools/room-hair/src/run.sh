#!/bin/zsh
n=$1; s=${n%%_*}
[ -f $n.png ] && exit 0
codex exec --skip-git-repo-check --sandbox workspace-write -c approval_policy='"never"' -i ${n}_tpl.png -i ${s}_bald_ref.png - < ${n}_prompt.txt > $n.log 2>&1
