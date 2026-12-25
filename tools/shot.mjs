// usage: node tools/shot.mjs outdir "name|js expression" ...   (needs dev server on 5173)
import puppeteer from 'puppeteer-core';
const [,,out,...jobs]=process.argv; const W=+(process.env.W||1600),H=+(process.env.H||900);
const b=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required',`--window-size=${W},${H}`]});
try{const p=await b.newPage();await p.setViewport({width:W,height:H});
p.on('console',m=>{const t=m.text();if(!/vite|GPU stall|DevTools/.test(t))console.log('['+m.type()+']',t.slice(0,1500))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto((process.env.URL0||'http://localhost:5173/')+(process.env.Q||''),{timeout:60000,waitUntil:'domcontentloaded'});await p.waitForFunction('window.ready',{timeout:50000});
for(const j of jobs){const i=j.indexOf('|');const n=j.slice(0,i),e=j.slice(i+1);const t=Date.now();const r=await p.evaluate(e);console.log(n,JSON.stringify(r),Date.now()-t+'ms');if(n!=='-')await p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92});}
}finally{await b.close()}
