// Plays the landing in real time with real key presses. usage: node tools/play.mjs outdir [q]
import puppeteer from 'puppeteer-core';
const out=process.argv[2],q=process.argv[3]||'hoch';
const b=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--autoplay-policy=no-user-gesture-required','--window-size=1920,1080']});
try{const p=await b.newPage();await p.setViewport({width:1920,height:1080});p.on('console',m=>{const t=m.text();if(!/vite|GPU stall|DevTools/.test(t))console.log('['+m.type()+']',t.slice(0,300))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto((process.env.URL0||'http://localhost:5173/')+'?live&q='+q,{waitUntil:'domcontentloaded',timeout:60000});await p.waitForFunction('window.ready',{timeout:60000});
await p.evaluate(()=>{window.fr=[];let l=performance.now();const f=t=>{fr.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)});
await new Promise(r=>setTimeout(r,1500));await p.click('#m-go');await new Promise(r=>setTimeout(r,2500));await p.evaluate(()=>{fr.length=0});
const held=new Set();const hold=async(k,on)=>{if(on&&!held.has(k)){held.add(k);await p.keyboard.down(k)}else if(!on&&held.has(k)){held.delete(k);await p.keyboard.up(k)}};
const T0=Date.now();let shots=[25,55,80],caps=new Set(),coach=new Set(),last;while(Date.now()-T0<150000){const s=await p.evaluate(()=>({...dbg.fl(),rod:G.F.rod,cap:G.hud.cap.classList.contains('on')?G.hud.cap.textContent:'',co:G.hud.coach.classList.contains('on')?G.hud.coach.textContent:'',mode:G.mode,ctx:G.audio.ctx?.state}));last=s;if(s.cap)caps.add(Math.round(s.t)+'s '+Math.round(s.alt)+'m '+s.cap);if(s.co)coach.add(Math.round(s.t)+'s '+s.co);
 if(s.st!=='fly')break;
 await hold('KeyW',s.z>110&&s.fwd<14);await hold('KeyS',s.z<60&&s.fwd>7);
 const want=s.alt>60?(s.z<95?-2.2:-1.2):s.alt>25?-1.6:s.alt>10?-1:-.6;const n=Math.round((want-s.rod)/.3048);if(n)await p.keyboard.press(n>0?'KeyR':'KeyF');
 if(s.st==='fly'&&(await p.evaluate(()=>G.F.contact)))await p.keyboard.press('Space');
 if(shots.length&&(Date.now()-T0)/1000>shots[0])await p.screenshot({path:`${out}/p${shots.shift()}.jpg`,type:'jpeg',quality:90});
 await new Promise(r=>setTimeout(r,120));}
await new Promise(r=>setTimeout(r,9000));const f=await p.evaluate(()=>{const a=fr.slice().sort((x,y)=>x-y);return{n:a.length,med:a[a.length>>1],p95:a[a.length*.95|0],p99:a[a.length*.99|0],max:a.at(-1),scale:G.W.q.scale,stats:G.F.stats,st:G.F.state,mode:G.mode}});await p.screenshot({path:`${out}/pend.jpg`,type:'jpeg',quality:90});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),st=()=>p.evaluate(()=>G.mode==='eva'?G.eva.state+' '+G.eva.s:G.mode+' '+G.F.state),snap=n=>p.screenshot({path:out+'/'+n+'.jpg',type:'jpeg',quality:90}),tr=[];await p.evaluate(()=>{fr.length=0});
await p.keyboard.press('KeyE');await wait(9000);tr.push(await st());await p.keyboard.press('KeyE');await wait(5000);
await p.keyboard.down('KeyS');for(let i=0;i<60&&(await st())!=='ladder 8';i++)await wait(400);await wait(1500);await p.keyboard.up('KeyS');tr.push(await st());await snap('e1');
await p.keyboard.press('Space');await wait(3500);tr.push(await st());for(let i=0;i<4&&!/^walk/.test(await st());i++){await p.keyboard.press('KeyE');await p.keyboard.down('KeyS');await wait(3000);await p.keyboard.up('KeyS');}await snap('e2');for(let i=0;i<30&&!/^walk/.test(await st());i++)await wait(700);tr.push(await st());
await p.keyboard.down('KeyW');await p.keyboard.down('ShiftLeft');await wait(4000);await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');await p.keyboard.press('Digit1');await wait(700);await p.keyboard.press('KeyE');await wait(4500);await snap('e3');tr.push('proben '+await p.evaluate(()=>G.eva.samples));
console.log(tr.join(' | '));console.log('EVA',JSON.stringify(await p.evaluate(()=>{const a=fr.slice().sort((x,y)=>x-y);return{n:a.length,med:a[a.length>>1],p99:a[a.length*.99|0],max:a.at(-1)}})));
console.log(JSON.stringify(last));console.log(JSON.stringify(f,null,0));console.log([...caps].join('\n'));console.log('--');console.log([...coach].join('\n'));
}finally{await b.close()}
