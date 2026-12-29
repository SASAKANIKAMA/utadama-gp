import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
const require = createRequire('/home/user/utadama-gp/_project/verify/run.mjs');
const { chromium } = require('playwright');
const ROOT = process.env.ROOT || '/home/user/utadama-gp';
const OUT = process.argv[2];
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg' };
const server = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;
const sample = JSON.parse(readFileSync(join(ROOT, '_project/gas/sample.json'), 'utf8'));
const keys = sample.items.map(i => 'yt:' + i.url.split('v=')[1]);
const FAKE_YT = `window.YT={PlayerState:{UNSTARTED:-1,ENDED:0,PLAYING:1,PAUSED:2,BUFFERING:3,CUED:5},Player:function(host,opt){const me=this;let t=0,pl=false,at=0;const S=YT.PlayerState;const fire=s=>setTimeout(()=>opt.events.onStateChange&&opt.events.onStateChange({data:s,target:me}),20);const fr=document.createElement('div');fr.id=host.id||'player';fr.style.cssText='width:100%;aspect-ratio:16/9;background:#123';host.replaceWith(fr);const now=()=>pl?t+(performance.now()-at)/1000:t;me.playVideo=()=>{t=now();at=performance.now();pl=true;fire(S.PLAYING)};me.pauseVideo=()=>{t=now();pl=false;fire(S.PAUSED)};me.loadVideoById=()=>{t=0;pl=false;fire(S.BUFFERING);setTimeout(()=>{at=performance.now();pl=true;fire(S.PLAYING)},80)};me.cueVideoById=()=>{t=0;pl=false;fire(S.CUED)};me.seekTo=s=>{t=s;at=performance.now()};me.getCurrentTime=()=>now();me.getDuration=()=>300;me.getPlayerState=()=>pl?1:2;me.destroy=()=>fr.remove();me.unloadModule=()=>{};me.getIframe=()=>fr;me.__sys=()=>{t=now();pl=false;fire(S.PAUSED)};setTimeout(()=>opt.events.onReady&&opt.events.onReady({target:me}),20)}};setTimeout(()=>window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady(),0);`;
const browser = await chromium.launch();
const log = [];
const res = [];
const ok = (name, cond, detail='') => { res.push([name, !!cond, detail]); };
let gasPosts = 0;
async function mk(dir, statsParam, likes, vp) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.route('https://script.google.com/**', r => { if (r.request().method() === 'POST') { gasPosts++; return r.abort(); } return r.abort(); });
  await ctx.route(/youtube\.com|ytimg|nicovideo|twitter|x\.com/, r => r.request().url().includes('iframe_api') ? r.fulfill({ contentType: 'text/javascript', body: FAKE_YT }) : r.abort());
  const net = [];
  await ctx.route(BASE + '/_fake_stats**', r => { if (r.request().method() === 'POST') net.push(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ updated: 'x', low: [] }) }); });
  await ctx.addInitScript(({ likes }) => {
    localStorage.setItem('utadama-gp.hakkutsu.tutorial', '1');
    for (const k of ['bag','device','likesAt']) localStorage.removeItem('utadama-gp.hakkutsu.' + k);
    localStorage.setItem('utadama-gp.hakkutsu.likes', JSON.stringify(likes));
    window.__posts = [];
    const of = window.fetch.bind(window);
    window.fetch = (u, i) => { if (i && i.method === 'POST') window.__posts.push({ u: String(u), b: String(i.body) }); return of(u, i); };
    let vis = 'visible';
    Object.defineProperty(document, 'visibilityState', { get: () => vis, configurable: true });
    Object.defineProperty(document, 'hidden', { get: () => vis === 'hidden', configurable: true });
    window.__setVis = v => { vis = v; document.dispatchEvent(new Event('visibilitychange')); };
  }, { likes });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(BASE + dir + '?data=../_project/gas/sample.json' + statsParam + '&c=' + Math.random());
  await page.waitForFunction(() => window.__hakkutsu && window.__hakkutsu.count > 0 && !document.getElementById('play').disabled, null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const views = async () => (await page.evaluate(() => window.__posts.map(p => JSON.parse(p.b)))).filter(o => o.t === 'view');
  const all = async () => page.evaluate(() => window.__posts.map(p => JSON.parse(p.b)));
  return { ctx, page, errs, net, views, all };
}
const H = (page, e, a) => page.evaluate(e, a);
const STATS = '&stats=../_fake_stats';
for (const dir of ['/hakkutsu/', '/hakkutsu-preview-589b51773b57/']) {
  for (const [vpn, vp] of [['sp', { width: 390, height: 844 }], ['pc', { width: 1280, height: 800 }]]) {
    const tag = dir + ' ' + vpn + ' ';
    // A: 通常再生 → ここで聴く(別作品) → 外→戻る → 次の曲へ
    let { ctx, page, errs, net, views, all } = await mk(dir, STATS, keys, vp);
    await page.click('#play');
    await page.waitForTimeout(800);
    let v = await views();
    ok(tag + '通常再生で view=1', v.length === 1, 'view=' + v.length);
    const first = await H(page, () => window.__hakkutsu.key);
    ok(tag + 'view の u は今の作品', v[0] && v[0].u === sample.items[keys.indexOf(first)].url && Object.keys(v[0]).sort().join() === 'd,t,u', JSON.stringify(v[0]));
    // 一時停止→再生で増えない
    await page.click('#play'); await page.waitForTimeout(300); await page.click('#play'); await page.waitForTimeout(500);
    ok(tag + '同じ読み込みで再生し直しても view=1', (await views()).length === 1);
    const target = keys.find(k => k !== first);
    await page.click('#likesOpen'); await page.waitForTimeout(300);
    if (vpn === 'sp' && dir === '/hakkutsu/') await page.screenshot({ path: OUT + '/likes-open-sp.png' });
    await page.click(`.li-play[data-key="${target}"]`);
    await page.waitForFunction(t => window.__hakkutsu.key === t && window.__hakkutsu.st.playing, target, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(1000);
    ok(tag + 'ここで聴く(別作品) で再生', await H(page, t => window.__hakkutsu.key === t && window.__hakkutsu.st.playing ? 1 : 0, target) === 1);
    ok(tag + 'ここで聴く(別作品) で view 送らず', (await views()).length === 1, 'view=' + (await views()).length);
    { await page.waitForFunction(() => window.__hakkutsu.st.dug, null, { timeout: 5000 }).catch(() => {}); const s = await H(page, t => ({ dug: window.__hakkutsu.st.dug, digging: window.__hakkutsu.st.digging, inBag: window.__hakkutsu.bag.includes(t) }), target); ok(tag + 'ここで聴く の作品は発掘済み・残りから外れる', s.dug && !s.inBag, JSON.stringify(s)); }
    if (vpn === 'sp') await page.screenshot({ path: OUT + '/' + (dir.includes('preview') ? 'preview' : 'prod') + '-after-playhere-sp.png' });
    // 外へ→戻る
    await H(page, () => { window.__setVis('hidden'); window.__hakkutsu.yt.__sys(); });
    await page.waitForTimeout(400);
    await H(page, () => window.__setVis('visible'));
    await page.waitForTimeout(1500);
    ok(tag + '戻ったら続きから再生', await H(page, () => window.__hakkutsu.st.playing));
    ok(tag + '続きから再生でも view 送らず', (await views()).length === 1, 'view=' + (await views()).length);
    // 次の曲へ
    await page.click('#next');
    await page.waitForTimeout(1200);
    v = await views();
    const nk = await H(page, () => window.__hakkutsu.key);
    ok(tag + '次の曲へで view が1回(計2)', v.length === 2, 'view=' + v.length);
    ok(tag + '次の曲への view は次の作品', v[1] && v[1].u === sample.items[keys.indexOf(nk)].url && nk !== target);
    await page.waitForTimeout(800);
    ok(tag + '次の曲へ後に重複なし', (await views()).length === 2);
    ok(tag + 'like 送信なし', !(await all()).some(o => o.t === 'like'));
    ok(tag + 'ネットワークでも POST 数一致(偽受け口)', net.length === (await all()).length, net.length + ' vs ' + (await all()).length);
    ok(tag + 'JSエラーなし', errs.length === 0, errs.join());
    const hs = await H(page, () => document.documentElement.scrollWidth <= innerWidth);
    ok(tag + '横スクロールなし', hs);
    await ctx.close();
    // B: 今の作品(未カウント)を ここで聴く → 外→戻る → 次の曲へ
    ({ ctx, page, errs, net, views, all } = await mk(dir, STATS, keys, vp));
    const cur = await H(page, () => window.__hakkutsu.key);
    await page.click('#likesOpen'); await page.waitForTimeout(300);
    await page.click(`.li-play[data-key="${cur}"]`);
    await page.waitForFunction(() => window.__hakkutsu.st.playing, null, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(1000);
    ok(tag + 'B 今の作品を ここで聴く で再生', await H(page, c => window.__hakkutsu.st.playing && window.__hakkutsu.key === c, cur));
    ok(tag + 'B 今の作品 ここで聴く で view 送らず', (await views()).length === 0, 'view=' + (await views()).length);
    await page.click('#play'); await page.waitForTimeout(300); await page.click('#play'); await page.waitForTimeout(600);
    ok(tag + 'B 一時停止→再生でも送らず', (await views()).length === 0);
    await H(page, () => { window.__setVis('hidden'); window.__hakkutsu.yt.__sys(); });
    await page.waitForTimeout(400);
    await H(page, () => window.__setVis('visible'));
    await page.waitForTimeout(1500);
    ok(tag + 'B 戻ったら続きから再生', await H(page, () => window.__hakkutsu.st.playing));
    ok(tag + 'B 続き再生で送らず', (await views()).length === 0);
    await page.click('#next'); await page.waitForTimeout(1500);
    v = await views();
    const nk2 = await H(page, () => window.__hakkutsu.key);
    ok(tag + 'B 次の曲へで view=1', v.length === 1 && v[0].u === sample.items[keys.indexOf(nk2)].url && nk2 !== cur, JSON.stringify(v));
    ok(tag + 'B JSエラーなし', errs.length === 0, errs.join());
    await ctx.close();
  }
}
// プレビューを ?stats= なしで開くと本物の GAS に行こうとすること（止める）＝プレビューの STATS_URL が効いていることの確認
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const gets = []; let posts = 0;
  await ctx.route('https://script.google.com/**', r => { if (r.request().method() === 'POST') posts++; else gets.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage();
  await page.goto(BASE + '/hakkutsu-preview-589b51773b57/?c=1');
  await page.waitForTimeout(2500);
  ok('プレビュー(stats/data指定なし) が本物 GAS の STATS_URL を GET しようとする(止めた)', gets.some(u => u.includes('AKfycbx7VWiPkDeifbda0eKvHiC9OqoNNNji40XAcEXkEg4ukGslO3UHfJeTpNzoad_pgloQ')), gets.map(u=>u.slice(0,70)).join(' '));
  ok('その間 POST なし', posts === 0);
  await ctx.close();
}
ok('全体で本物 GAS への POST 試行 0', gasPosts === 0, String(gasPosts));
await browser.close(); server.close();
let f = 0; for (const [n, o, d] of res) { if (!o) f++; console.log((o ? 'PASS ' : 'FAIL ') + n + (d && !o ? '  ← ' + d : '')); }
console.log(`${res.length - f}/${res.length}`);
