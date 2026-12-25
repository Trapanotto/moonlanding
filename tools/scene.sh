#!/bin/bash
# ground, sun, foil, flag, boulder: tools/scene.sh <outdir>
bash tools/out.sh $1 "a|cam(12,4,0,1.8,0,4)" "b|cam(-9,-16,1,2.5,0,4)" "c|cam(-3.2,-7.5,0,1.3,-1)" "d|cam(20,-14,5,0,-30)" "e|window.U=(x,z)=>{const E=G.eva,w=E.lm.localToWorld(new THREE.Vector3(x,0,z));E.flag.visible=true;E.flagged=true;E.unfurl(1);E.flag.position.set(w.x,E.ground(w.x,w.z)-.2,w.z);E.flag.rotation.set(.015,E.lm.rotation.y+.5,.02);E._flagShadow()};U(-5,-9);cam(-4.2,-12.4,-4.3,1.4,-9)" "f|cam(-7,-7.4,-4.3,1.4,-9)"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -i e.jpg -i f.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[4][5]hstack[z];[x][y][z]vstack=3,scale=2400:-1" s.jpg
