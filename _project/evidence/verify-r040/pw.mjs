import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs');
const { chromium } = require('playwright');
const ROOT='/home/user/utadama-gp', SHOT=process.env.SHOT||'/tmp/';
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const posts=[];
const server=createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);
  if(p==='/_project/fake-stats'){ if(req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{posts.push(b);res.writeHead(200,{'Content-Type':'application/json'});res.end('{"ok":true}')});return;}
    res.writeHead(200,{'Content-Type':'application/json'}); return res.end('{"updated":"x","low":[]}');}
  if(p.endsWith('/'))p+='index.html'; const f=join(ROOT,p); if(!f.startsWith(ROOT)||!existsSync(f)){res.writeHead(404);return res.end('404')}
  res.writeHead(200,{'Content-Type':MIME[extname(f)]||'application/octet-stream'}); res.end(readFileSync(f));});
await new Promise(r=>server.listen(0,r)); const BASE=`http://localhost:${server.address().port}`;
const R=[]; const ok=(n,c,d='')=>{R.push([c?'PASS':'FAIL',n,c?'':JSON.stringify(d).slice(0,600)])};
const FAKEYT=`window.YT={PlayerState:{UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5},Player:function(host,o){const f=document.createElement('iframe');f.src='about:blank';f.style.cssText='width:100%;height:100%;border:0;background:#123';host.replaceWith(f);f.id='player';const ev=o.events;let s=-1;const set=v=>{s=v;setTimeout(()=>ev.onStateChange({data:v}),10)};
 this.playVideo=()=>set(1);this.pauseVideo=()=>set(2);this.loadVideoById=()=>set(1);this.cueVideoById=()=>set(5);this.getCurrentTime=()=>0;this.getDuration=()=>100;this.seekTo=()=>{};this.getPlayerState=()=>s;this.destroy=()=>f.remove();this.getIframe=()=>f;this.unloadModule=()=>{};setTimeout(()=>ev.onReady({target:this}),20)}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();`;
const browser=await chromium.launch();
async function ctxFor(w,h){const ctx=await browser.newContext({viewport:{width:w,height:h}});
  await ctx.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:FAKEYT}));
  await ctx.addInitScript(()=>{try{localStorage.setItem('utadama-gp.hakkutsu.tutorial','1')}catch(e){}});
  return ctx;}
const Q='?data=../_project/gas/sample.json';
const ready=p=>p.waitForFunction(()=>window.__hakkutsu&&window.__hakkutsu.count>0&&window.__hakkutsu.key,null,{timeout:15000});
const digIt=async p=>{await p.waitForFunction(()=>!document.getElementById('dig').disabled,null,{timeout:10000});await p.click('#dig');await p.waitForFunction(()=>__hakkutsu.st.dug,null,{timeout:5000});};
const HEAD='エントリーは2027年1月1日(金)23:59まで！'; const POST='https://x.com/utaite_damashii/status/2136658502181679443';
for (const dir of ['hakkutsu','hakkutsu-preview-589b51773b57']) {
  const ctx=await ctxFor(390,844); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+`/${dir}/`+Q+'&stats=../_project/fake-stats'); await ready(p);
  const T=`[${dir}] `;
  ok(T+'a: 発掘前 #like は DOM に無い',await p.evaluate(()=>!document.getElementById('like')));
  const btns=await p.evaluate(()=>[...document.querySelectorAll('.ctrl button')].map(b=>b.id));
  ok(T+'a: 操作部のボタンは play,dig,next だけ',btns.join()==='play,dig,next',btns);
  const ctrlInputs=await p.evaluate(()=>[...document.querySelectorAll('.ctrl input,.ctrl a')].map(e=>e.id||e.tagName));
  ok(T+'a: 操作部のその他はシークのみ',ctrlInputs.join()==='seek',ctrlInputs);
  await p.waitForFunction(()=>!play.disabled); await p.click('#play'); await p.waitForTimeout(300);
  ok(T+'a: 再生中・発掘前も #like は無い',await p.evaluate(()=>!document.getElementById('like')));
  await digIt(p);
  const m=await p.evaluate(()=>{const l=document.getElementById('like');const c=document.querySelector('#fCheer a.cheer');const s=document.getElementById('site');
    const r=e=>e.getBoundingClientRect();return {like:!!l,inSite:!!l&&s.contains(l),cheer:c&&c.textContent,cheerIn:!!c&&s.contains(c),lab:l&&l.innerText.trim(),dis:l&&l.disabled,
      lv:l&&r(l).width>0&&r(l).height>=44, cv:c&&r(c).width>0,sameParent:l&&c&&l.closest('.find-acts')===c.closest('.find-acts')}});
  ok(T+'a: 発掘後、発掘スペース内に「これ好き！」と「応援コメントを送る」',m.like&&m.inSite&&m.cheerIn&&m.cheer==='応援コメントを送る'&&m.lab==='これ好き！'&&!m.dis&&m.lv&&m.cv&&m.sameParent,m);
  const k1=await p.evaluate(()=>__hakkutsu.key);
  await p.click('#like'); await p.waitForTimeout(300);
  const s1=await p.evaluate(()=>({dis:like.disabled,pr:like.getAttribute('aria-pressed'),lab:like.innerText.trim()}));
  ok(T+'a: 押すと 好き！済み・押せない',s1.dis&&s1.pr==='true'&&s1.lab==='好き！済み',s1);
  await p.click('#like',{force:true}).catch(()=>{}); await p.evaluate(()=>document.getElementById('like').click()); await p.waitForTimeout(300);
  const bodies=posts.splice(0).map(b=>JSON.parse(b));
  const likes=bodies.filter(b=>b.t==='like');
  ok(T+'a: 送信 like は1回・中身は {t:"like",u,d} だけ',likes.length===1&&Object.keys(likes[0]).sort().join()==='d,t,u'&&/^https:\/\/(www\.youtube\.com\/watch\?v=|www\.nicovideo\.jp\/watch\/)/.test(likes[0].u)&&/^[A-Za-z0-9-]{16,64}$/.test(likes[0].d),bodies);
  ok(T+'a: 全POSTのキーは d,t,u',bodies.every(b=>Object.keys(b).sort().join()==='d,t,u'),bodies);
  // next song: like removed
  await p.click('#next'); await p.waitForTimeout(700);
  ok(T+'a: 次の曲へで #like が消える',await p.evaluate(()=>!document.getElementById('like')||!__hakkutsu.st.dug));
  // reload and loop until k1 again
  await p.reload(); await ready(p);
  const seen=[];
  for(let i=0;i<9;i++){ await digIt(p); const s=await p.evaluate(()=>({k:__hakkutsu.key,dis:like.disabled,pr:like.getAttribute('aria-pressed')})); seen.push(s);
    await p.waitForFunction(()=>!next.disabled); await p.click('#next'); await p.waitForTimeout(600);}
  const hit=seen.find(s=>s.k===k1);
  ok(T+'a: 読み直して同じ作品を発掘しても押せない',hit&&hit.dis&&hit.pr==='true',seen);
  ok(T+'a: 別の作品では押せる',seen.filter(s=>s.k!==k1).length>0&&seen.filter(s=>s.k!==k1).every(s=>!s.dis&&s.pr==='false'),seen);
  // heading
  const h=await p.evaluate(()=>{const c=document.getElementById('entryCard');const h=c.querySelector('.ec-head');const a=h&&h.querySelector('a');const bq=c.querySelector('blockquote.twitter-tweet');
    return {txt:h&&h.innerText,hb:h&&h.getBoundingClientRect().bottom,bt:bq&&bq.getBoundingClientRect().top,order:h&&bq?!!(h.compareDocumentPosition(bq)&Node.DOCUMENT_POSITION_FOLLOWING):false,href:a&&a.href,rel:a&&a.rel,target:a&&a.target}});
  ok(T+'b: 見出し文言一字一句',h.txt&&h.txt.replace(/\s/g,'')===HEAD,h.txt);
  ok(T+'b: 見出しはポストの上',h.order&&h.hb<=h.bt+0.5,h);
  ok(T+'b: 見出しは告知ポストへのリンク・noopener',h.href===POST&&/\bnoopener\b/.test(h.rel),h);
  ok(T+'errors none',errs.length===0,errs);
  await ctx.close();
}
// ---- R-040-c simulated embed
async function sim(p){await p.evaluate(()=>{const b=document.querySelector('#entryCard blockquote.twitter-tweet');const d=document.createElement('div');d.className='twitter-tweet twitter-tweet-rendered';
  d.style.cssText='display:flex;max-width:550px;width:100%;margin-top:10px;margin-bottom:10px;';
  const f=document.createElement('iframe');f.id='simX';f.src='about:blank';f.style.cssText='width:550px; height:700px; display:block; position:static; visibility:visible; flex-grow:1; border:0; background:#345';d.append(f);b.replaceWith(d);}); await p.waitForTimeout(200);}
const SIZES=[[390,844],[375,667],[360,740],[1280,800],[1440,900]];
for(const [w,h] of SIZES){
  const ctx=await ctxFor(w,h); const p=await ctx.newPage();
  await p.goto(BASE+'/hakkutsu/'+Q,{waitUntil:'load'}); await ready(p); await p.waitForFunction(()=>document.getElementById('player'),null,{timeout:10000}).catch(()=>{});
  await p.waitForTimeout(1200);
  const tag=`c ${w}x${h}`;
  // first-screen heading visibility (before sim, and after sim)
  for(const phase of ['代替','埋込再現']){
    if(phase==='埋込再現') await sim(p);
    await p.evaluate(()=>scrollTo(0,0));
    const m=await p.evaluate(()=>{const de=document.documentElement;const vh=innerHeight;const hd=document.querySelector('.ec-head').getBoundingClientRect();
      const f=document.getElementById('simX');const fr=f?f.getBoundingClientRect():null;
      const pl=document.getElementById('player')||document.getElementById('screen');const a=pl.getBoundingClientRect();
      const els=[...document.querySelectorAll('#entryCard, .ctrl, .hd, .note, #site')];const inter=els.map(e=>{const c=e.getBoundingClientRect();return [e.id||e.className,!(a.right<=c.left||c.right<=a.left||a.bottom<=c.top||c.bottom<=a.top)&&c.width>0&&c.height>0]}).filter(x=>x[1]);
      // clipping ancestors
      const clip=[];if(f){let e=f.parentElement;while(e&&e!==de){const s=getComputedStyle(e);if(s.overflow!=='visible'||s.overflowX!=='visible'||s.overflowY!=='visible'||s.clipPath!=='none'||s.clip!=='auto'||(s.contain&&/paint|strict|content/.test(s.contain))){const r=e.getBoundingClientRect();const F=f.getBoundingClientRect();const cont=r.left<=F.left+0.5&&r.right>=F.right-0.5&&r.top<=F.top+0.5&&r.bottom>=F.bottom-0.5;if(!cont)clip.push([e.tagName+'.'+e.className,s.overflowX,s.overflowY,s.clipPath,Math.round(r.top+scrollY),Math.round(r.bottom+scrollY),Math.round(r.right)])}e=e.parentElement}}
      return {sw:de.scrollWidth,cw:de.clientWidth,vh,hdTop:hd.top,hdBot:hd.bottom,fr:fr&&{l:fr.left,r:fr.right,t:fr.top+scrollY,b:fr.bottom+scrollY,w:fr.width,h:fr.height},docH:de.scrollHeight,pw:a.width,ph:a.height,inter,clip}});
    const t2=`${tag} [${phase}]`;
    ok(`${t2}: 横スクロールなし`,m.sw<=m.cw,m);
    ok(`${t2}: プレイヤー≥200×200`,m.pw>=200&&m.ph>=200,m);
    ok(`${t2}: プレイヤーと他要素が重ならない`,m.inter.length===0,m.inter);
    if(w<900) ok(`${t2}: 最初の画面に見出しが少しでも見える`,m.hdTop<m.vh&&m.hdBot>0,{hdTop:m.hdTop,vh:m.vh});
    if(m.fr){
      ok(`${t2}: iframe 右端 ≤ 画面幅・左端≥0`,m.fr.r<=m.cw+0.5&&m.fr.l>=-0.5,m.fr);
      ok(`${t2}: iframe 高さ700維持・ページ内に収まる（スクロールで上端〜下端）`,Math.round(m.fr.h)===700&&m.fr.b<=m.docH+0.5&&m.fr.t>=0,{fr:m.fr,docH:m.docH});
      ok(`${t2}: 祖先に overflow/clip の切り取りなし（切り取り祖先は iframe を完全に含む）`,m.clip.length===0,m.clip);
      // scroll to bottom of iframe and check elementFromPoint top & bottom
      const vis=await p.evaluate(async()=>{const f=document.getElementById('simX');const out=[];
        f.scrollIntoView({block:'start'});await new Promise(r=>setTimeout(r,100));let r=f.getBoundingClientRect();out.push(document.elementFromPoint(r.left+r.width/2,Math.max(r.top+2,1))===f);
        f.scrollIntoView({block:'end'});await new Promise(r=>setTimeout(r,100));r=f.getBoundingClientRect();out.push(document.elementFromPoint(r.left+r.width/2,Math.min(r.bottom-2,innerHeight-1))===f, r.bottom<=innerHeight+0.5);
        out.push(document.elementFromPoint(r.right-2,r.bottom-2)===f);return out});
      ok(`${t2}: スクロールで上端・下端・右下が見える（elementFromPoint）`,vis.every(Boolean),vis);
    }
  }
  if(w<900){ await p.evaluate(()=>scrollTo(0,0)); }
  await ctx.close();
}
// ---- screenshots (simulated embed state)
for(const [w,h,name] of [[390,844,'sp390'],[375,667,'sp375x667']]){
  const ctx=await ctxFor(w,h); const p=await ctx.newPage(); await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await p.waitForTimeout(1200);
  await p.screenshot({path:SHOT+`${name}-first-fallback.png`});
  await sim(p); await p.evaluate(()=>scrollTo(0,0)); await p.screenshot({path:SHOT+`${name}-first-sim.png`});
  await p.evaluate(()=>document.querySelector('.ec-head').scrollIntoView({block:'start'})); await p.waitForTimeout(150); await p.screenshot({path:SHOT+`${name}-entry-sim.png`});
  await p.evaluate(()=>document.getElementById('simX').scrollIntoView({block:'end'})); await p.waitForTimeout(150); await p.screenshot({path:SHOT+`${name}-entry-sim-bottom.png`});
  await ctx.close();
}
{ const ctx=await ctxFor(1280,800); const p=await ctx.newPage(); await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await p.waitForTimeout(1000);
  await p.waitForFunction(()=>!play.disabled); await p.click('#play'); await digIt(p); await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'pc1280-dug-fallback.png',fullPage:true}); await sim(p); await p.screenshot({path:SHOT+'pc1280-dug-sim.png',fullPage:true});
  await p.screenshot({path:SHOT+'pc1280-dug-sim-viewport.png'});
  const c=await p.evaluate(()=>{const r=e=>document.querySelector(e).getBoundingClientRect();return {acts:[...document.querySelectorAll('.find-acts > *')].map(e=>{const b=e.getBoundingClientRect();return [e.id,Math.round(b.left),Math.round(b.top),Math.round(b.width)]}),sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}});
  ok('PC1280 発掘後: 横スクロールなし',c.sw<=c.cw,c); await ctx.close(); }
{ const ctx=await ctxFor(390,844); const p=await ctx.newPage(); await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await p.waitForTimeout(800);
  await p.waitForFunction(()=>!play.disabled); await p.click('#play'); await digIt(p); await p.click('#like'); await p.waitForTimeout(300);
  await p.screenshot({path:SHOT+'sp390-dug-liked.png'});
  const m=await p.evaluate(()=>{const r=e=>e.getBoundingClientRect();const s=r(document.getElementById('site'));const l=r(like),c=r(document.querySelector('.cheer'));return {sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,s:[s.left,s.right,s.top,s.bottom],l:[l.left,l.right,l.top,l.bottom],c:[c.left,c.right,c.top,c.bottom],dig:r(dig).height,digTxtH:dig.scrollHeight}});
  ok('SP390 発掘後: これ好き・応援が発掘スペース枠内、横スクロールなし',m.sw<=m.cw&&m.l[0]>=m.s[0]&&m.l[1]<=m.s[1]&&m.c[1]<=m.s[1]&&m.l[3]<=m.s[3]+0.5&&m.c[3]<=m.s[3]+0.5,m);
  await ctx.close();
  const c2=await ctxFor(360,740); const p2=await c2.newPage(); await p2.goto(BASE+'/hakkutsu/'+Q); await ready(p2); await p2.waitForTimeout(800); await p2.waitForFunction(()=>!play.disabled); await p2.click('#play'); await digIt(p2);
  const m2=await p2.evaluate(()=>{const r=e=>e.getBoundingClientRect();const s=r(document.getElementById('site'));const l=r(like),c=r(document.querySelector('.cheer'));return {sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,s:[s.left,s.right,s.bottom],l:[l.left,l.right,l.bottom],c:[c.left,c.right,c.bottom],digH:r(dig).height}});
  ok('SP360 発掘後: 枠内・横スクロールなし・発掘！1行',m2.sw<=m2.cw&&m2.l[0]>=m2.s[0]&&m2.c[1]<=m2.s[1]&&m2.l[2]<=m2.s[2]+0.5&&m2.c[2]<=m2.s[2]+0.5&&m2.digH<70,m2);
  await p2.screenshot({path:SHOT+'sp360-dug.png'}); await c2.close();
}
await browser.close(); server.close();
console.log(R.map(r=>r.join('  ')).join('\n')); console.log(R.filter(r=>r[0]==='PASS').length+'/'+R.length);
