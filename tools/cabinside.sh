#!/bin/bash
# side walls and the equipment beside Aldrin: tools/cabinside.sh <outdir> (fresh page)
timeout 58 node tools/live.mjs $1 "-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);G.hud.root.style.display='none';window.PF||=G.fov;window.PV=(y,p,f)=>{G.fov=()=>window.PF.call(G,f);G.gaze={yaw:y,pitch:p};G.render();G.render()};0" "a|PV(-1.9,-.35,62)" "b|PV(-2.05,-.15,34)" "c|PV(1.2,-.35,50)" "d|PV(-2.25,-.05,26)" "e|PV(1.75,-.42,48)" "-|G.fov=window.PF;0"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,scale=2400:-1" s.jpg
