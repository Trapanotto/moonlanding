#!/bin/bash
# boots of the second man after a real walk, from close by: tools/boots.sh <outdir> (fresh page)
bash tools/out.sh $1 "-|var E=G.eva;E.said.add('ald_hatch');E.dist=20;for(let i=0;i<700;i++){dbg.sim(.1);if(E.buzz.state!=='ladder'&&E.buzz.state!=='hidden'&&!E.buzz.moving&&E.bt>8)break}G.render();[E.buzz.state,E.bt,E.buzz.x,E.buzz.z]" "-|window.FM||=G.fov;window.BC=(d,h,a,f)=>{const B=E.buzz,l=E.lm.worldToLocal(new THREE.Vector3(B.x,0,B.z)),y=B.yaw-E.lm.rotation.y+a;G.fov=()=>window.FM.call(G,f);cam(l.x-Math.sin(y)*d,l.z-Math.cos(y)*d,l.x,h,l.z,1);G.eva.own.mesh.visible=false};0" "a|BC(1.6,.12,.5,34)" "b|BC(1.6,.12,2.2,34)" "c|BC(3.2,.8,-.7,40)" "-|G.fov=window.FM;0"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -filter_complex "vstack=3,scale=1200:-1" s.jpg
