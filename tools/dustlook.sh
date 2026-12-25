#!/bin/bash
# dust and terrain from the window at several heights: tools/dustlook.sh <outdir>
timeout 80 node tools/live.mjs $1 "-|dbg.go('flight');G.hud.root.style.display='none';window.XX=${X:-0};window.ZZ=${Z:-0};window.FV=0;window.HH=h=>{dbg.at(h,XX,ZZ);dbg.sim(1.2);G.gaze={yaw:.12,pitch:-.42};G.render();G.render();return [G.F.alt,G.F.state]};0" "a|HH(90)" "b|HH(35)" "c|HH(14)" "d|HH(6)" "e|dbg.sim(.1);G.render();0"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[x][y]vstack,scale=2400:-1" s.jpg
