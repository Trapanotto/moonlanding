// like shot.mjs, but in the open browser: WS=<file> [NEW=1] node tools/live.mjs outdir "name|js" ...
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const [,,out,...jobs]=process.argv,W=+(process.env.W||1600),H=+(process.env.H||900),url=(process.env.URL0||'http://localhost:4183/')+(process.env.Q||'?dbg');
const b=await puppeteer.connect({browserWSEndpoint:fs.readFileSync(process.env.WS,'utf8'),defaultViewport:null});
let p=(await b.pages()).find(q=>q.url().startsWith(url)); const fresh=!p||process.env.NEW;
if(!p){p=await b.newPage();} await p.setViewport({width:W,height:H}); fs.mkdirSync(out,{recursive:true});
p.on('console',m=>{const t=m.text();if(!/vite|GPU stall|DevTools|X3595/.test(t))console.log('['+m.type()+']',t.slice(0,1500))});p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,600)));
const t0=Date.now(); if(fresh)await p.goto(url,{timeout:55000,waitUntil:'domcontentloaded'}); await p.waitForFunction('window.ready',{timeout:50000}); if(fresh){await p.evaluate('G.loop=()=>{};0');console.log('load',Date.now()-t0);}
for(const j of jobs){const i=j.indexOf('|'),n=j.slice(0,i),e=j.slice(i+1),t=Date.now();const r=await p.evaluate(/await /.test(e)||/^await/.test(e)?`(async()=>{${e.replace(/;([^;]*)$/,";return $1")}})()`:e);if(r!==undefined||n==='-')console.log(n,JSON.stringify(r)??'',Date.now()-t+'ms');if(n!=='-')await p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92});}
await b.disconnect();
