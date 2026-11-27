#!/bin/zsh
# Gera uma folha de peças: run_items.sh m 3
s=$1; n=$2
[ -f ${s}_items${n}.png ] && exit 0
codex exec --skip-git-repo-check --sandbox workspace-write -c approval_policy='"never"' -i ${s}_tpl_items.png -i ${s}_ref.png - < ${s}_prompt_items${n}.txt > ${s}_items${n}.log 2>&1
