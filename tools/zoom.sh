#!/bin/bash
# people cropped out of tools/people.sh: tools/zoom.sh <dir>
cd $1; ffmpeg -v error -y -i b.jpg -i d.jpg -i e.jpg -i f.jpg -filter_complex "[0]crop=iw*.42:ih*.98:iw*.31:0,scale=900:-1[a];[1]crop=iw*.42:ih*.98:iw*.31:0,scale=900:-1[b];[2]crop=iw*.25:ih*.58:iw*.5:ih*.4,scale=900:-1[c];[3]crop=iw*.25:ih*.58:iw*.4:0,scale=900:-1[d];[a][b]hstack[x];[c][d]hstack[y];[x][y]vstack" z.jpg
ffmpeg -v error -y -i a.jpg -i c.jpg -filter_complex "[0]crop=iw*.3:ih:iw*.36:0,scale=900:-1[a];[1]crop=iw*.3:ih:iw*.36:0,scale=900:-1[b];[a][b]hstack" y.jpg
