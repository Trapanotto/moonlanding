// Is src/figures.bin up to date with the code that makes the figures? Runs before every build.
import fs from 'node:fs'; import crypto from 'node:crypto'; import { pathToFileURL } from 'node:url';
export const sourceHash=()=>{const h=crypto.createHash('sha1');for(const f of ['src/sdf.js','src/cloth.js','src/folds.bin'])h.update(f.endsWith('.js')?fs.readFileSync(f,'utf8').replace(/\r/g,''):fs.readFileSync(f));return h.digest('hex')};
if(import.meta.url===pathToFileURL(process.argv[1]).href){const have=fs.existsSync('src/figures.hash')?fs.readFileSync('src/figures.hash','utf8').trim():'';if(have!==sourceHash()){console.error('src/figures.bin is out of date: run "npm run figures"');process.exit(1)}}
