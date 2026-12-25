#!/bin/bash
# ground in the middle distance beside a photograph: tools/ground.sh <outdir>
bash tools/out.sh $1 "a|cam(-9,-13,-20,.3,-24)" "b|cam(-9,-13,-22,.6,-4)" "c|cam(-9,-13,4,.4,-30)"
cd $1; ffmpeg -v error -y -i ../../ref/AS11-40-5874HR.jpg -vf scale=1400:-1,crop=1400:787:0:300 r.jpg; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i r.jpg -filter_complex "[0]scale=1200:675[a];[1]scale=1200:675[b];[2]scale=1200:675[c];[3]scale=1200:675[d];[a][b]hstack[x];[c][d]hstack[y];[x][y]vstack" s.jpg
