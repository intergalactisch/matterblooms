#!/bin/bash
# The channel page, alive: nine works at once, newest at the top left.
cd "$(dirname "$0")/../films"; mkdir -p out; export FFMPEG=${FFMPEG:-ffmpeg}; export LONG=16 RATE=20; L="planeet varen kwal vlinder veer inkt lint schelp bloem"
echo $L | tr ' ' '\n' | xargs -P 5 -I{} nice -n 8 node ../tools/serie.mjs {} out/k_{}.mp4 540
f=""; i=0; in=""; for a in $L; do in="$in -i out/k_$a.mp4"; f="$f[$i]crop=540:720:0:120,setsar=1[t$i];"; i=$((i+1)); done
nice $FFMPEG -y -loglevel error $in -filter_complex "$f[t0][t1][t2]hstack=3[a];[t3][t4][t5]hstack=3[b];[t6][t7][t8]hstack=3[c];[a][b][c]vstack=3" -c:v libx264 -crf 15 -threads 4 -movflags +faststart out/channel.mp4
nice $FFMPEG -y -loglevel error -i out/channel.mp4 -vf "fps=20,scale=900:-1:flags=lanczos" -c:v libwebp_anim -quality 76 -compression_level 2 -loop 0 out/channel.webp
rm out/k_*.mp4
