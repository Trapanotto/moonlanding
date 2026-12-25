#!/bin/bash
# autopilot landing, then stills from the replay: tools/film.sh <outdir>
timeout 58 node tools/live.mjs $1 "-|dbg.go('flight');G.auto=1;G.hud.root.style.display='none';window.r=dbg.sim(240,g=>g.F.state==='down'||g.mode==='over',1/30,40);G.auto=0;[r,G.film.touch,G.film.d.length/10,G.film.calls.length]" "-|G.F.engineStop();G.startFilm();G.fade=0;dbg.sim(.3)" "a|dbg.sim(5)" "b|dbg.sim(9)" "c|dbg.sim(9)" "d|dbg.sim(8)" "e|dbg.sim(5)" "f|dbg.sim(2.2)" "g|dbg.sim(2)" "h|dbg.sim(7.6)" "i|dbg.sim(5)" "-|[G.film.t-G.film.touch,G.mode]"
cd $1; ffmpeg -v error -y -i a.jpg -i b.jpg -i c.jpg -i d.jpg -i e.jpg -i f.jpg -i g.jpg -i h.jpg -i i.jpg -filter_complex "[0][1][2]hstack=3[x];[3][4][5]hstack=3[y];[6][7][8]hstack=3[z];[x][y][z]vstack=3,scale=2400:-1" s.jpg
