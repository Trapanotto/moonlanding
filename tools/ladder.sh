#!/bin/bash
# the climb down in nine stills: tools/ladder.sh <outdir>
J=("-|dbg.go('eva');G.hud.root.style.display='none';dbg.sim(.5);window.K=(k,s)=>{G.in.k.add(k);const r=dbg.sim(s);G.in.k.delete(k);return [r,G.eva.p.toArray().map(v=>+v.toFixed(2)),G.eva.state]};Object.keys(G.in).join()")
for i in 0 1 2 3 4 5 6 7 8; do J+=("l$i|G.eva.pitch=${P:--.35};K('KeyS',1.2)"); done
timeout 50 node tools/live.mjs $1 "${J[@]}"; cd $1; ffmpeg -v error -y -i l%d.jpg -vf "scale=800:-1,tile=3x3" -frames:v 1 s.jpg
