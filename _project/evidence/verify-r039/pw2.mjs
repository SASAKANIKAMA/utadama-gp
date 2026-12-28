import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/utadama-gp/_project/verify/run.mjs')('playwright');
const ROOT='/home/user/utadama-gp';
const server=createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=join(ROOT,p);if(!existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'}[extname(f)]||'application/octet-stream'});s.end(readFileSync(f))});
await new Promise(r=>server.listen(0,r)); const BASE=`http://localhost:${server.address().port}`;
const b=await chromium.launch();
const all=['yt:M7lc1UVf-VE','yt:aqz-KE-bpKQ','yt:YE7VzlLtp-4','yt:jNQXAC9IVRw'];
for(let trial=0;trial<5;trial++){
const ctx=await b.newContext(); await ctx.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:'/*none*/'}));
await ctx.addInitScript(()=>{if(sessionStorage.getItem('x'))return;sessionStorage.setItem('x','1');localStorage.setItem('utadama-gp.hakkutsu.tutorial','1');
 localStorage.setItem('utadama-gp.hakkutsu.bag',JSON.stringify({v:1,rest:['yt:GONEgoneGON','yt:aqz-KE-bpKQ'],done:['yt:M7lc1UVf-VE','yt:OLDdoneOLD1'],last:'yt:M7lc1UVf-VE',b:false}))});
const p=await ctx.newPage(); await p.goto(BASE+'/hakkutsu/?data=../_project/gas/sample.json');
await p.waitForFunction(()=>window.__hakkutsu&&__hakkutsu.key);
const r=await p.evaluate(()=>({cur:__hakkutsu.key,bag:__hakkutsu.bag,saved:JSON.parse(localStorage.getItem('utadama-gp.hakkutsu.bag'))}));
const cycle=[...r.saved.done,...r.saved.rest];
console.log(trial, JSON.stringify(r.saved), 'cycle has all current, once each:', all.every(k=>cycle.filter(x=>x===k).length===1), 'no removed:', !cycle.some(k=>/GONE|OLD/.test(k)), 'first not last-played:', r.cur!=='yt:M7lc1UVf-VE');
await ctx.close();}
await b.close(); server.close();
