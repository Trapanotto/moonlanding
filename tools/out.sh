#!/bin/bash
# outside views on the persistent browser: tools/out.sh <outdir> "name|js" ...   (cam(x,z, tx,ty,tz) = stand there and look there, lander coordinates)
O=$1; shift
timeout 55 node tools/live.mjs $O "-|dbg.go('eva');dbg.walk();G.hud.root.style.display='none';window.cam=(x,z,tx,ty,tz,s=.7)=>{const E=G.eva,V=(a,b,c)=>new THREE.Vector3(a,b,c);E.state='walk';E.p.copy(E.lm.localToWorld(V(x,0,z)));E.p.y=E.ground(E.p.x,E.p.z);const e=E.p.clone();e.y+=1.62;const t=E.lm.localToWorld(V(tx,ty,tz)).sub(e);E.yaw=Math.atan2(-t.x,-t.z);E.pitch=Math.atan2(t.y,Math.hypot(t.x,t.z));E.v.set(0,0,0);const r=dbg.sim(s);G.exp=G.W.post.u.exposure.value;return r};0" "$@"
