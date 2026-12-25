#!/bin/bash
# the defects found by the robustness review, one check each: tools/bugs.sh <outdir>
timeout 100 node tools/live.mjs $1 \
"-|dbg.go('eva');dbg.sim(1);var E=G.eva;E.state='walk';E.select(3);dbg.sim(1);var a=E.flag.visible;E.select(3);dbg.sim(.5);['flag held/put away',a,E.flag.visible,E.tool]" \
"-|dbg.go('flight');dbg.at(1.5);var F=G.F;F.contact=true;F.engine=true;F.v.y=2;F.rod=2;dbg.sim(3);['contact after climb',F.contact,F.state,+F.alt.toFixed(1)]" \
"-|dbg.go('flight');G.wantPause=true;G.startFlight();dbg.sim(1);['paused on restart',!!G.paused]" \
"-|dbg.go('flight');dbg.at(1.2);G.F.v.y=-9;dbg.sim(6);var P=k=>({mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===k,value:0}))}),old=navigator.getGamepads;navigator.getGamepads=()=>[P(-1)];dbg.sim(.1);var m0=G.mode,s0=G.F.state;G.events();navigator.getGamepads=()=>[P(0)];G.events();navigator.getGamepads=()=>[P(-1)];G.events();dbg.sim(2.5);var o=['pad on crash panel',m0,s0,'->',G.mode,G.F.state,!!G.paused];navigator.getGamepads=old;o"
