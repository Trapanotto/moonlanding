#!/bin/bash
# the instrument panels as the player sees them, then zoomed: tools/panelview.sh <outdir> (fresh page)
timeout 58 node tools/live.mjs $1 "-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);G.hud.root.style.display='none';window.PF||=G.fov;window.PV=(y,p,f)=>{G.fov=()=>window.PF.call(G,f);G.gaze={yaw:y,pitch:p};G.render();G.render()};0" "a|PV(-.35,-.35,62)" "b|PV(-.30,-.22,30)" "c|PV(-.42,-.52,30)" "d|PV(-.95,-.35,34)" "e|PV(-.55,-.85,34)" "-|G.fov=window.PF;0"
cd $1; ffmpeg -v error -y -i b.jpg -i c.jpg -i d.jpg -i e.jpg -filter_complex "xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,scale=2400:-1" s.jpg
