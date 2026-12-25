#!/bin/bash
# salute, walk and own boots at the first step: tools/pose.sh <outdir>
J=("-|window.BZ=(x,z,yaw)=>{const w=G.eva.lm.localToWorld(new THREE.Vector3(x,0,z));G.eva.buzz.place(w.x,w.z,yaw,G.eva.bctx)};0" "a|BZ(-5,-12,-2.6);G.eva.buzz.want='salute';cam(-3.6,-13.9,-5,1.05,-12,2.5)" "-|G.eva.buzz.want=null;BZ(-5,-12,-1.57);G.eva.buzz.near=false;G.eva.buzz.route=[{x:G.eva.buzz.x+30,z:G.eva.buzz.z,wait:9}];cam(-3,-17,-5,1.0,-12,.1)")
for i in 1 2 3 4 5 6 7 8; do J+=("w$i|$([ $i = 1 ] && echo 'dbg.sim(2.2);')var b=G.eva.buzz;G.eva.yaw=Math.atan2(-(b.x-G.eva.p.x),-(b.z-G.eva.p.z));dbg.sim(.14);[b.state,+b.v.toFixed(2)]"); done
bash tools/out.sh $1 "${J[@]}"; cd $1; ffmpeg -v error -y -i w%d.jpg -vf "crop=iw*.4:ih*.8:iw*.3:ih*.15,scale=520:-1,tile=4x2" -frames:v 1 w.jpg
