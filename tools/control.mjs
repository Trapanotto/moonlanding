// Control for perf.mjs: the same measurement on a page that only clears a canvas. Stalls seen here come from the machine, not from the game.
import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--window-size=1920,1080']});
try{const p=await b.newPage();await p.setViewport({width:1920,height:1080});await p.setContent('<canvas width=1920 height=1080></canvas>');
await p.evaluate(()=>{const g=document.querySelector('canvas').getContext('webgl2');window.r=[];let l=performance.now(),i=0;const f=()=>{g.clearColor((i++%99)/99,0,0,1);g.clear(16384);const t=performance.now();r.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)});
await new Promise(r=>setTimeout(r,1000*(+process.argv[2]||50)));
console.log(await p.evaluate(()=>{const a=r.slice(5).sort((x,y)=>x-y),q=k=>a[a.length*k|0].toFixed(1);return `n ${a.length} med ${q(.5)} p99 ${q(.99)} p99.9 ${q(.999)} max ${a.at(-1).toFixed(1)}; >100ms: ${a.filter(x=>x>100).length}`}));}finally{await b.close()}
