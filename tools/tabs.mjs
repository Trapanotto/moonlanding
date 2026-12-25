// lists the tabs of the test browser and closes those whose address contains argv[2]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const b=await puppeteer.connect({browserWSEndpoint:fs.readFileSync(process.env.WS,'utf8'),defaultViewport:null}); for(const p of await b.pages()){ const u=p.url(); console.log(u); if(process.argv[2]&&u.includes(process.argv[2])) await p.close(); } await b.disconnect();
