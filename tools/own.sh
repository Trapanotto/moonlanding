#!/bin/bash
# what the player sees of himself: tools/own.sh <outdir>
bash tools/out.sh $1 "a|cam(-5,-14,-5,-3,-12,1);G.eva.pitch=-1.35;dbg.sim(.1)" "b|G.eva.pitch=-.95;dbg.sim(.1)" "c|G.eva.yaw+=2.6;G.eva.pitch=-1.1;dbg.sim(1.5)" "d|G.eva.yaw+=1.2;G.eva.pitch=-.62;dbg.sim(1.5)" "-|G.eva.pitch=0;G.eva.own.tris"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[x][y]vstack,scale=2400:-1" s.jpg
