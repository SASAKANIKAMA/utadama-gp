import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs');
const { chromium } = require('playwright');
const ROOT='/home/user/utadama-gp', SHOT='/tmp/claude-0/-home-user-singer-diagnosis/d2d48540-af39-5e06-a591-d95c6c7a6b9d/scratchpad/verify-r039/';
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const posts=[]; const gets=[];
const server=createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);
  if(p==='/_project/fake-stats'){ if(req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{posts.push(b);res.writeHead(200,{'Content-Type':'application/json'});res.end('{"ok":true}')});return;}
    gets.push(req.url); res.writeHead(200,{'Content-Type':'application/json'}); return res.end(readFileSync(ROOT+'/_project/gas/sample-stats.json'));}
  if(p.endsWith('/'))p+='index.html'; const f=join(ROOT,p); if(!f.startsWith(ROOT)||!existsSync(f)){res.writeHead(404);return res.end('404')}
  res.writeHead(200,{'Content-Type':MIME[extname(f)]||'application/octet-stream'}); res.end(readFileSync(f));});
await new Promise(r=>server.listen(0,r)); const BASE=`http://localhost:${server.address().port}`;
const R=[]; const ok=(n,c,d='')=>{R.push([c?'PASS':'FAIL',n,c?'':String(typeof d==='string'?d:JSON.stringify(d)).slice(0,400)])};
const FAKEYT=`window.YT={PlayerState:{UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5},Player:function(host,o){const f=document.createElement('iframe');f.src='about:blank';f.style.cssText='width:100%;height:100%;border:0;background:#123';host.replaceWith(f);f.id='player';const ev=o.events;let s=-1;const set=v=>{s=v;setTimeout(()=>ev.onStateChange({data:v}),10)};
 this.playVideo=()=>set(1);this.pauseVideo=()=>set(2);this.loadVideoById=()=>set(1);this.cueVideoById=()=>set(5);this.getCurrentTime=()=>0;this.getDuration=()=>100;this.seekTo=()=>{};this.getPlayerState=()=>s;this.destroy=()=>f.remove();this.getIframe=()=>f;this.unloadModule=()=>{};setTimeout(()=>ev.onReady({target:this}),20)}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();`;
const browser=await chromium.launch();
async function ctxFor(w,h,opts={}){const ctx=await browser.newContext({viewport:{width:w,height:h}});
  await ctx.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:FAKEYT}));
  if(opts.tut!==true) await ctx.addInitScript(()=>{try{localStorage.setItem('utadama-gp.hakkutsu.tutorial','1')}catch(e){}});
  await ctx.addInitScript(()=>{window.__fx=[];const of=window.fetch;window.fetch=function(u,o){window.__fx.push({u:String(u),m:(o&&o.method)||'GET',b:o&&o.body});return of.apply(this,arguments)}});
  return ctx;}
const Q='?data=../_project/gas/sample.json';
const ready=p=>p.waitForFunction(()=>window.__hakkutsu&&window.__hakkutsu.count>0&&window.__hakkutsu.key,null,{timeout:15000});

// ---- 1/2: bookmark absent, like behaviour, persistence, fetch payload
{
  const ctx=await ctxFor(1280,800); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/hakkutsu/'+Q+'&stats=../_project/fake-stats'); await ready(p);
  const html=await p.content(); const txt=await p.evaluate(()=>document.body.innerText);
  ok('a: ブックマークの語・要素なし',!/ブックマーク|bookmark/i.test(html));
  ok('d: 画面に集計/匿名/記録 の注記なし',!/集計|匿名|カウント|記録して/.test(txt),txt.match(/.{0,10}(集計|匿名).{0,10}/));
  const s0=await p.evaluate(()=>({dis:like.disabled,pr:like.getAttribute('aria-pressed'),lab:like.innerText,playing:__hakkutsu.st.playing,dug:__hakkutsu.st.dug}));
  ok('b: 再生前・発掘前に押せる',!s0.dis&&s0.pr==='false'&&!s0.playing&&!s0.dug,s0);
  const k1=await p.evaluate(()=>__hakkutsu.key);
  await p.click('#like'); await p.waitForTimeout(300);
  const s1=await p.evaluate(()=>({dis:like.disabled,pr:like.getAttribute('aria-pressed'),lab:like.innerText.trim(),ls:localStorage.getItem('utadama-gp.hakkutsu.likes')}));
  ok('b: 押すと 好き！済み・aria-pressed=true・disabled',s1.dis&&s1.pr==='true'&&s1.lab==='好き！済み',s1);
  ok('b: localStorage に記録',JSON.parse(s1.ls).includes(k1),s1.ls);
  await p.click('#like',{force:true}).catch(()=>{}); await p.waitForTimeout(200);
  // play → view
  await p.waitForFunction(()=>!play.disabled,null,{timeout:10000}); await p.click('#play'); await p.waitForTimeout(400);
  await p.click('#play'); await p.waitForTimeout(200); await p.click('#play'); await p.waitForTimeout(400); // pause & replay
  const fx=await p.evaluate(()=>__fx.filter(x=>x.m==='POST'));
  const bodies=fx.map(x=>JSON.parse(x.b));
  ok('f: POST の中身は {t,u,d} だけ',bodies.length>0&&bodies.every(b=>Object.keys(b).sort().join()==='d,t,u'),bodies);
  ok('f: like 1回だけ送信（2度押し不可）',bodies.filter(b=>b.t==='like').length===1,bodies);
  ok('f: view は再生開始で1回（一時停止→再開で増えない）',bodies.filter(b=>b.t==='view').length===1,bodies);
  ok('f: u は正規の動画URL・d は端末ID',bodies.every(b=>/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(b.u)&&/^[A-Za-z0-9-]{16,64}$/.test(b.d)),bodies);
  
  const fxAll=await p.evaluate(()=>__fx.filter(x=>x.m==='POST').map(x=>x.u)); ok('f: 送信先は ?stats= の同一オリジン',fxAll.every(u=>u===BASE+'/_project/fake-stats'||u.endsWith('/_project/fake-stats')),fxAll);
  await p.waitForTimeout(300);
  ok('f: サーバーが受けた POST 本文も {t,u,d}',posts.length===bodies.length&&posts.every(b=>Object.keys(JSON.parse(b)).sort().join()==='d,t,u'),posts);
  ok('g: B の一覧を GET した',gets.length>=1,gets);
  // bag persistence
  const bagBefore=await p.evaluate(()=>JSON.parse(localStorage.getItem('utadama-gp.hakkutsu.bag')));
  ok('g: バッグが localStorage に保存',bagBefore&&bagBefore.v===1&&Array.isArray(bagBefore.rest)&&bagBefore.done.includes(k1),bagBefore);
  await p.reload(); await ready(p);
  const k2=await p.evaluate(()=>__hakkutsu.key);
  ok('g: 読み直すと続き（rest の先頭）から出る',k2===bagBefore.rest[0]&&k2!==k1,{k1,k2,rest:bagBefore.rest});
  // find liked one again
  const seen=[];let hit=null;
  for(let i=0;i<8;i++){const st=await p.evaluate(()=>({k:__hakkutsu.key,dis:like.disabled,pr:like.getAttribute('aria-pressed')}));seen.push(st);if(st.k===k1&&!hit)hit=st;
    await p.waitForFunction(()=>!next.disabled); await p.click('#next'); await p.waitForTimeout(250);}
  ok('b: 読み直して同じ作品が出ても押せない',hit&&hit.dis&&hit.pr==='true',seen);
  ok('b: 別の作品では押せる',seen.filter(s=>s.k!==k1).every(s=>!s.dis&&s.pr==='false'),seen);
  // 8 draws from 4 items: each cycle no duplicates
  ok('errors none',errs.length===0,errs);
  await ctx.close();
}
// ---- STATS_URL empty → no send / no get
{
  const ctx=await ctxFor(1280,800); const p=await ctx.newPage(); const reqs=[];p.on('request',r=>reqs.push(r.method()+' '+r.url()));
  await p.goto(BASE+'/hakkutsu/'+Q); await ready(p);
  await p.click('#like'); await p.waitForFunction(()=>!play.disabled); await p.click('#play'); await p.waitForTimeout(600);
  const fx=await p.evaluate(()=>__fx);
  ok('f: STATS_URL 空なら fetch はデータの1回だけ',fx.length===1&&/sample\.json/.test(fx[0].u),fx);
  ok('f: STATS_URL 空なら POST なし',!reqs.some(r=>r.startsWith('POST')),reqs.filter(r=>r.startsWith('POST')));
  ok('f: device id 作らない',await p.evaluate(()=>localStorage.getItem('utadama-gp.hakkutsu.device')===null));
  // D-046 overlay check
  const ov=await p.evaluate(()=>{const f=document.getElementById('player');const r=f.getBoundingClientRect();const pts=[];for(const fx of[.05,.5,.95])for(const fy of[.05,.5,.95])pts.push([r.left+r.width*fx,r.top+r.height*fy]);
    const bad=pts.filter(([x,y])=>document.elementFromPoint(x,y)!==f);let a=f,st=[];while(a&&a!==document.documentElement){const c=getComputedStyle(a);if(c.opacity!=='1'||c.filter!=='none'||c.transform!=='none'||c.clipPath!=='none'||(c.mask&&c.mask!=='none'&&c.mask!==''))st.push(a.className||a.id);a=a.parentElement}
    return {tag:f.tagName,w:r.width,h:r.height,bad:bad.length,st};});
  ok('D-046: プレイヤーの上に何もない・祖先に効果なし',ov.tag==='IFRAME'&&ov.bad===0&&ov.st.length===0,ov);
  await ctx.close();
}
// ---- embed checks across widths
const WIDTHS=[[1200,800],[1280,800],[1440,900],[1100,800],[1024,768],[390,844],[360,740]];
for(const prev of [false,true]) for(const [w,h] of WIDTHS){
  const ctx=await ctxFor(w,h); const p=await ctx.newPage(); const cons=[];p.on('console',m=>{if(m.type()==='error')cons.push(m.text()+' @'+(m.location()||{}).url)});
  await p.goto(BASE+'/hakkutsu/'+Q,{waitUntil:'load'}); await ready(p); await p.waitForFunction(()=>document.getElementById('player'),null,{timeout:10000}).catch(()=>{});
  await p.waitForTimeout(1500);
  if(prev) await p.evaluate(()=>{const b=document.querySelector('#entryCard .twitter-tweet');const d=document.createElement('div');d.style.cssText='width:550px;height:700px;max-width:100%;background:#345';b.replaceWith(d);d.className='twitter-tweet twitter-tweet-rendered';});
  await p.waitForTimeout(200);
  const m=await p.evaluate(()=>{const de=document.documentElement;const pl=document.getElementById('player')||document.getElementById('screen');const a=pl.getBoundingClientRect();const c=document.getElementById('entryCard').getBoundingClientRect();
    const inter=!(a.right<=c.left||c.right<=a.left||a.bottom<=c.top||c.bottom<=a.top);
    const bq=document.querySelector('#entryCard blockquote.twitter-tweet'); const link=bq&&bq.querySelector('a');
    return {sw:de.scrollWidth,cw:de.clientWidth,pw:a.width,ph:a.height,inter,card:[c.left,c.top,c.width,c.height].map(Math.round),pl:[a.left,a.top,a.width,a.height].map(Math.round),
      href:link&&link.href,txt:bq&&bq.innerText,linkVis:link&&link.getBoundingClientRect().width>0,
      wjs:[...document.scripts].filter(s=>/platform\.twitter\.com\/widgets\.js/.test(s.src)).length,attrs:bq&&[bq.dataset.theme,bq.dataset.dnt,bq.dataset.lang]};});
  const tag=`${prev?'[埋込550x700想定] ':''}${w}px`;
  ok(`c ${tag}: 横スクロールなし`,m.sw<=m.cw,m);
  ok(`c ${tag}: プレイヤー≥200×200${w>=1200?' かつ幅≥480':''}`,m.pw>=200&&m.ph>=200&&(w<1200||m.pw>=480),m);
  ok(`c ${tag}: 告知とプレイヤーが重ならない`,!m.inter,m);
  if(!prev){
    ok(`c ${w}px: blockquote の href が告知ポスト`,m.href==='https://x.com/utaite_damashii/status/2136658502181679443',m.href);
    ok(`c ${w}px: 代替表示の文言とリンクが見える`,m.txt.includes('エントリーは')&&m.txt.includes('こちら！')&&m.txt.includes('2027/1/1(金) 23:59まで')&&m.linkVis,m.txt);
    ok(`c ${w}px: widgets.js は1つ`,m.wjs===1,m.wjs);
    if(w===1280){ ok('c: console error は platform.twitter.com の読み込み失敗のみ',cons.every(t=>/^Failed to load resource/.test(t)&&/platform\.twitter\.com/.test(t)),cons); console.log('console errors:',cons);}
  }
  if(!prev&&[1280,1440,390].includes(w)) await p.screenshot({path:SHOT+`hakkutsu-${w}.png`,fullPage:true});
  if(prev&&[1280,390].includes(w)) await p.screenshot({path:SHOT+`hakkutsu-embed550x700-${w}.png`,fullPage:true});
  await ctx.close();
}
// ---- SP 390 controls & like done state screenshot; tutorial screenshot
{
  const ctx=await ctxFor(390,844); const p=await ctx.newPage(); await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await p.waitForTimeout(800);
  await p.click('#like'); await p.waitForTimeout(300);
  const m=await p.evaluate(()=>{const r=e=>e.getBoundingClientRect();const c=r(document.querySelector('.ctrl'));const els=['#seek','#like','#play','#dig','#next'].map(s=>[s,r(document.querySelector(s))]);
    return {sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,ctrl:[c.left,c.right],els:els.map(([s,b])=>[s,Math.round(b.left),Math.round(b.right),Math.round(b.width),Math.round(b.height)]),
      seekLikeSameRow:Math.abs(r(seek).top+r(seek).height/2-(r(like).top+r(like).height/2))<4, likeOneLine:r(like).height<50}});
  ok('b SP390: 操作部が枠内・横スクロールなし',m.sw<=m.cw&&m.els.every(e=>e[1]>=m.ctrl[0]-0.5&&e[2]<=m.ctrl[1]+0.5),m);
  ok('b SP390: シークバー幅を確保・これ好きは1行・高さ44以上',m.els[0][3]>=150&&m.likeOneLine&&m.els[1][4]>=44&&m.seekLikeSameRow,m);
  await p.screenshot({path:SHOT+'hakkutsu-390-liked.png',fullPage:false});
  await ctx.close();
  const c2=await ctxFor(360,740); const p2=await c2.newPage(); await p2.goto(BASE+'/hakkutsu/'+Q); await ready(p2); await p2.click('#like');
  const m2=await p2.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sk:seek.getBoundingClientRect().width,lh:like.getBoundingClientRect().height}));
  ok('b SP360: 横スクロールなし・崩れなし',m2.sw<=m2.cw&&m2.sk>=120&&m2.lh<50,m2); await c2.close();
  const c3=await ctxFor(1280,800,{tut:true}); const p3=await c3.newPage(); await p3.goto(BASE+'/hakkutsu/'+Q); await p3.waitForTimeout(1500);
  await p3.screenshot({path:SHOT+'hakkutsu-1280-tutorial.png'}); const tut=await p3.evaluate(()=>__hakkutsu.tutorial); ok('tutorial still shown first time',tut); await c3.close();
}
// ---- preview folder same behaviour quick + entry/faq
{
  const ctx=await ctxFor(1280,800); const p=await ctx.newPage();
  for(const pg of ['/entry.html','/faq.html']){await p.goto(BASE+pg);const t=await p.evaluate(()=>document.body.textContent);ok(`e ${pg}: 「応募フォームのURL」「決まり次第」注記なし`,!/応募フォームのURL/.test(t),t.match(/.{0,20}応募フォームのURL.{0,20}/));
    ok(`e ${pg}: 応募手順③は残る`,t.includes('応募フォームに必要事項を入力して送信'));}
  await p.goto(BASE+'/entry.html'); await p.screenshot({path:SHOT+'entry-1280.png',fullPage:true});
  await ctx.close();
}
await browser.close(); server.close();
console.log(R.map(r=>r.join('  ')).join('\n')); console.log(R.filter(r=>r[0]==='PASS').length+'/'+R.length);
