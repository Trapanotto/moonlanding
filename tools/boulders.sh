#!/bin/bash
# boulders from close by: tools/boulders.sh <outdir>
bash tools/out.sh $1 "-|window.at=(x,z,D,a,d)=>{const L=G.eva.lm,c=L.worldToLocal(new THREE.Vector3(x+Math.cos(a)*d,0,z+Math.sin(a)*d)),t=L.worldToLocal(new THREE.Vector3(x,G.W.T.height(x,z)+D*.3,z));return cam(c.x,c.z,t.x,t.y,t.z,.5)};0" "a|at(12.1,-139.2,.8,.9,1.7)" "b|at(12.1,-139.2,.8,3.6,2.0)" "c|at(-23.3,-123.4,1,.4,2.6)" "d|at(-7.9,-86,1.1,0,2.4)" | grep -v ms$
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[x][y]vstack,scale=2200:-1" s.jpg
