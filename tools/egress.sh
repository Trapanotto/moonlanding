#!/bin/bash
# the second man backs out of the hatch and climbs down, seen from the ground: tools/egress.sh <outdir>
J=("-|dbg.go('eva');dbg.walk();G.hud.root.style.display='none';dbg.sim(.3);var B=G.eva.buzz;B.start(G.eva.lm);window.cl=(p,t,f)=>{const c=G.W.cam,L=G.eva.lm;c.position.copy(L.localToWorld(new THREE.Vector3(...p)));c.lookAt(L.localToWorld(new THREE.Vector3(...t)));c.fov=f;c.updateProjectionMatrix();c.updateMatrixWorld();G.W.post.u.exposure.value=1.6;G.W.frame({height:5,budget:0,near:false,time:1});return [B.state,B.sub,+B.T.toFixed(2)]};window.st=n=>{for(let i=0;i<n*30;i++)B.update(1/30,G.eva.bctx)};0")
i=0; for t in 1.5 2 2 1.5 1.5 1.5 1.5 2; do i=$((i+1)); J+=("e$i|st($t);cl([1.9,3.7,-5.0],[0,3.3,-2.6],40)"); done
timeout 55 node tools/live.mjs $1 "${J[@]}"; cd $1; ffmpeg -v error -y -i e%d.jpg -vf "crop=iw*.55:ih:iw*.22:0,scale=640:-1,tile=4x2" -frames:v 1 s.jpg
