#!/bin/sh
# sh sheet.sh <folder> <columns>x<rows>   Puts the pictures of a folder on one sheet.
cd "$1" || exit 1; i=0; mkdir -p n; for f in *.jpg; do i=$((i+1)); cp "$f" "n/$(printf %03d $i).jpg"; done
ffmpeg -y -loglevel error -framerate 1 -i n/%03d.jpg -vf "scale=${3:-960}:-1,tile=$2" -frames:v 1 -update 1 "../$(basename "$1").jpg" < /dev/null
