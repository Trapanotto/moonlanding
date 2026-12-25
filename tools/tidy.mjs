// closes left-over pages of other test runs in the headless test browser: node tools/tidy.mjs
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b=await puppeteer.connect({browserWSEndpoint:fs.readFileSync(process.env.WS,'utf8'),defaultViewport:null}); const ps=await b.pages(); let kept=0;
for(const p of ps){ const u=p.url(); if(u.startsWith('http://localhost:4183/?dbg')&&!kept){kept=1;await p.bringToFront();console.log('keep',u);} else {console.log('close',u);await p.close();} } await b.disconnect();
