#!/bin/bash
# film.sh <name> [wide]: renders <name>.mjs in six parts at once into out/, puts ../music/<name>.flac under it when it is there,
# and leaves <name>.upload.mp4 (sharp, for the channels) and <name>.small.mp4 (about 23 MB, for looking).
set -eu
cd "$(dirname "$0")"; n=$1; w=${2:-1080}; export FFMPEG=${FFMPEG:-ffmpeg}; mkdir -p out; o=out/$n
t=$(TELL=only node $n.mjs x | sed 's/.*frames"://; s/}//'); pids=()
for k in 0 1 2 3 4 5; do nice -n 8 node $n.mjs $o-$k.mp4 $w $((k*t/6)) $(((k+1)*t/6)) & pids+=($!); done
for p in "${pids[@]}"; do wait $p; done
for k in 0 1 2 3 4 5; do echo "file '$n-$k.mp4'"; done > $o.txt
sound=(); [ -f ../music/$n.flac ] && sound=(-i ../music/$n.flac -map 0:v -map 1:a -c:a aac -shortest)
colour=(-color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart)
nice $FFMPEG -y -v error -f concat -i $o.txt "${sound[@]}" -b:a 320k -c:v libx264 -crf 14 -maxrate 20M -bufsize 40M -aq-mode 3 -preset medium -threads 3 "${colour[@]}" $o.upload.mp4 & a=$!
nice $FFMPEG -y -v error -f concat -i $o.txt "${sound[@]}" -b:a 192k -c:v libx264 -crf 18 -maxrate 2650k -bufsize 5M -aq-mode 3 -preset fast -threads 3 "${colour[@]}" $o.small.mp4 & b=$!
wait $a; wait $b
rm $o-?.mp4 $o.txt
