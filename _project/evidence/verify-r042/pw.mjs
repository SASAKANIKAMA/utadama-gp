import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs');
const { chromium } = require('playwright');
const ROOT='/home/user/utadama-gp', SHOT='/tmp/claude-0/-home-user-singer-diagnosis/d2d48540-af39-5e06-a591-d95c6c7a6b9d/scratchpad/verify-r042/';
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const SAMPLE=JSON.parse(readFileSync(ROOT+'/_project/gas/sample.json','utf8'));
let altData=null; const posts=[];
const server=createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);
  if(p==='/_project/fake-stats'){ if(req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{posts.push(b);res.writeHead(200,{'Content-Type':'application/json'});res.end('{"ok":true}')});return;}
    res.writeHead(200,{'Content-Type':'application/json'}); return res.end('{"updated":"x","low":[]}');}
  if(p==='/_project/fake-data.json'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(altData));}
  if(p.endsWith('/'))p+='index.html'; const f=join(ROOT,p); if(!f.startsWith(ROOT)||!existsSync(f)){res.writeHead(404);return res.end('404')}
  res.writeHead(200,{'Content-Type':MIME[extname(f)]||'application/octet-stream'}); res.end(readFileSync(f));});
await new Promise(r=>server.listen(0,r)); const BASE=`http://localhost:${server.address().port}`;
const R=[]; const ok=(n,c,d='')=>{R.push([c?'PASS':'FAIL',n,c?'':JSON.stringify(d).slice(0,700)]); console.log(c?'PASS':'FAIL',n,c?'':JSON.stringify(d).slice(0,700));};
// まねもの YouTube：時間が進む。__blockPlay で playVideo を効かなくする。__browserPause() はブラウザが裏で止める動き
const FAKEYT=`(function(){window.__ytlog=[];window.YT={PlayerState:{UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5},Player:function(host,o){const f=document.createElement('iframe');f.src='about:blank';f.style.cssText='width:100%;height:100%;border:0;background:#123';host.replaceWith(f);f.id='player';const ev=o.events;let s=-1,t=0,since=0;const me=this;
 const now=()=>performance.now()/1000;const cur=()=>t+(s===1?now()-since:0);
 const set=v=>{if(s===1&&v!==1)t=cur();if(v===1)since=now();s=v;setTimeout(()=>ev.onStateChange({data:v}),10)};
 this.playVideo=()=>{__ytlog.push(['play',+cur().toFixed(2)]);if(window.__blockPlay)return;set(1)};
 this.pauseVideo=()=>{__ytlog.push(['pause']);set(2)};
 this.loadVideoById=id=>{__ytlog.push(['load',id]);t=0;s=-1;if(window.__blockPlay)return;set(1)};
 this.cueVideoById=id=>{__ytlog.push(['cue',id]);t=0;set(5)};
 this.getCurrentTime=()=>cur();this.getDuration=()=>300;this.seekTo=x=>{__ytlog.push(['seek',+x.toFixed(2)]);t=x;since=now()};this.getPlayerState=()=>s;
 this.destroy=()=>f.remove();this.getIframe=()=>f;this.unloadModule=()=>{};
 window.__ytSetT=x=>{t=x;since=now()};window.__browserPause=reset=>{if(s===1){t=cur();s=2;setTimeout(()=>ev.onStateChange({data:2}),10)}if(reset)t=0};
 setTimeout(()=>ev.onReady({target:this}),20)}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();})();`;
const browser=await chromium.launch();
async function ctxFor(w,h,{tut=true}={}){const ctx=await browser.newContext({viewport:{width:w,height:h}});
  await ctx.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:FAKEYT}));
  await ctx.route('https://platform.twitter.com/**',r=>r.abort());
  await ctx.addInitScript((tut)=>{if(tut){try{localStorage.setItem('utadama-gp.hakkutsu.tutorial','1')}catch(e){}}
    window.__vis='visible';
    Object.defineProperty(Document.prototype,'visibilityState',{get(){return window.__vis},configurable:true});
    Object.defineProperty(Document.prototype,'hidden',{get(){return window.__vis==='hidden'},configurable:true});
    window.__fetches=[];const of=window.fetch;window.fetch=function(u,o){window.__fetches.push([String(u),o&&o.method||'GET',o&&o.body||'']);return of.apply(this,arguments)};},tut);
  return ctx;}
const Q='?data=../_project/gas/sample.json', QS=Q+'&stats=../_project/fake-stats';
const ready=p=>p.waitForFunction(()=>window.__hakkutsu&&window.__hakkutsu.count>0&&window.__hakkutsu.key,null,{timeout:15000});
const playable=p=>p.waitForFunction(()=>!document.getElementById('play').disabled,null,{timeout:10000});
const digIt=async p=>{await p.waitForFunction(()=>!document.getElementById('dig').disabled,null,{timeout:10000});await p.click('#dig');await p.waitForFunction(()=>__hakkutsu.st.dug,null,{timeout:5000});};
const isPlaying=p=>p.evaluate(()=>__hakkutsu.st.playing);
const waitPlaying=(p,v=true,t=3000)=>p.waitForFunction(v=>__hakkutsu.st.playing===v,v,{timeout:t}).then(()=>true,()=>false);
async function hide(p,{reset=false,pauseFirst=false}={}){await p.evaluate(({reset,pauseFirst})=>{
  if(pauseFirst)__browserPause(reset);
  window.__vis='hidden';document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
  if(!pauseFirst)__browserPause(reset);},{reset,pauseFirst}); await p.waitForTimeout(300);}
async function show(p){await p.evaluate(()=>{window.__vis='visible';document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});}
const viewPosts=()=>posts.map(b=>JSON.parse(b)).filter(b=>b.t==='view');
const likePosts=()=>posts.map(b=>JSON.parse(b)).filter(b=>b.t==='like');
const curT=p=>p.evaluate(()=>__hakkutsu.yt.getCurrentTime());

// ================= R-042-a =================
for (const dir of ['hakkutsu','hakkutsu-preview-589b51773b57']) {
  const T=`[a ${dir}] `;
  posts.length=0;
  const ctx=await ctxFor(390,844); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+`/${dir}/`+(dir==='hakkutsu'?QS:Q+'&stats=../_project/fake-stats')); await ready(p); await playable(p);
  await p.click('#play'); ok(T+'再生開始',await waitPlaying(p));
  await p.waitForTimeout(400);
  ok(T+'view は1回',viewPosts().length===1,posts);
  // 1) 位置そのまま止まる
  await p.evaluate(()=>__ytSetT(42)); await p.waitForTimeout(200);
  await hide(p);
  const h1=await p.evaluate(()=>({pl:__hakkutsu.st.playing,r:__hakkutsu.resume}));
  ok(T+'裏で止まり pending',!h1.pl&&h1.r.pending,h1);
  await p.waitForTimeout(800);
  await p.evaluate(()=>{__ytlog.length=0});
  await show(p);
  const back=await waitPlaying(p,true,1000);
  const t1=await curT(p);
  ok(T+'戻ると自動で再生再開（位置保持）',back&&t1>=42&&t1<44,{back,t1,log:await p.evaluate(()=>__ytlog)});
  await p.waitForTimeout(1800);
  ok(T+'再開したので続きから再生は出ない',!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  // 2) プレイヤーが頭に戻ったとき seekTo
  await p.evaluate(()=>__ytSetT(80));
  await hide(p,{reset:true}); await p.evaluate(()=>{__ytlog.length=0}); await show(p);
  const back2=await waitPlaying(p,true,1000); const log2=await p.evaluate(()=>__ytlog); const t2=await curT(p);
  ok(T+'頭に戻っていたら止まった位置へ seekTo してから play',back2&&log2.some(x=>x[0]==='seek'&&Math.abs(x[1]-80)<1)&&log2.findIndex(x=>x[0]==='seek')<log2.findIndex(x=>x[0]==='play')&&t2>=80&&t2<82,{log2,t2});
  // 3) 裏に回る直前に PAUSED が届く順
  await p.evaluate(()=>__ytSetT(120));
  await hide(p,{pauseFirst:true}); await show(p);
  ok(T+'PAUSED が先に届いても戻ると再開',await waitPlaying(p,true,1000));
  ok(T+'view は裏→表を3回しても1回のまま',viewPosts().length===1,posts);
  // 4) 自分で一時停止
  await p.click('#play'); ok(T+'再生ボタンで一時停止',await waitPlaying(p,false));
  await hide(p); await show(p); await p.waitForTimeout(2000);
  const s4=await p.evaluate(()=>({pl:__hakkutsu.st.playing,r:__hakkutsu.resume,log:__ytlog.slice(-3)}));
  ok(T+'自分で止めたら戻っても再生しない・ボタンも出ない',!s4.pl&&!s4.r.shown,s4);
  // スペースキーで止めた場合
  await p.click('#play'); await waitPlaying(p); await p.focus('body').catch(()=>{}); await p.evaluate(()=>document.activeElement.blur());
  await p.keyboard.press('Space'); ok(T+'スペースで一時停止',await waitPlaying(p,false));
  await hide(p); await show(p); await p.waitForTimeout(1800);
  ok(T+'スペースで止めたら戻っても再生しない',!(await isPlaying(p))&&!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  // プレイヤー上で止めて1秒以上たったとき
  await p.click('#play'); await waitPlaying(p);
  await p.evaluate(()=>__hakkutsu.yt.pauseVideo()); await waitPlaying(p,false); await p.waitForTimeout(1200);
  await hide(p); await show(p); await p.waitForTimeout(1800);
  ok(T+'見えている間にプレイヤーで止めた（1秒以上前）なら再生しない',!(await isPlaying(p))&&!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  // 5) 自動再生をブロック
  await p.click('#play'); await waitPlaying(p); await p.evaluate(()=>__ytSetT(55));
  await hide(p); await p.evaluate(()=>{window.__blockPlay=true}); await show(p);
  const t0=Date.now(); await p.waitForFunction(()=>__hakkutsu.resume.shown,null,{timeout:4000}).catch(()=>{}); const dt=Date.now()-t0;
  ok(T+'ブロック時 1.5秒前後で「続きから再生」',dt>=1300&&dt<=2100,{dt});
  const rb=await p.evaluate(()=>{const b=document.getElementById('resume');return {txt:b.innerText.trim(),inCtrl:!!b.closest('.ctrl'),vis:b.getBoundingClientRect().height}});
  ok(T+'ボタン文言・.ctrl の外',rb.txt==='続きから再生'&&!rb.inCtrl&&rb.vis>=44,rb);
  await p.evaluate(()=>{window.__blockPlay=false});
  await p.click('#resume');
  const rp=await waitPlaying(p,true,1500); const t5=await curT(p);
  ok(T+'押すと再生しボタンが消える',rp&&!(await p.evaluate(()=>__hakkutsu.resume.shown))&&t5>=55&&t5<58,{rp,t5});
  ok(T+'続きから再生でも view は1回',viewPosts().length===1,posts);
  // 次の曲へ: 新しい曲で view +1、ボタンが出ているときに次の曲へで消える
  await hide(p); await p.evaluate(()=>{window.__blockPlay=true}); await show(p);
  await p.waitForFunction(()=>__hakkutsu.resume.shown,null,{timeout:4000}).catch(()=>{});
  await p.evaluate(()=>{window.__blockPlay=false}); await p.click('#next'); await p.waitForTimeout(600);
  ok(T+'次の曲へでボタンが消える',!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  ok(T+'次の曲で view が +1（計2）',viewPosts().length===2,posts);
  // 曲が変わった後の古い snapshot で戻らない: hide→next(裏で操作できないので省略)→ PC 別タブ：裏でも流れていたら何もしない
  await p.evaluate(()=>{__ytlog.length=0});
  await p.evaluate(()=>{window.__vis='hidden';document.dispatchEvent(new Event('visibilitychange'));}); await p.waitForTimeout(300);
  await show(p); await p.waitForTimeout(1800);
  const log6=await p.evaluate(()=>__ytlog);
  ok(T+'裏でも流れていた（PC 別タブ）なら何もしない',!log6.some(x=>x[0]==='play'||x[0]==='seek')&&(await isPlaying(p))&&!(await p.evaluate(()=>__hakkutsu.resume.shown)),log6);
  ok(T+'pageerror なし',errs.length===0,errs);
  await ctx.close();
}
// 重なり：390・375×667・1280
for (const [w,h,name] of [[390,844,'sp390'],[375,667,'sp375x667'],[1280,800,'pc1280']]){
  const T=`[a ${w}x${h}] `;
  const ctx=await ctxFor(w,h); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await playable(p);
  await p.click('#play'); await waitPlaying(p); await p.evaluate(()=>__ytSetT(30));
  await hide(p); await p.evaluate(()=>{window.__blockPlay=true}); await show(p);
  await p.waitForFunction(()=>__hakkutsu.resume.shown,null,{timeout:4000}).catch(()=>{});
  await p.waitForTimeout(300);
  const m=await p.evaluate(()=>{const de=document.documentElement;const pl=document.getElementById('player');const b=document.getElementById('resume');
    const a=pl.getBoundingClientRect(),r=b.getBoundingClientRect();
    const inter=!(a.right<=r.left||r.right<=a.left||a.bottom<=r.top||r.bottom<=a.top);
    // elementFromPoint: プレイヤーの格子点がすべてプレイヤー
    const pts=[];for(const fx of [0.05,0.5,0.95])for(const fy of [0.05,0.5,0.95]){const x=a.left+a.width*fx,y=a.top+a.height*fy;if(y>=0&&y<innerHeight)pts.push(document.elementFromPoint(x,y)===pl)}
    b.scrollIntoView({block:'center'});const r2=b.getBoundingClientRect();const e=document.elementFromPoint(r2.left+r2.width/2,r2.top+r2.height/2);
    const others=[...document.querySelectorAll('.ctrl,#site,#entryCard,.hd')].map(x=>{const c=x.getBoundingClientRect();return [x.id||x.className,!(c.right<=r2.left||r2.right<=c.left||c.bottom<=r2.top||r2.bottom<=c.top)&&c.height>0]}).filter(x=>x[1]);
    return {inter,pts,btnHit:b.contains(e),a:[a.left,a.top,a.right,a.bottom],r:[r.left,r.top,r.right,r.bottom],sw:de.scrollWidth,cw:de.clientWidth,pw:a.width,ph:a.height,others,below:r.top>=a.bottom-0.5}});
  ok(T+'続きから再生とプレイヤーの矩形が重ならない・ボタンは下',!m.inter&&m.below,m);
  ok(T+'プレイヤー上の点はすべてプレイヤー（elementFromPoint）',m.pts.length>0&&m.pts.every(Boolean),m.pts);
  ok(T+'ボタン中心はボタン・他の要素と重ならない',m.btnHit&&m.others.length===0,m);
  ok(T+'横スクロールなし・プレイヤー≥200',m.sw<=m.cw&&m.pw>=200&&m.ph>=200,m);
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(200);
  await p.screenshot({path:SHOT+`${name}-resume.png`});
  await p.screenshot({path:SHOT+`${name}-resume-full.png`,fullPage:true});
  ok(T+'pageerror なし',errs.length===0,errs);
  await ctx.close();
}
// チュートリアル中
{
  const ctx=await ctxFor(390,844,{tut:false}); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/hakkutsu/'+Q); await p.waitForFunction(()=>window.__hakkutsu&&__hakkutsu.tutorial,null,{timeout:15000});
  await p.evaluate(()=>{window.__vis='hidden';document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))});
  await p.waitForTimeout(300); await show(p); await p.waitForTimeout(1800);
  const s=await p.evaluate(()=>({tut:__hakkutsu.tutorial,r:__hakkutsu.resume,pl:!!document.getElementById('player'),coach:!!document.querySelector('.coach')}));
  ok('[a tutorial] 裏→表で壊れない（チュートリアル継続・ボタン出ない・プレイヤー読み込まない）',s.tut&&!s.r.shown&&!s.r.pending&&!s.pl&&s.coach,s);
  await p.click('#likesOpen').catch(()=>{}); await p.waitForTimeout(300);
  ok('[b tutorial] チュートリアル中は好きリストを開かない',!(await p.evaluate(()=>document.getElementById('likesPanel').open)));
  ok('[a tutorial] pageerror なし',errs.length===0,errs); await ctx.close();
}
// 作品0件
{
  altData={updated:'x',items:[]};
  const ctx=await ctxFor(390,844); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/hakkutsu/?data=../_project/fake-data.json'); await p.waitForTimeout(2500);
  await hide(p).catch(()=>{}); await p.evaluate(()=>{window.__vis='hidden';document.dispatchEvent(new Event('visibilitychange'))}); await show(p); await p.waitForTimeout(1800);
  const s=await p.evaluate(()=>({msg:document.getElementById('msg')&&document.getElementById('msg').innerText,lo:document.getElementById('likesOpen').hidden,rs:document.getElementById('resume').hidden}));
  ok('[a/b 0件] 準備中のまま・好きリストボタン非表示・続きから再生非表示',/準備中/.test(s.msg||'')&&s.lo&&s.rs,s);
  ok('[a/b 0件] pageerror なし（__browserPause の無い hide 失敗は除外）',errs.length===0,errs); await ctx.close();
}

// ================= R-042-b =================
async function likeN(p,n){const order=[];
  for(let i=0;i<20&&order.length<n;i++){await digIt(p);const k=await p.evaluate(()=>__hakkutsu.key);
    if(!order.includes(k)&&!(await p.evaluate(()=>document.getElementById('like').disabled))){await p.click('#like');order.push(k);await p.waitForTimeout(30);}
    await p.waitForFunction(()=>!next.disabled);await p.click('#next');await p.waitForTimeout(500);}
  return order;}
const byKey=k=>{const it=SAMPLE.items.find(x=>'yt:'+new URL(x.url).searchParams.get('v')===k);return it;};
for (const dir of ['hakkutsu','hakkutsu-preview-589b51773b57']) {
  const T=`[b ${dir}] `;
  posts.length=0;
  const ctx=await ctxFor(390,844); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+`/${dir}/`+QS); await ready(p); await playable(p);
  const b0=await p.evaluate(()=>{const b=document.getElementById('likesOpen');return {hid:b.hidden,txt:b.innerText.replace(/\s/g,'')}});
  ok(T+'作品読込後ボタン「好きリスト（0）」',!b0.hid&&b0.txt==='好きリスト（0）',b0);
  await p.click('#likesOpen'); await p.waitForTimeout(200);
  const e0=await p.evaluate(()=>({open:likesPanel.open,empty:!likesEmpty.hidden,txt:likesEmpty.innerText,n:likesList.children.length}));
  ok(T+'0件で開くと案内',e0.open&&e0.empty&&e0.n===0,e0);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const order=await likeN(p,3);
  ok(T+'3作品「これ好き！」',order.length===3,order);
  const lp=likePosts().length;
  ok(T+'like 送信は3回',lp===3,posts);
  const vBefore=viewPosts().length, nBefore=posts.length;
  const bt=await p.evaluate(()=>document.getElementById('likesOpen').innerText.replace(/\s/g,''));
  ok(T+'ボタン件数（3）',bt==='好きリスト（3）',bt);
  // 再生中に開く
  if(!(await isPlaying(p))){await p.click('#play');await waitPlaying(p);}
  await p.evaluate(()=>__ytSetT(33));
  await p.click('#likesOpen'); await p.waitForTimeout(300);
  const L=await p.evaluate(()=>[...document.querySelectorAll('#likesList > li')].map(li=>({name:li.querySelector('.li-name').innerText,
    x:(li.querySelector('a.li-x')||{}).href||null,xtxt:li.querySelector('.li-links').innerText,v:li.querySelector('a.li-video').href,vt:li.querySelector('a.li-video').innerText,vtg:li.querySelector('a.li-video').target,
    play:li.querySelector('button.li-play').innerText.trim(),key:li.querySelector('button.li-play').dataset.key,when:(li.querySelector('.li-when')||{}).innerText||''})));
  ok(T+'件数3・新しい順',L.length===3&&L.map(x=>x.key).join()===[...order].reverse().join(),{L:L.map(x=>x.key),order});
  const contentOk=L.every(x=>{const s=byKey(x.key);return s&&x.name===s.name&&(s.x?x.x===s.x:(x.x===null&&/X の登録なし/.test(x.xtxt)))&&x.v===s.url&&x.vt==='YouTubeで開く'&&x.vtg==='_blank'&&x.play==='ここで聴く'&&/月\d+日に「これ好き！」/.test(x.when)});
  ok(T+'中身（名前・X・元サイト・ここで聴く・日付）が合う',contentOk,L);
  const d1=await p.evaluate(()=>({open:likesPanel.open,pl:__hakkutsu.st.playing,modal:likesPanel.matches(':modal'),focus:document.activeElement.id}));
  ok(T+'開くと一時停止・modal・閉じるボタンにフォーカス',d1.open&&!d1.pl&&d1.modal&&d1.focus==='likesClose',d1);
  await p.waitForTimeout(2000);
  ok(T+'開いている間は音が流れない（2秒）・続きから再生も出ない',!(await isPlaying(p))&&!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  // 開いている間に裏→表
  await hide(p); await show(p); await p.waitForTimeout(1800);
  ok(T+'開いている間に裏→表しても再生しない',!(await isPlaying(p))&&(await p.evaluate(()=>likesPanel.open)));
  // 閉じるボタン
  await p.click('#likesClose');
  const c1=await waitPlaying(p,true,1500); const ct=await curT(p);
  const f1=await p.evaluate(()=>document.activeElement.id);
  ok(T+'閉じるボタンで閉じ、再開（位置保持）・フォーカス戻る',c1&&ct>=33&&ct<36&&f1==='likesOpen',{c1,ct,f1});
  // Esc
  await p.click('#likesOpen'); await p.waitForTimeout(200); await p.keyboard.press('Escape');
  const c2=await waitPlaying(p,true,1500);
  ok(T+'Esc で閉じ再開・フォーカス戻る',c2&&!(await p.evaluate(()=>likesPanel.open))&&(await p.evaluate(()=>document.activeElement.id))==='likesOpen');
  // 背景
  await p.click('#likesOpen'); await p.waitForTimeout(200); await p.mouse.click(3,3);
  const c3=await waitPlaying(p,true,1500);
  ok(T+'背景で閉じ再開・フォーカス戻る',c3&&!(await p.evaluate(()=>likesPanel.open))&&(await p.evaluate(()=>document.activeElement.id))==='likesOpen');
  // 中を押しても閉じない
  await p.click('#likesOpen'); await p.waitForTimeout(200); await p.click('#likesLead');
  ok(T+'パネル内を押しても閉じない',await p.evaluate(()=>likesPanel.open));
  await p.keyboard.press('Escape'); await waitPlaying(p);
  // 止めた状態で開閉→再生しない
  await p.click('#play'); await waitPlaying(p,false);
  await p.click('#likesOpen'); await p.waitForTimeout(200); await p.click('#likesClose'); await p.waitForTimeout(1800);
  ok(T+'止めていたら閉じても再生しない',!(await isPlaying(p))&&!(await p.evaluate(()=>__hakkutsu.resume.shown)));
  ok(T+'開閉で送信が増えない',posts.length===nBefore,posts.slice(nBefore));
  // ここで聴く：今と違う作品
  const curK=await p.evaluate(()=>__hakkutsu.key);
  await p.click('#likesOpen'); await p.waitForTimeout(200);
  const target=order.find(k=>k!==curK);
  await p.click(`#likesList button.li-play[data-key="${target}"]`);
  const pl=await waitPlaying(p,true,3000); await p.waitForFunction(()=>__hakkutsu.st.dug,null,{timeout:4000}).catch(()=>{});
  const s=await p.evaluate(()=>({k:__hakkutsu.key,dug:__hakkutsu.st.dug,open:likesPanel.open,name:document.getElementById('fName').innerText,like:document.getElementById('like')&&document.getElementById('like').getAttribute('aria-pressed')}));
  ok(T+'ここで聴く：その作品が再生・発掘済み・名前表示・好き！済み',pl&&s.k===target&&s.dug&&!s.open&&s.name.includes(byKey(target).name)&&s.like==='true',s);
  await p.waitForTimeout(400);
  const vAfter=viewPosts().length;
  ok(T+'ここで聴くで view は+1だけ・like は増えない',vAfter===vBefore+1&&likePosts().length===3&&viewPosts().slice(-1)[0].u===byKey(target).url,posts.slice(nBefore));
  const bag=await p.evaluate(()=>JSON.parse(localStorage.getItem('utadama-gp.hakkutsu.bag')));
  ok(T+'バッグ：残りから外れ「出た」に入る',bag&&!bag.rest.includes(target)&&bag.done.includes(target)&&bag.last===target,bag);
  // ここで聴く：今と同じ作品（止めた状態から）
  await p.click('#play'); await waitPlaying(p,false);
  const n2=posts.length;
  await p.click('#likesOpen'); await p.waitForTimeout(200);
  await p.click(`#likesList button.li-play[data-key="${target}"]`);
  ok(T+'今の作品の「ここで聴く」で再生再開',await waitPlaying(p,true,2000));
  await p.waitForTimeout(400);
  ok(T+'同じ作品のここで聴くで送信なし',posts.length===n2,posts.slice(n2));
  // localStorage に名前・X なし
  const ls=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  const lsAll=JSON.stringify(ls);
  ok(T+'localStorage に名前・X が無い',!/テスト用|歌い手|hakkutsu_test|x\.com/.test(lsAll),ls);
  const at=JSON.parse(ls['utadama-gp.hakkutsu.likesAt']||'{}');
  ok(T+'likesAt はキー→数値だけ',Object.keys(at).sort().join()===[...order].sort().join()&&Object.values(at).every(v=>typeof v==='number'),at);
  ok(T+'pageerror なし',errs.length===0,errs);
  // リスト差し替え：1件外し、1件名前変更
  const removed=order[0], renamed=order[1];
  altData={updated:'x',items:SAMPLE.items.filter(it=>'yt:'+new URL(it.url).searchParams.get('v')!==removed).map(it=>'yt:'+new URL(it.url).searchParams.get('v')===renamed?{...it,name:'改名後の名前（架空）',x:'https://x.com/renamed_test'}:it)};
  await p.goto(BASE+`/${dir}/?data=../_project/fake-data.json`); await ready(p);
  const bt2=await p.evaluate(()=>document.getElementById('likesOpen').innerText.replace(/\s/g,''));
  await p.click('#likesOpen'); await p.waitForTimeout(200);
  const L2=await p.evaluate(()=>[...document.querySelectorAll('#likesList > li')].map(li=>({k:li.querySelector('button.li-play').dataset.key,name:li.querySelector('.li-name').innerText,x:(li.querySelector('a.li-x')||{}).href||null})));
  ok(T+'リストから外れた作品は出ない・件数（2）',bt2==='好きリスト（2）'&&L2.length===2&&!L2.some(x=>x.k===removed),{bt2,L2});
  const rn=L2.find(x=>x.k===renamed);
  ok(T+'名前・X は最新リストから引く',rn&&rn.name==='改名後の名前（架空）'&&rn.x==='https://x.com/renamed_test',L2);
  await p.keyboard.press('Escape');
  // 戻すと外れた作品も再び出る（記録は消えていない）
  await p.goto(BASE+`/${dir}/`+Q); await ready(p);
  ok(T+'元のリストに戻すと（3）',(await p.evaluate(()=>document.getElementById('likesOpen').innerText.replace(/\s/g,'')))==='好きリスト（3）');
  ok(T+'pageerror なし(2)',errs.length===0,errs);
  await ctx.close();
}
// ヘッダーボタンのレイアウト＋スクショ
for (const [w,h,name] of [[390,844,'sp390'],[375,667,'sp375x667'],[360,740,'sp360'],[1280,800,'pc1280']]){
  const T=`[b ${w}x${h}] `;
  const ctx=await ctxFor(w,h); const p=await ctx.newPage(); const errs=[];p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(BASE+'/hakkutsu/'+Q); await ready(p); await playable(p);
  await p.waitForTimeout(800);
  const m=await p.evaluate(()=>{const de=document.documentElement;const b=document.getElementById('likesOpen').getBoundingClientRect();
    const parts=[...document.querySelectorAll('.hd .title, .hd .lead span')].flatMap(e=>{const g=document.createRange();g.selectNodeContents(e);return [...g.getClientRects()].map(r=>[e.className||e.textContent.slice(0,8),!(r.right<=b.left||b.right<=r.left||r.bottom<=b.top||b.bottom<=r.top)])}).filter(x=>x[1]);
    const hd=document.querySelector('.ec-head').getBoundingClientRect();
    return {sw:de.scrollWidth,cw:de.clientWidth,b:[b.left,b.top,b.right,b.bottom,b.height],parts,inV:b.left>=0&&b.right<=de.clientWidth&&b.top>=0,hdTop:hd.top,vh:innerHeight,
      el:document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('#likesOpen')!=null}});
  ok(T+'好きリストボタン：横スクロールなし・画面内・タイトル/リードと重ならない・1行・押せる',m.sw<=m.cw&&m.inV&&m.parts.length===0&&m.b[4]<=44&&m.b[4]>=38&&m.el,m);
  if(w<900) ok(T+'最初の画面に告知の見出しが見える（R-040-c）',m.hdTop<m.vh&&m.hdTop>0,{hdTop:m.hdTop,vh:m.vh});
  if(name!=='sp360'){
    // 3件好きにしてから開いたところ
    await likeN(p,3); await p.evaluate(()=>scrollTo(0,0));
    await p.click('#likesOpen'); await p.waitForTimeout(400);
    const dm=await p.evaluate(()=>{const r=likesPanel.getBoundingClientRect();const de=document.documentElement;return {l:r.left,r:r.right,t:r.top,b:r.bottom,vw:de.clientWidth,vh:innerHeight,sw:de.scrollWidth}});
    ok(T+'パネルは画面内・横スクロールなし',dm.l>=0&&dm.r<=dm.vw&&dm.t>=0&&dm.b<=dm.vh&&dm.sw<=dm.vw,dm);
    await p.screenshot({path:SHOT+`${name}-likes.png`});
  }
  ok(T+'pageerror なし',errs.length===0,errs);
  await ctx.close();
}
await browser.close(); server.close();
const f=R.filter(r=>r[0]==='FAIL');
console.log(`\n${R.length-f.length}/${R.length} PASS`); if(f.length){console.log('FAILS:');f.forEach(r=>console.log(r.join(' | ')));}
