#!/bin/bash
# the second man from close by, sun at the side and behind the viewer: tools/fig.sh <outdir>
bash tools/out.sh $1 "-|window.BZ=(x,z,yaw)=>{const w=G.eva.lm.localToWorld(new THREE.Vector3(x,0,z));G.eva.buzz.place(w.x,w.z,yaw,G.eva.bctx);G.eva.buzz.near=false;G.eva.own.mesh.visible=false};0" "a|BZ(-5,-12,2.4);cam(-3.4,-9.9,-5,1.0,-12)" "b|BZ(-5,-12,-.6);cam(-3.6,-9.6,-5,1.0,-12)" "c|BZ(-5,-12,1.0);cam(-3.2,-13.6,-5,1.0,-12)" "d|BZ(-5,-12,-2.6);cam(-3.6,-13.4,-5,1.35,-12)"
cd $1; for i in a b c d; do ffmpeg -v error -y -i $i.jpg -vf "crop=iw*.40:ih:iw*.30:0" _$i.jpg; done; ffmpeg -v error -y -i _a.jpg -i _b.jpg -i _c.jpg -i _d.jpg -filter_complex "hstack=4,scale=2560:-1" s.jpg
