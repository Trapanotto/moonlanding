#!/bin/bash
# the twelve cabin spots the review named, two sheets: tools/cabdef.sh <outdir>
J=("-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);G.hud.root.style.display='none'"); i=0
for v in "0 -.45" "0 .5" "1.3 -.6" "-2.1 -.7" "0 -.9" "-1.2 0" "0 -1.25" "0 .9" ".7 -.2" "-2.1 .6" "1.7 .6" "-1.7 0"; do set -- "$1" $v; J+=("v$(printf %02d $i)|G.gaze={yaw:$2,pitch:$3};G.render();G.render()"); i=$((i+1)); [ -z "$O" ] && O=$1; done
timeout 58 node tools/live.mjs $O "${J[@]}"; cd $O; ffmpeg -v error -y -i v%02d.jpg -vf "scale=1000:-1,tile=2x3" d%d.jpg
