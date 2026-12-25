#!/bin/bash
# timeline of captions in the EVA and the pages that follow: tools/story.sh <outdir>
. tools/env.sh
LOGF='window.L=[];if(!window.C0){window.C0=G.audio.cap;G.audio.cap=l=>{window.L.push(G.wall.toFixed(1)+" "+(l?l[1]+": "+l[2].slice(0,60):"-"));window.C0(l)};window.T0=G.hud.toast.bind(G.hud);G.hud.toast=(t,s)=>{window.L.push(G.wall.toFixed(1)+" TOAST "+t.slice(0,50));window.T0(t,s)}}'
W=1280 H=720 NEW=1 node tools/live.mjs $1 "-|$LOGF;0" "-|G.startFlight();dbg.at(9);G.auto=true;dbg.sim(60);window.L.push('down '+G.downT.toFixed(1));G.auto=false;0" "a|G.render();0" "-|window.L.splice(0)" \
 "-|dbg.go('eva');0" "-|var E=G.eva;E.mesaOn=true;E.state='pad';E.p.copy(E.lm.localToWorld(new THREE.Vector3(0,.14,-4.22)));E.padT=1;G.audio.stopRadio();window.L.push('t0 '+G.wall.toFixed(1));G.once.use=true;dbg.sim(3.7);window.L.push('boot '+E.st);dbg.sim(9);0" "b|G.render();0" "-|dbg.sim(14);window.L.splice(0).concat(E.state)" \
 "-|E.p.copy(E.lm.localToWorld(new THREE.Vector3(6,0,-8)));E.samples=3;E.flagged=true;E.flag.position.copy(E.lm.localToWorld(new THREE.Vector3(5,0,-9)));for(let i=0;i<3;i++){E.yaw+=.7;dbg.sim(.1);G.render();G.photo()}dbg.sim(60);0" "c|G.render();0" "-|dbg.sim(60);E.exN=2;dbg.sim(6);0" "d|G.render();0" "-|dbg.sim(20);window.L.splice(0)" \
 "-|E.state='plaque';G.hud.plaque(true);G.audio.stopRadio();G.audio.say('plaque');dbg.sim(20);0" "e|G.render();0" "-|G.hud.plaque(false);G.exDone=2;G.debrief();0" "f|0"
