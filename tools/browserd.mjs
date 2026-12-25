// keeps one headless browser open for tools/live.mjs: node tools/browserd.mjs <profile dir> <ws file>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const [,,dir,ws]=process.argv;
const b=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,userDataDir:dir,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--window-size=1600,900']});
fs.writeFileSync(ws,b.wsEndpoint()); console.log('ready',b.wsEndpoint()); b.on('disconnected',()=>process.exit()); setTimeout(()=>b.close(),7.6*3600e3);
