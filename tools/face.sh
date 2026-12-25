#!/bin/bash
# the other man's face in the cabin, as seen from the commander's place: tools/face.sh <outdir>
timeout 50 node tools/live.mjs $1 "-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);G.hud.root.style.display='none';window.F0||=G.fov;window.FV=0;G.fov=f=>window.F0.call(G,window.FV||f);window.tele=(y,p,f)=>{window.FV=f;G.gaze={yaw:y,pitch:p};G.render();G.render();return 0};0" "a|tele(-1.50,.0,13)" "b|tele(-1.45,-.05,30)" "c|var hh=G.C.buzzHead;hh.rotation.y=.95;hh.updateMatrixWorld();tele(-1.50,.0,13)" "-|FV=0;0"
cd $1; ffmpeg -v error -y -i a.jpg -i c.jpg -filter_complex "[0]crop=1000:900:500:0[a];[1]crop=1000:900:500:0[b];[a][b]hstack" s.jpg
