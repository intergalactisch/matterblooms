#!/bin/bash
# For each name: is there a YouTube channel (404 = none) and a TikTok user (10221 = none)?
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"
for n in "$@"; do
 y=$(curl -s -o /dev/null -m 10 -w '%{http_code}' "https://www.youtube.com/@$n")
 t=$(curl -s -A "$UA" -m 10 "https://www.tiktok.com/@$n" | grep -o '"statusCode":[0-9]*' | head -1 | cut -d: -f2)
 case $y in 404) y=free;; 200) y=taken;; esac
 case $t in 10221) t=free;; 0|10222) t=taken;; esac
 printf '%-20s yt %-6s tt %s\n' $n $y "${t:-?}"
done
