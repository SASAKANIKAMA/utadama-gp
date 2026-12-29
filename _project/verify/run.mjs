// 歌魂GP サイト 自動検証ランナー
// 使い方: node _project/verify/run.mjs   （リポジトリルートで実行）
// checks.json の全チェックを毎回実行する（過去の修正の後戻り検知のため、チェックは消さない）。
// 出力: 各チェックの PASS/FAIL と、スクショ _project/evidence/latest/{page}-{pc|sp}.png
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = resolve(process.cwd());
const checks = JSON.parse(readFileSync(join(ROOT, '_project/verify/checks.json'), 'utf8'));
const OUT = join(ROOT, '_project/evidence/latest');
mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(ROOT, p);
  if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;

const VIEWPORTS = { pc: { width: 1280, height: 800 }, sp: { width: 390, height: 844 } };
const browser = await chromium.launch();
const results = [];
const pageCache = {};
const leaks = [];   // R-043-a: 本物の集計 GAS へ送ろうとした POST（送らずに止めたもの）。R-046-e から GET も含む

async function open(path, vp, reducedMotion) {
  // reducedMotion: チェックに "reducedMotion": "reduce" を書くと prefers-reduced-motion を再現（R-005-c 追加）
  const key = path + vp + (reducedMotion || '');
  if (pageCache[key]) return pageCache[key];
  const ctx = await browser.newContext({ viewport: VIEWPORTS[vp], ...(reducedMotion ? { reducedMotion } : {}) });
  // R-043-a 追加: プレビューの STATS_URL に本物の集計 GAS を入れたため、検証から本物のシートへ送らないよう、
  // script.google.com への POST は送らずに止めて記録し、1件でもあればランナー全体を FAIL にする（チェックは ?stats= の偽の受け口か ?stats=: を使う）。
  // R-046-e で強化: 本番 hakkutsu/app.js に本物の DATA_URL・STATS_URL が入ったため、GET（リスト・low の取得）も送らずに止めて記録し、
  // 1件でもあれば FAIL にする（チェックが外部のリストや本物のシートに依存して不安定にならないように。チェックは ?data=・?stats= で同じオリジンに差し替える）。
  await ctx.route('https://script.google.com/**', r => { leaks.push(r.request().method() + ' ' + path + ' ' + r.request().url().slice(0, 60)); return r.abort(); });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  // R-039-c 追加: X 公式の埋め込み（platform.twitter.com/widgets.js）は「読めなければ blockquote の中身を見せる」設計で、
  // この検証環境からは接続できない。その「読み込み失敗」の1行だけはエラーに数えない（ページ自身の JS エラー・404 は今までどおり数える）。
  const OPTIONAL_EXTERNAL = ['https://platform.twitter.com/'];
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const at = (m.location() && m.location().url) || '';
    if (/^Failed to load resource/.test(m.text()) && OPTIONAL_EXTERNAL.some(p => at.startsWith(p))) return;
    errors.push(m.text());
  });
  const failed = [];
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(BASE)) failed.push(`${r.status()} ${r.url()}`); });
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const name = (path.replace(/[\/]/g, '_').replace(/^_|_$/g, '') || 'root') + (reducedMotion ? '-rm' : '');
  await page.screenshot({ path: join(OUT, `${name}-${vp}.png`), fullPage: true });
  pageCache[key] = { page, errors, failed };
  return pageCache[key];
}

for (const c of checks) {
  const vps = c.viewports || ['pc', 'sp'];
  for (const vp of vps) {
    let ok = false, detail = '';
    try {
      const { page, errors, failed } = await open(c.page, vp, c.reducedMotion);
      switch (c.type) {
        case 'text': {          // ページ内に文字列が見えている
          const body = await page.evaluate(() => document.body.innerText);
          ok = body.includes(c.text); detail = ok ? '' : `"${c.text}" が見つからない`; break;
        }
        case 'not-text': {      // 文字列が存在しない（削除依頼など）
          const body = await page.evaluate(() => document.body.innerText);
          ok = !body.includes(c.text); detail = ok ? '' : `"${c.text}" が残っている`; break;
        }
        case 'selector': {      // 要素が存在し表示されている
          const el = page.locator(c.selector).first();
          ok = (await el.count()) > 0 && await el.isVisible(); detail = ok ? '' : `${c.selector} が無い/非表示`; break;
        }
        case 'exists': {        // 要素が DOM に存在する（head 内 meta など非表示要素用）
          ok = (await page.locator(c.selector).count()) > 0; detail = ok ? '' : `${c.selector} が無い`; break;
        }
        case 'css': {           // 要素の computed style
          const v = await page.locator(c.selector).first().evaluate((e, prop) => getComputedStyle(e)[prop], c.property);
          ok = v === c.equals; detail = `${c.property}=${v}（期待 ${c.equals}）`; break;
        }
        case 'no-hscroll': {    // 横スクロールが出ない
          const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
          ok = sw <= cw; detail = `scrollWidth=${sw} clientWidth=${cw}`; break;
        }
        case 'no-errors': {     // JSエラー・404 が無い
          ok = errors.length === 0 && failed.length === 0; detail = [...errors, ...failed].join(' | '); break;
        }
        case 'not-exists': {    // 要素が DOM に存在しない（廃止した要素の復活防止）
          const n = await page.locator(c.selector).count();
          ok = n === 0; detail = ok ? '' : `${c.selector} が ${n} 件残っている`; break;
        }
        case 'aria-snapshot': { // アクセシビリティツリー（Playwright ariaSnapshot）に c.includes をすべて含み、c.excludes（正規表現）に当たらない（R-019-a 差し戻し時に追加: 読み上げの確認用）
          const snap = await page.locator(c.selector).first().ariaSnapshot();
          const miss = (c.includes || []).filter(t => !snap.includes(t));
          const hit = (c.excludes || []).filter(r => new RegExp(r).test(snap));
          ok = miss.length === 0 && hit.length === 0;
          detail = ok ? '' : `不足=${JSON.stringify(miss)} 禁止パターン該当=${JSON.stringify(hit)} snapshot=${JSON.stringify(snap.slice(0, 400))}`; break;
        }
        case 'css-includes': {  // computed style（擬似要素可）に文字列を含む
          const v = await page.locator(c.selector).first().evaluate((e, [prop, pseudo]) => getComputedStyle(e, pseudo || null)[prop], [c.property, c.pseudo]);
          ok = v.includes(c.includes); detail = ok ? '' : `${c.property}=${v.slice(0, 120)}（"${c.includes}" を含まない）`; break;
        }
        case 'img-loaded': {    // 対象の img がすべて読み込み成功（naturalWidth>0）
          const imgs = page.locator(c.selector);
          const n = await imgs.count(); const bad = [];
          for (let i = 0; i < n; i++) {
            const im = imgs.nth(i);
            await im.scrollIntoViewIfNeeded().catch(() => {});
            const nw = await im.evaluate(e => e.complete && e.naturalWidth ? e.naturalWidth : new Promise(r => { e.addEventListener('load', () => r(e.naturalWidth)); e.addEventListener('error', () => r(0)); setTimeout(() => r(e.naturalWidth), 5000); }));
            if (!nw) bad.push(await im.getAttribute('src'));
          }
          ok = n > 0 && bad.length === 0; detail = n ? bad.join(', ') : `${c.selector} が 0 件`; break;
        }
        case 'attr-all': {      // 対象要素すべてに属性がある
          const missing = await page.locator(c.selector).evaluateAll((els, attrs) => els.filter(e => attrs.some(a => !e.hasAttribute(a))).map(e => e.outerHTML.slice(0, 80)), c.attrs);
          ok = missing.length === 0; detail = missing.join(' | '); break;
        }
        case 'eval': {          // 要素に対して関数 c.fn（文字列）を実行し {ok, detail} を得る（R-017 追加: 表示寸法・トリミングの確認用）
          const el = page.locator(c.selector).first();
          await el.scrollIntoViewIfNeeded().catch(() => {});
          await el.evaluate(e => e.tagName !== 'IMG' || (e.complete && e.naturalWidth) || new Promise(r => { e.addEventListener('load', r); e.addEventListener('error', r); setTimeout(r, 5000); }));
          const res = await el.evaluate((e, src) => (0, eval)('(' + src + ')')(e), c.fn);
          ok = !!res.ok; detail = res.detail || ''; break;
        }
        default: detail = `未知の type: ${c.type}`;
      }
    } catch (e) { detail = String(e).slice(0, 200); }
    results.push({ id: c.id, vp, ok, desc: c.desc, detail });
  }
}

await browser.close();
server.close();

let fail = 0;
for (const r of results) {
  if (!r.ok) fail++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(10)} [${r.vp}] ${r.desc}${r.ok ? '' : '  ← ' + r.detail}`);
}
if (leaks.length) console.log(`FAIL  本物の GAS（script.google.com）への通信を ${leaks.length} 件止めました（送っていません）: ${leaks.slice(0, 5).join(' | ')}`);
console.log(`\n${results.length - fail}/${results.length} PASS  （スクショ: _project/evidence/latest/）${leaks.length ? '  ※ 本物の GAS への通信（POST・GET）があったので全体は FAIL' : ''}`);
process.exit(fail || leaks.length ? 1 : 0);
