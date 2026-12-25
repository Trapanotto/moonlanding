#!/bin/bash
# television picture on the ladder, at the first step and afterwards: tools/tv.sh <outdir>
W='await new Promise(r=>setTimeout(r,180));'
P="for(let i=0;i<5;i++){dbg.sim(.12);$W}0"
timeout 58 node tools/live.mjs $1 "-|dbg.go('eva');G.fade=0;G.eva.mesaOn=true;G.eva.s=2;0" "a|$P" "-|G.eva.s=6;dbg.sim(5);0" "b|$P" "-|G.eva.s=9;G.once.jump=true;dbg.sim(2.5);G.once.use=true;dbg.sim(1);0" "c|$P" "-|dbg.sim(3);0" "d|$P" "-|dbg.sim(7);0" "e|$P"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[a][b]vstack,scale=2000:-1" s.jpg
