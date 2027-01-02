#!/bin/bash
# film.sh <name> [wide]: renders films/<name>/<name>.mjs into films/out/ at 30 pictures a second (bloei in six parts at once at its own rate), or films/<name>/*/<name>.rs, which goes from one moment to the next, in one go; puts music/<name>.flac under it when it is there,
# and leaves <name>.upload.mp4 (sharp, for the channels) and <name>.small.mp4 (about 23 MB, for looking).
set -eu
cd "$(dirname "$0")/.."; n=$1; f=films/$n/$n.mjs; w=${2:-1080}; export FFMPEG=${FFMPEG:-ffmpeg}; mkdir -p films/out; o=films/out/$n
if [ ! -f $f ]; then parts=0; ls films/$n/*/$n.rs >/dev/null; rustc --edition 2021 -O -C target-cpu=native films/$n/*/$n.rs -o $o.bin; nice -n 8 $o.bin $o-0.mp4 $w; rm $o.bin
elif grep -q 'lib/draw.mjs' $f; then parts=0; RATE=30 nice -n 8 node $f $o-0.mp4 $w
else parts='0 1 2 3 4 5'; t=$(TELL=only node $f x | sed 's/.*frames"://; s/}//'); pids=()
for k in 0 1 2 3 4 5; do nice -n 8 node $f $o-$k.mp4 $w $((k*t/6)) $(((k+1)*t/6)) & pids+=($!); done
for p in "${pids[@]}"; do wait $p; done; fi
for k in $parts; do echo "file '$n-$k.mp4'"; done > $o.txt
sound=(); [ -f music/$n.flac ] && sound=(-i music/$n.flac -map 0:v -map 1:a -c:a aac -shortest)
[ -f music/$n.flac ] || echo "no music/$n.flac: this film is silent" >&2
colour=(-vf setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart)
nice $FFMPEG -y -v error -f concat -i $o.txt "${sound[@]}" -b:a 320k -c:v libx264 -crf 14 -maxrate 20M -bufsize 40M -aq-mode 3 -preset medium -threads 3 "${colour[@]}" $o.upload.part.mp4 & a=$!
nice $FFMPEG -y -v error -f concat -i $o.txt "${sound[@]}" -b:a 192k -c:v libx264 -crf 18 -maxrate 2650k -bufsize 5M -aq-mode 3 -preset fast -threads 3 "${colour[@]}" $o.small.part.mp4 & b=$!
wait $a; wait $b
for f in upload small; do mv $o.$f.part.mp4 $o.$f.mp4; done # only whole films get the name the page shows
rm $o-?.mp4 $o.txt
