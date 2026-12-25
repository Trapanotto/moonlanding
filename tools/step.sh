#!/bin/bash
# own boots: first step from the pad, then looking down while standing: tools/step.sh <outdir>
timeout 55 node tools/live.mjs $1 "-|dbg.go('eva');G.fade=0;G.eva.mesaOn=true;G.eva.s=9;G.hud.root.style.display='none';dbg.sim(1);G.once.jump=true;dbg.sim(2.5);G.once.use=true;0" "a|dbg.sim(1.6)" "b|dbg.sim(1.2)" "c|dbg.sim(1.4)" "d|dbg.sim(2.5)" "e|dbg.walk();G.eva.pitch=-1.15;dbg.sim(2)" "f|G.eva.yaw+=2.2;G.eva.pitch=-1.35;dbg.sim(2)"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -i e.jpg -i f.jpg -filter_complex "[0][1][2]hstack=3[x];[3][4][5]hstack=3[y];[x][y]vstack,scale=2400:-1" s.jpg
