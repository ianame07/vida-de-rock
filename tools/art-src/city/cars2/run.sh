#!/bin/zsh
# Gera uma folha de carros: run.sh side | down | up  (as duas últimas usam side.png como referência)
n=$1; shift
[ -f $n.png ] && exit 0
codex exec --skip-git-repo-check --sandbox workspace-write -c approval_policy='"never"' -i tpl.png "$@" - < ${n}_prompt.txt > $n.log 2>&1
