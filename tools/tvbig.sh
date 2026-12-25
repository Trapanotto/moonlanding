#!/bin/bash
# the television picture alone, upright, from the ladder to the first walk: tools/tvbig.sh <outdir>
P="var i=0;for(;i<6;i++){dbg.sim(.11);await new Promise(r=>setTimeout(r,70))};0"
J=("-|dbg.go('eva');G.fade=0;G.eva.mesaOn=true;G.eva.s=5;dbg.sim(2.6);G.tv.air=9;G.tv.el.style.cssText='width:1180px;z-index:99;left:0;top:0;opacity:1';0" "a|await 0;$P" "-|G.eva.s=7;G.in.k.add('KeyS');dbg.sim(.4);0" "b|await 0;$P" "-|dbg.sim(2.2);G.in.k.delete('KeyS');0" "c|await 0;$P" "-|G.once.jump=true;dbg.sim(2.4);0" "d|await 0;$P" "-|G.once.use=true;dbg.sim(3.2);0" "e|await 0;$P" "-|dbg.sim(6.5);0" "f|await 0;$P")
timeout 55 node tools/live.mjs $1 "${J[@]}"; cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -i e.jpg -i f.jpg -filter_complex "[0]crop=1180:880:0:0[a];[1]crop=1180:880:0:0[b];[2]crop=1180:880:0:0[c];[3]crop=1180:880:0:0[d];[4]crop=1180:880:0:0[e];[5]crop=1180:880:0:0[f];[a][b][c]hstack=3[x];[d][e][f]hstack=3[y];[x][y]vstack,scale=2000:-1" s.jpg
