import { createRequire } from 'node:module';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs');
const { chromium } = require('playwright');
import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
const ROOT='/home/user/utadama-gp';const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json'};
const server=createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=join(ROOT,p);if(!existsSync(f)){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':MIME[extname(f)]||'application/octet-stream'});res.end(readFileSync(f));});
await new Promise(r=>server.listen(0,r));const BASE=`http://localhost:${server.address().port}`;
const b=await chromium.launch();
for(const [w,h] of [[390,844],[375,667],[360,740],[320,640],[1280,800]]){
 const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.route('https://www.youtube.com/**',r=>r.abort());await ctx.route('https://platform.twitter.com/**',r=>r.abort());
 await ctx.addInitScript(()=>localStorage.setItem('utadama-gp.hakkutsu.tutorial','1'));
 const p=await ctx.newPage();await p.goto(BASE+'/hakkutsu/?data=../_project/gas/sample.json');await p.waitForFunction(()=>!document.getElementById('likesOpen').hidden);await p.waitForTimeout(800);
 const m=await p.evaluate(()=>{const b=document.getElementById('likesOpen').getBoundingClientRect();const rr=e=>{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].map(x=>[x.left,x.top,x.right,x.bottom])};
  const texts=[...document.querySelectorAll('.hd .title,.hd .lead span')].flatMap(rr);const hit=texts.filter(r=>!(r[2]<=b.left||b.right<=r[0]||r[3]<=b.top||b.bottom<=r[1]));
  return {btn:[b.left,b.top,b.right,b.bottom].map(Math.round),hit:hit.map(r=>r.map(Math.round)),texts:texts.map(r=>r.map(Math.round)),sw:document.documentElement.scrollWidth}});
 console.log(w,h,JSON.stringify(m));await ctx.close();}
await b.close();server.close();
