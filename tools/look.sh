#!/bin/bash
# the second man in sunlight, against the sun and from behind, normal play view: tools/look.sh <outdir>
bash tools/out.sh $1 "-|window.BZ=(x,z,yaw)=>{const w=G.eva.lm.localToWorld(new THREE.Vector3(x,0,z));G.eva.buzz.place(w.x,w.z,yaw,G.eva.bctx);G.eva.buzz.near=false};0" "a|BZ(-5,-12,-2.6);cam(-3.0,-14.4,-5,1.0,-12)" "b|cam(-7.3,-12.6,-5,1.0,-12)" "c|BZ(-5,-12,1.2);cam(-5.2,-14.6,-5,1.0,-12)" "d|BZ(-5,-12,2.6);cam(-3.4,-9.9,-5,1.0,-12)"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -filter_complex "[0]crop=iw*.42:ih:iw*.29:0[a];[1]crop=iw*.42:ih:iw*.29:0[b];[2]crop=iw*.42:ih:iw*.29:0[c];[3]crop=iw*.42:ih:iw*.29:0[d];[a][b][c][d]hstack=4,scale=2560:-1" s.jpg
