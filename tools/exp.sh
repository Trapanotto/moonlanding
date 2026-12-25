#!/bin/bash
# carrying and setting up the experiments: tools/exp.sh <outdir>
bash tools/out.sh $1 "a|E=G.eva;cam(2.6,2.6,1.6,2,1.4);G.once.use=true;dbg.sim(.4);E.pitch=-.35;dbg.sim(.3);[E.carry,E.ex.psep.visible]" "b|cam(7,-13,2,1,-12);E.yaw=1.4;E.pitch=-.25;dbg.sim(.5);G.once.use=true;dbg.sim(3);E.exN" "c|dbg.sim(6);E.pitch=-.45;dbg.sim(.2);[E.exN,E.carry]" "d|cam(7,-16.5,2,.3,-16);G.once.use=true;dbg.sim(8);E.exN" "e|E.dist=10;dbg.sim(25);cam(-3,-9,0,2,-3,.2);[E.buzz.state,E.buzz.x,E.buzz.z]"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -i e.jpg -i e.jpg -filter_complex "[0][1][2]hstack=3[x];[3][4][5]hstack=3[y];[x][y]vstack,scale=2400:-1" s.jpg
