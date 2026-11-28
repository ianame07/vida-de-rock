#!/bin/zsh
# Gera o fundo de um local visto por dentro: run.sh academia | lanchonete | skate | show
n=$1; shift
[ -f $n.png ] && exit 0
codex exec --skip-git-repo-check --sandbox workspace-write -c approval_policy='"never"' -i style_room.png "$@" - < ${n}_prompt.txt > $n.log 2>&1
