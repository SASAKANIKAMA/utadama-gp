import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs'); const { chromium } = require('playwright');
const ROOT=process.argv[2];
const server=createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=join(ROOT,p);if(!existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css':p.endsWith('.js')?'text/javascript':'application/octet-stream'});s.end(readFileSync(f))});
await new Promise(r=>server.listen(0,r)); const B=`http://localhost:${server.address().port}`;
const br=await chromium.launch();
for(const [w,h] of [[390,844],[375,667],[360,740],[390,664],[390,600],[375,548],[360,560],[414,715]]){const c=await br.newContext({viewport:{width:w,height:h}});await c.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:''}));await c.addInitScript(()=>localStorage.setItem('utadama-gp.hakkutsu.tutorial','1'));
 const p=await c.newPage();await p.goto(B+'/hakkutsu/?data=../_project/gas/sample.json');await p.waitForTimeout(1500);
 const m=await p.evaluate(()=>{const e=document.querySelector('.ec-head')||document.getElementById('entryCard');const r=e.getBoundingClientRect();return {top:Math.round(r.top),vh:innerHeight,vis:Math.round(Math.max(0,Math.min(r.bottom,innerHeight)-r.top))}});
 console.log(w+'x'+h,JSON.stringify(m));await c.close();}
await br.close();server.close();
