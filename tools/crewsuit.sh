#!/bin/bash
# the other man's suit in the cabin from close by: tools/crewsuit.sh <outdir>
timeout 50 node tools/live.mjs $1 "-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);G.hud.root.style.display='none';window.F0||=G.fov;window.FV=0;G.fov=f=>window.F0.call(G,window.FV||f);window.tele=(y,p,f)=>{window.FV=f;G.gaze={yaw:y,pitch:p};G.render();G.render();return 0};0" "a|tele(-1.50,-.42,32)" "b|tele(-1.2,-.62,32)" "-|FV=0;0"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -filter_complex vstack s.jpg
