// reloads the page in the open browser and prints where start-up time goes: WS=<file> node tools/reload.mjs
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const url=(process.env.URL0||'http://localhost:5173/')+(process.env.Q||'?dbg'),b=await puppeteer.connect({browserWSEndpoint:fs.readFileSync(process.env.WS,'utf8'),defaultViewport:null});
let p=(await b.pages()).find(q=>q.url().startsWith(url))||await b.newPage(); await p.setViewport({width:1600,height:900});
p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,600))); p.on('console',m=>{const t=m.text();if(/error|warn/i.test(m.type())&&!/vite|GPU stall|X3595/.test(t))console.log('['+m.type()+']',t.slice(0,1200))});
const t0=Date.now(); const c=await p.createCDPSession(); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval',{interval:4000}); await c.send('Profiler.start');
await p.goto(url,{timeout:170000,waitUntil:'domcontentloaded'}); await p.waitForFunction('window.ready',{timeout:170000}); await p.evaluate('G.loop=()=>{};0');
const {profile:f}=await c.send('Profiler.stop'); const self={},by=new Map(f.nodes.map(n=>[n.id,n])); f.samples.forEach((s,i)=>{const n=by.get(s).callFrame,k=n.functionName+' '+n.url.split('/').pop().split('?')[0]+':'+n.lineNumber; self[k]=(self[k]||0)+f.timeDeltas[i]/1000;});
console.log('load',Date.now()-t0); console.log(Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,v])=>Math.round(v)+' '+k).join('\n')); await b.disconnect();
