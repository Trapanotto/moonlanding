#!/bin/bash
# the player in the second man's visor: tools/mirror.sh <outdir> (fresh page)
bash tools/out.sh $1 "-|window.BZ=(x,z,yaw)=>{const w=G.eva.lm.localToWorld(new THREE.Vector3(x,0,z));G.eva.buzz.place(w.x,w.z,yaw,G.eva.bctx);G.eva.buzz.near=false};0" "m|BZ(-5,-12,2.4);cam(-6.2,-10.4,-5,1.62,-12,1);0" "-|window.FM||=G.fov;G.fov=f=>window.FM.call(G,9);0" "n|cam(-6.2,-10.4,-5,2.02,-12,1);0" "-|G.fov=window.FM;0"
