#!/bin/bash
# a beginner who does nothing but follow the coach line, reaction .5 s: tools/coach.sh <outdir>
. tools/env.sh
PRE=${PRE:-0}
J='var K=G.in.k,c="",lp=0,t=0,due=[],log=[];G.startFlight();G.fadeTo=0;PREJS;K.clear();var RT=(R);while(G.F.state!=="down"&&G.F.state!=="crash"&&t<200){dbg.sim(.1);t+=.1;var s=G.hud.coach.classList.contains("on")?G.hud.coach.textContent:"";due.push(s);var o=due.length>RT*10?due.shift():"";for(const k of ["W","A","S","D"]){const h=new RegExp("\\b"+k+" (halten|antippen)").test(o);h?K.add("Key"+k):K.delete("Key"+k)}if(t-lp>.7){const n=/R drücken/.test(o)?1:/F drücken/.test(o)?-1:0;if(n){G.F.click(n);lp=t}}if(/LEERTASTE/.test(o))G.F.engineStop();if(s!==c){c=s;log.push(t.toFixed(0)+" h"+G.F.alt.toFixed(0)+" z"+G.F.p.z.toFixed(0)+" v"+G.F.fwd.toFixed(1)+" "+s)}}K.clear();({st:G.F.state,s:G.F.stats,n:log.length,log:log})'
J=${J/PREJS/$PRE}
node tools/live.mjs $1 "-|${J//(R)/(${RT:-.5})}" | sed "s/\",\"/\n/g"
