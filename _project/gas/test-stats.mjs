// hakkutsu-stats.gs（発掘ページの集計）のテスト（R-039-f / R-039-g）
// 使い方: node _project/gas/test-stats.mjs   （どこから実行しても可）
// SpreadsheetApp・CacheService・LockService・UrlFetchApp・ContentService をまねたものの上で動かす。値はすべて架空。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'hakkutsu-stats.gs'), 'utf8');

let pass = 0, fail = 0;
function ok(label, cond, info) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${cond ? '' : '  ← ' + (info === undefined ? '' : JSON.stringify(info))}`);
}

const YT = n => 'https://www.youtube.com/watch?v=' + String(n).padStart(11, 'A');
const NICO = n => 'https://www.nicovideo.jp/watch/sm' + n;
const DEV = n => '0f0e0d0c-0b0a-4000-8000-' + String(n).padStart(12, '0');

/* ---------- まねもの ---------- */
function makeEnv({ listItems, listUrl = 'https://script.google.com/macros/s/TEST/exec' } = {}) {
  const clock = { now: Date.UTC(2027, 0, 1, 0, 0, 0) };
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(clock.now); }
    static now() { return clock.now; }
  }
  // シート
  const sheets = {};
  const counts = { fetch: 0, lockTry: 0, lockRelease: 0, openOther: 0 };
  const lockState = { refuse: false };
  function makeSheet(name) {
    const data = [];            // 2次元配列（1行目＝見出し）
    const meta = { frozen: 0, filter: null, bold: [] };
    const sh = {
      name, data, meta,
      getLastRow: () => data.length,
      getMaxRows: () => Math.max(1000, data.length),
      setFrozenRows: n => { meta.frozen = n; },
      setColumnWidth: () => sh,
      getFilter: () => meta.filter,
      getRange: (r, c, nr = 1, nc = 1) => {
        const rng = {
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const row = data[r - 1 + i]; const v = row ? row[c - 1 + j] : undefined; return v === undefined ? '' : v; })),
          getValue: () => rng.getValues()[0][0],
          setValues: vals => {
            if (vals.length !== nr || vals.some(v => v.length !== nc)) throw new Error('setValues の大きさが合わない');
            vals.forEach((row, i) => { while (data.length < r + i) data.push([]); row.forEach((v, j) => { data[r - 1 + i][c - 1 + j] = v; }); });
            return rng;
          },
          setValue: v => rng.setValues([[v]]),
          setFontWeight: w => { meta.bold.push([r, c, nr, nc, w]); return rng; },
          createFilter: () => { meta.filter = { r, c, nr, nc }; return meta.filter; },
        };
        return rng;
      },
    };
    return sh;
  }
  const ss = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = makeSheet(n)),
  };
  // キャッシュ（時計に合わせて期限切れ）
  const store = {};
  const cache = {
    get: k => { const e = store[k]; if (!e) return null; if (e.exp <= clock.now) { delete store[k]; return null; } return e.v; },
    put: (k, v, sec) => { if (k.length > 250) throw new Error('key too long'); store[k] = { v: String(v), exp: clock.now + (sec || 600) * 1000 }; },
    remove: k => { delete store[k]; },
  };
  const logs = [];
  const ctx = {
    Date: FakeDate,
    console: { log: s => logs.push(String(s)), error: s => logs.push('ERR ' + s) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => { counts.openOther++; throw new Error('別のシートを開いた'); }, openByUrl: () => { counts.openOther++; throw new Error('別のシートを開いた'); } },
    CacheService: { getScriptCache: () => cache },
    LockService: { getScriptLock: () => ({ tryLock: () => { counts.lockTry++; return !lockState.refuse; }, waitLock: () => { counts.lockTry++; }, releaseLock: () => { counts.lockRelease++; } }) },
    UrlFetchApp: { fetch: url => {
      counts.fetch++;
      if (url !== listUrl) throw new Error('想定外の URL ' + url);
      const body = JSON.stringify({ updated: '2027-01-01T00:00:00.000Z', items: listItems });
      return { getResponseCode: () => 200, getContentText: () => body };
    } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: body => ({ body, setMimeType(m) { this.mime = m; return this; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'hakkutsu-stats.gs' });
  vm.runInContext(`HK_LIST_URL = ${JSON.stringify(listUrl)};`, ctx);
  const post = obj => ctx.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } });
  const row = u => { const sh = sheets['集計']; const r = sh ? sh.data.find(x => x[0] === u) : null; return r ? { name: r[1], views: r[2], likes: r[3], updated: r[4] } : null; };
  return { ctx, clock, sheets, store, counts, lockState, post, row, logs, cache };
}

const ITEMS = [
  { url: YT(1), name: 'テスト歌い手1（架空）', x: 'https://x.com/test_1' },
  { url: YT(2), name: 'テスト歌い手2（架空）', x: '' },
  { url: NICO(12345), name: 'テスト歌い手3（架空）', x: 'https://x.com/test_3' },
];

/* ---------- ファイルの中身 ---------- */
{
  ok('HK_LIST_URL はリポジトリでは空', /\nvar HK_LIST_URL = '';\n/.test(src));
  ok('ID・URL らしき長い文字列が無い', !/[A-Za-z0-9_-]{40,}/.test(src));
  ok('openById / openByUrl を使わない（審査シート・エントリーシートを開かない）', !/openById|openByUrl|FormApp/.test(src));
  ok('getActiveSpreadsheet だけを使う', /SpreadsheetApp\.getActiveSpreadsheet\(\)/.test(src));
}

/* ---------- setupStats ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const s = E.sheets['集計'], l = E.sheets['これ好きログ'];
  ok('setupStats:「集計」の見出し', s && JSON.stringify(s.data[0]) === JSON.stringify(['動画URL', '投稿者名', '表示回数', 'これ好き！', '最終更新']), s && s.data[0]);
  ok('setupStats:「これ好きログ」の見出し', l && JSON.stringify(l.data[0]) === JSON.stringify(['日時', '動画URL', '端末ID']), l && l.data[0]);
  ok('setupStats: 見出しを固定（両シート）', s.meta.frozen === 1 && l.meta.frozen === 1);
  ok('setupStats: 見出しが太字', s.meta.bold.length > 0 && l.meta.bold.length > 0);
  ok('setupStats: フィルタ（A〜E 列、1000 行以上）', s.meta.filter && s.meta.filter.r === 1 && s.meta.filter.c === 1 && s.meta.filter.nc === 5 && s.meta.filter.nr >= 1000, s.meta.filter);
  ok('setupStats: リストの作品を 0 件の行として足す', s.data.length === 4 && ITEMS.every(it => { const r = E.row(it.url); return r && r.name === it.name && r.views === 0 && r.likes === 0; }), s.data);
  E.ctx.setupStats();
  ok('setupStats をもう一度実行しても行が増えない', s.data.length === 4 && l.data.length === 1);
}

/* ---------- like の重複 ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const r1 = E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('doPost の返り値は {"ok":true} だけ', r1.body === '{"ok":true}' && r1.mime === 'json', r1.body);
  ok('like: 1回目は数える', E.row(YT(1)).likes === 1);
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  E.clock.now += 3600 * 1000;
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('like: 同じ端末×同じ作品は、2回目以降（1時間後も）数えない', E.row(YT(1)).likes === 1, E.row(YT(1)));
  for (const k of Object.keys(E.store)) delete E.store[k];      // キャッシュが消えても
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('like: キャッシュが消えても、これ好きログで重複を見つけて数えない', E.row(YT(1)).likes === 1, E.row(YT(1)));
  E.post({ t: 'like', u: YT(1), d: DEV(2) });
  E.post({ t: 'like', u: YT(2), d: DEV(1) });
  ok('like: 別の端末、別の作品なら数える', E.row(YT(1)).likes === 2 && E.row(YT(2)).likes === 1);
  const log = E.sheets['これ好きログ'].data.slice(1);
  ok('これ好きログ: 3行（日時・動画URL・端末ID）', log.length === 3 && log.every(r => r.length === 3 && r[0] instanceof Date && /^https:/.test(r[1]) && /^[0-9a-f-]+$/.test(r[2])), log);
  ok('like は表示回数を増やさない', E.row(YT(1)).views === 0);
  ok('「集計」の最終更新が入る', E.row(YT(1)).updated instanceof Date);
}

/* ---------- view の10分ルール ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 1回目は数える', E.row(YT(2)).views === 1);
  E.clock.now += 5 * 60 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 同じ端末×同じ作品を5分後に送っても数えない', E.row(YT(2)).views === 1);
  E.clock.now += 4 * 60 * 1000 + 59 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 9分59秒後も数えない', E.row(YT(2)).views === 1);
  E.post({ t: 'view', u: YT(2), d: DEV(2) });
  ok('view: 別の端末なら数える', E.row(YT(2)).views === 2);
  E.clock.now += 11 * 60 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 10分を過ぎたら、また数える', E.row(YT(2)).views === 3);
  E.post({ t: 'view', u: NICO(12345), d: DEV(1) });
  ok('view: ニコニコの URL も数える', E.row(NICO(12345)).views === 1);
  ok('「集計」の行の投稿者名はリストから', E.row(NICO(12345)).name === 'テスト歌い手3（架空）');
}

/* ---------- レート制限 ---------- */
{
  const many = Array.from({ length: 40 }, (_, i) => ({ url: YT(100 + i), name: 'テスト' + i, x: '' }));
  const E = makeEnv({ listItems: many });
  E.ctx.setupStats();
  for (let i = 0; i < 35; i++) E.post({ t: 'view', u: YT(100 + i), d: DEV(9) });
  const total = () => E.sheets['集計'].data.slice(1).reduce((a, r) => a + r[2], 0);
  ok('レート制限: 1つの端末から1分に35回 → 30回だけ数える', total() === 30, total());
  E.post({ t: 'view', u: YT(139), d: DEV(8) });
  ok('レート制限: ほかの端末は影響を受けない', total() === 31);
  E.clock.now += 61 * 1000;
  E.post({ t: 'view', u: YT(136), d: DEV(9) });
  ok('レート制限: 次の1分になれば、また受け付ける', total() === 32, total());
}

/* ---------- 捨てるもの ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const before = JSON.stringify(E.sheets['集計'].data);
  const bad = [
    { t: 'view', u: YT(99), d: DEV(1) },                                   // リストにない
    { t: 'like', u: 'https://www.youtube.com/watch?v=AAAAAAAAAA1&t=3', d: DEV(1) },
    { t: 'view', u: 'https://example.com/watch?v=AAAAAAAAAA1', d: DEV(1) },
    { t: 'view', u: YT(1), d: 'short' },                                   // 端末ID の形が違う
    { t: 'view', u: YT(1), d: DEV(1) + '<script>' },
    { t: 'play', u: YT(1), d: DEV(1) },                                    // t が違う
    { t: 'view', u: YT(1), d: DEV(1), name: 'テスト' },                     // 余計なキー
    { t: 'view', u: YT(1) },
    '{"t":"view","u":',                                                    // JSON でない
    '',
    'x'.repeat(1000),
  ];
  const outs = bad.map(b => E.post(b).body);
  ok('リストにない URL・形の違う送信は数えない', JSON.stringify(E.sheets['集計'].data) === before && E.sheets['これ好きログ'].data.length === 1);
  ok('捨てたときも返り値は {"ok":true} だけ', outs.every(b => b === '{"ok":true}'), outs);
  const r = E.ctx.doPost(undefined);
  ok('e が無くても落ちずに {"ok":true}', r.body === '{"ok":true}');
}

/* ---------- ロック ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const t0 = E.counts.lockTry, r0 = E.counts.lockRelease;
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('書き込みは LockService で直列にする（送信ごとに取って返す）', E.counts.lockTry - t0 === 2 && E.counts.lockRelease - r0 === 2);
  E.lockState.refuse = true;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('ロックが取れないときは数えない', E.row(YT(2)).views === 0);
}

/* ---------- リストのキャッシュ（10分） ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('setupStats を実行していなくても、最初の送信でシートと行を作る', E.row(YT(1)) && E.row(YT(1)).views === 1);
  const f1 = E.counts.fetch;
  vm.runInContext('stListMemo_ = null;', E.ctx);
  E.post({ t: 'view', u: YT(1), d: DEV(2) });
  ok('リストは10分キャッシュ（続けて送っても読みに行かない）', E.counts.fetch === f1, E.counts.fetch);
  E.clock.now += 11 * 60 * 1000;
  vm.runInContext('stListMemo_ = null;', E.ctx);
  E.post({ t: 'view', u: YT(2), d: DEV(2) });
  ok('10分たつと読み直す', E.counts.fetch === f1 + 1, E.counts.fetch);
}

/* ---------- doGet ---------- */
{
  const many = Array.from({ length: 20 }, (_, i) => ({ url: YT(200 + i), name: 'テスト' + i, x: '' }));
  const E = makeEnv({ listItems: many });
  E.ctx.setupStats();
  let o = JSON.parse(E.ctx.doGet().body);
  ok('doGet: キーは updated と low だけ', Object.keys(o).sort().join(',') === 'low,updated', Object.keys(o));
  ok('doGet: まだ誰も見ていないときは、全作品（表示回数が最小の作品群）を返す', o.low.length === 20 && new Set(o.low).size === 20);
  // 表示回数に差をつける：i 番目の作品を i 回
  E.sheets['集計'].data.slice(1).forEach((r, i) => { r[2] = i; });
  E.clock.now += 6 * 60 * 1000;      // 5分のキャッシュを過ぎる
  o = JSON.parse(E.ctx.doGet().body);
  const views = Object.fromEntries(E.sheets['集計'].data.slice(1).map(r => [r[0], r[2]]));
  ok('doGet: 下から3割（20作品 → 6作品）を返す', o.low.length === 6, o.low.length);
  ok('doGet: 返すのは表示回数が少ない作品だけ（0〜5回）', o.low.every(u => views[u] <= 5), o.low.map(u => views[u]));
  ok('doGet: 表示回数が最小の作品を含む', o.low.includes(YT(200)));
  const body = E.ctx.doGet().body;
  ok('doGet: 件数（数字）を返さない（中身は動画URLの文字列と updated だけ）', o.low.every(u => typeof u === 'string' && /^https:\/\/www\.(youtube\.com|nicovideo\.jp)\//.test(u)) && !/"(views|count|n|likes)"/.test(body) && !/:\s*\d/.test(body.replace(/"updated":"[^"]*"/, '')), body);
  // 並び順がない（何度か作り直すと順番が変わる）
  const orders = new Set();
  for (let i = 0; i < 8; i++) { E.clock.now += 6 * 60 * 1000; orders.add(JSON.parse(E.ctx.doGet().body).low.join(',')); }
  ok('doGet: 並び順はシャッフル（作り直すたびに順番が変わる）', orders.size > 1, orders.size);
  // キャッシュ：5分以内なら同じもの
  E.clock.now += 6 * 60 * 1000;
  const a = E.ctx.doGet().body; E.sheets['集計'].data[1][2] = 999; E.clock.now += 60 * 1000;
  ok('doGet: 5分はキャッシュ（同じ内容を返す）', E.ctx.doGet().body === a);
  // 同じ回数が多いときも最小の群は全部入る
  E.sheets['集計'].data.slice(1).forEach((r, i) => { r[2] = i < 10 ? 1 : 3; });
  E.clock.now += 6 * 60 * 1000;
  o = JSON.parse(E.ctx.doGet().body);
  ok('doGet: 最小の回数の作品が3割より多いときは、その全部を返す', o.low.length === 10 && o.low.every(u => Number(u.slice(-3)) < 210), o.low.length);
  // 「集計」に行の無い作品（新しく増えた作品）は 0 回あつかい
  const E2 = makeEnv({ listItems: many.slice(0, 10) });
  E2.ctx.setupStats();
  E2.sheets['集計'].data.slice(1).forEach(r => { r[2] = 5; });
  vm.runInContext(`stListMemo_ = null;`, E2.ctx);
  E2.cache.remove('st_list_v1');
  const E2more = many.slice(0, 11);
  E2.ctx.UrlFetchApp.fetch = () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ items: E2more }) });
  o = JSON.parse(E2.ctx.doGet().body);
  ok('doGet: 「集計」にまだ行の無い新しい作品は 0 回として扱い、low に入る', o.low.includes(YT(210)), o.low);
}

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
