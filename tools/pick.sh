#!/bin/bash
# what is at a pixel (1600x900): tools/pick.sh "yaw pitch x y" ...
J=("-|dbg.go('flight');dbg.at(60,0,300);dbg.sim(.1);window.pick=(yw,pt,x,y)=>{G.gaze={yaw:yw,pitch:pt};G.render();const R=G.C.root,cam=G.W.nearCam;const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(x/800-1,1-y/450),cam);const o=[];r.intersectObjects([R],true).slice(0,3).forEach(h=>{const l=R?R.worldToLocal(h.point.clone()):h.point;const m=Object.entries(G.C.M||{}).find(e=>e[1]===h.object.material);o.push([m?.[0]||h.object.name||h.object.parent?.name||h.object.type,h.object.geometry.type,h.distance.toFixed(3),l.toArray().map(v=>+v.toFixed(3)).join()])});return o};Object.keys(G).join()")
for a in "$@"; do set -- $a; J+=("-|pick($1,$2,$3,$4)"); done
timeout 50 node tools/live.mjs /tmp/pick "${J[@]}"
