// hakkutsu-stats.gs（発掘ページの集計）のテスト（R-039-f / R-039-g、再生ログ・視聴者サマリーは R-041-a）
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
    const meta = { frozen: 0, filter: null, bold: [], formats: [], cleared: 0 };
    const sh = {
      name, data, meta,
      getLastRow: () => data.length,
      getMaxRows: () => Math.max(1000, data.length),
      setFrozenRows: n => { meta.frozen = n; },
      setColumnWidth: () => sh,
      getFilter: () => meta.filter,
      clearContents: () => { data.length = 0; meta.cleared++; return sh; },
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
          setNumberFormat: f => { meta.formats.push([r, c, nr, nc, f]); return rng; },
          createFilter: () => { meta.filter = { r, c, nr, nc }; return meta.filter; },
        };
        return rng;
      },
    };
    return sh;
  }
  const tz = { v: 'America/Los_Angeles' };
  const ss = {
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => (sheets[n] = makeSheet(n)),
    getSpreadsheetTimeZone: () => tz.v,
    setSpreadsheetTimeZone: v => { tz.v = v; },
  };
  // トリガー
  const triggers = [];
  const ScriptApp = {
    getProjectTriggers: () => triggers.map(t => ({ getHandlerFunction: () => t.fn })),
    newTrigger: fn => {
      const t = { fn };
      const b = { timeBased: () => b, everyHours: h => { t.hours = h; return b; }, everyMinutes: m => { t.minutes = m; return b; }, create: () => { triggers.push(t); return t; } };
      return b;
    },
  };
  const menus = [];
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
    SpreadsheetApp: { getUi: () => ({ createMenu: name => { const m = { name, items: [] }; const b = { addItem: (l, f) => { m.items.push([l, f]); return b; }, addToUi: () => { menus.push(m); } }; return b; } }), getActiveSpreadsheet: () => ss, openById: () => { counts.openOther++; throw new Error('別のシートを開いた'); }, openByUrl: () => { counts.openOther++; throw new Error('別のシートを開いた'); } },
    CacheService: { getScriptCache: () => cache },
    LockService: { getScriptLock: () => ({ tryLock: () => { counts.lockTry++; return !lockState.refuse; }, waitLock: () => { counts.lockTry++; }, releaseLock: () => { counts.lockRelease++; } }) },
    UrlFetchApp: { fetch: url => {
      counts.fetch++;
      if (url !== listUrl) throw new Error('想定外の URL ' + url);
      const body = JSON.stringify({ updated: '2027-01-01T00:00:00.000Z', items: listItems });
      return { getResponseCode: () => 200, getContentText: () => body };
    } },
    ScriptApp,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: body => ({ body, setMimeType(m) { this.mime = m; return this; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'hakkutsu-stats.gs' });
  vm.runInContext(`HK_LIST_URL = ${JSON.stringify(listUrl)};`, ctx);
  const post = obj => ctx.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } });
  const row = u => { const sh = sheets['集計']; const r = sh ? sh.data.find(x => x[0] === u) : null; return r ? { name: r[1], views: r[2], likes: r[3], updated: r[4] } : null; };
  return { ctx, clock, sheets, store, counts, lockState, post, row, logs, cache, triggers, tz, menus };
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

/* ====================== R-041-a 再生ログ・視聴者サマリー ====================== */
const PLAY = '再生ログ', SUM = '視聴者サマリー';
const playRows = E => (E.sheets[PLAY] ? E.sheets[PLAY].data.slice(1) : []);
const noErr = E => !E.logs.some(l => l.startsWith('ERR'));

/* ---------- 再生ログ：10分ルールに関係なく全部 ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  ok('R41 setupStats:「再生ログ」の見出し（日時・動画URL・端末ID）', E.sheets[PLAY] && JSON.stringify(E.sheets[PLAY].data[0]) === JSON.stringify(['日時', '動画URL', '端末ID']), E.sheets[PLAY] && E.sheets[PLAY].data[0]);
  ok('R41 setupStats:「再生ログ」の見出しを固定・太字', E.sheets[PLAY].meta.frozen === 1 && E.sheets[PLAY].meta.bold.length > 0);
  ok('R41 setupStats: エラーを出さない（トリガー・タイムゾーン・サマリーとも）', noErr(E), E.logs.filter(l => l.startsWith('ERR')));
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.clock.now += 5 * 60 * 1000;
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.clock.now += 4 * 60 * 1000;
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  ok('R41 10分以内のくり返し：「集計」の表示回数は 1 のまま（10分ルールはそのまま）', E.row(YT(1)).views === 1, E.row(YT(1)));
  ok('R41 10分以内のくり返しでも、再生ログには 3 行とも記録される', playRows(E).length === 3, playRows(E).length);
  ok('R41 再生ログの行は [日時(Date), 動画URL, 端末ID] だけ', playRows(E).length > 0 && playRows(E).every(r => r.length === 3 && r[0] instanceof Date && r[1] === YT(1) && r[2] === DEV(1)), playRows(E));
  ok('R41 再生ログの日時は受け付けた時刻', !!playRows(E)[2] && playRows(E)[2][0].getTime() === E.clock.now);
  E.post({ t: 'like', u: YT(2), d: DEV(1) });
  ok('R41 like は再生ログに書かない（これ好きログだけ）', playRows(E).length === 3 && E.sheets['これ好きログ'].data.length === 2);
}

/* ---------- 再生ログ：捨てるもの ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  [
    { t: 'view', u: YT(99), d: DEV(1) },                                    // リストにない
    { t: 'view', u: 'https://www.youtube.com/watch?v=AAAAAAAAAA1&t=3', d: DEV(1) },
    { t: 'view', u: YT(1), d: 'short' },
    { t: 'view', u: YT(1), d: DEV(1), name: 'テスト' },
    '{"t":"view","u":',
  ].forEach(b => E.post(b));
  ok('R41 リストにない URL・形の違う送信は、再生ログに記録しない', playRows(E).length === 0, playRows(E));
  const E2 = makeEnv({ listItems: ITEMS, listUrl: 'https://script.google.com/macros/s/OTHER/exec' });
  vm.runInContext(`HK_LIST_URL = 'https://script.google.com/macros/s/TEST/exec';`, E2.ctx);   // リストを読めない
  E2.post({ t: 'view', u: YT(1), d: DEV(1) });
  ok('R41 リストを読めないときは、再生ログにも記録しない', playRows(E2).length === 0);
}

/* ---------- 再生ログ：レート制限・ロック ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  for (let i = 0; i < 35; i++) E.post({ t: 'view', u: YT(1), d: DEV(9) });
  ok('R41 レート制限：1つの端末から1分に35回 → 再生ログは 30 行だけ', playRows(E).length === 30, playRows(E).length);
  ok('R41 レート制限：そのとき「集計」の表示回数は 1（10分ルール）', E.row(YT(1)).views === 1);
  E.post({ t: 'view', u: YT(2), d: DEV(8) });
  ok('R41 レート制限：ほかの端末は記録される', playRows(E).length === 31);
  E.clock.now += 61 * 1000;
  E.post({ t: 'view', u: YT(1), d: DEV(9) });
  ok('R41 レート制限：次の1分になれば、また記録される', playRows(E).length === 32);
  const t0 = E.counts.lockTry, r0 = E.counts.lockRelease;
  E.post({ t: 'view', u: YT(2), d: DEV(7) });
  ok('R41 再生ログの書き込みもロックの中（1送信につき1回取って返す）', E.counts.lockTry - t0 === 1 && E.counts.lockRelease - r0 === 1 && playRows(E).length === 33);
  E.lockState.refuse = true;
  E.post({ t: 'view', u: YT(2), d: DEV(6) });
  ok('R41 ロックが取れないときは、再生ログにも記録しない', playRows(E).length === 33);
}

/* ---------- setupStats を2回実行しても壊れない ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  // 前の版で作ったシート（「集計」「これ好きログ」だけ、データ入り）があるところへ、新しい版の setupStats を実行
  const old = E.ctx.SpreadsheetApp.getActiveSpreadsheet();
  const s0 = old.insertSheet('集計'); s0.data.push(['動画URL', '投稿者名', '表示回数', 'これ好き！', '最終更新'], [YT(1), 'テスト歌い手1（架空）', 5, 2, 'x']);
  const l0 = old.insertSheet('これ好きログ'); l0.data.push(['日時', '動画URL', '端末ID'], [new Date(E.clock.now), YT(1), DEV(1)], [new Date(E.clock.now), YT(1), DEV(2)]);
  E.ctx.setupStats();
  ok('R41 前の版のデータ（集計・これ好きログ）を消さない', E.row(YT(1)).views === 5 && E.row(YT(1)).likes === 2 && l0.data.length === 3, E.row(YT(1)));
  ok('R41 足りない「再生ログ」「視聴者サマリー」だけを足す', !!E.sheets[PLAY] && !!E.sheets[SUM] && E.sheets['集計'] === s0 && E.sheets['これ好きログ'] === l0);
  E.post({ t: 'view', u: YT(1), d: DEV(3) });
  E.post({ t: 'view', u: YT(2), d: DEV(3) });
  const snap = () => JSON.stringify(['集計', 'これ好きログ', PLAY].map(n => E.sheets[n].data));
  const before = snap();
  E.ctx.setupStats();
  E.ctx.setupStats();
  ok('R41 setupStats を2回実行しても、集計・これ好きログ・再生ログのデータが変わらない', snap() === before);
  ok('R41 setupStats を2回実行しても、シートが増えない', Object.keys(E.sheets).sort().join(',') === ['これ好きログ', '再生ログ', '視聴者サマリー', '集計'].sort().join(','), Object.keys(E.sheets));
  ok('R41 setupStats を何回実行しても、トリガーは updateViewerSummary の1つだけ（1時間ごと）', E.triggers.length === 1 && E.triggers[0].fn === 'updateViewerSummary' && E.triggers[0].hours === 1, E.triggers);
  ok('R41 setupStats でスプレッドシートのタイムゾーンを Asia/Tokyo にする', E.tz.v === 'Asia/Tokyo');
  ok('R41 setupStats を3回実行してもエラーなし', noErr(E), E.logs.filter(l => l.startsWith('ERR')));
  const sum = E.sheets[SUM].data;
  ok('R41 setupStats のあと、視聴者サマリーに最新の数（ユニーク1・再生2）', sum[2][1] === 1 && sum[3][1] === 2, sum.slice(0, 7));
  ok('R41 視聴者サマリーの「これ好き！」端末数に、前の版のこれ好きログも入る（2）', sum[6][1] === 2, sum[6]);
}

/* ---------- サマリーの計算（架空データ：端末3台・作品2つ・再生7回） ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  const A = YT(1), B = YT(2), C = NICO(12345);
  const at = iso => new Date(iso);
  // 日本時間 1/1 23:59:59 ＝ UTC 14:59:59、日本時間 1/2 0:00:00 ＝ UTC 15:00:00
  const plays = [
    [at('2027-01-01T03:00:00Z'), A, DEV(1)],
    [at('2027-01-01T03:05:00Z'), A, DEV(1)],      // 10分以内のくり返しも数える
    [at('2027-01-01T10:00:00Z'), B, DEV(1)],
    [at('2027-01-01T14:59:59Z'), B, DEV(1)],      // 日本時間ではまだ 1/1
    [at('2027-01-01T15:00:00Z'), A, DEV(2)],      // 日本時間 1/2 0:00
    [at('2027-01-02T01:00:00Z'), B, DEV(2)],
    [at('2027-01-02T02:00:00Z'), A, DEV(3)],
    ['', '', ''],                                 // 空の行は数えない
  ];
  const likes = [[at('2027-01-01T03:00:00Z'), A, DEV(1)], [at('2027-01-01T03:00:00Z'), B, DEV(1)], [at('2027-01-01T04:00:00Z'), A, DEV(4)]];
  const names = { [A]: '架空A', [B]: '架空B', [C]: '架空C' };
  const s = E.ctx.buildViewerSummary(plays, likes, names);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  ok('R41 計算：ユニーク視聴者数 3', s.viewers === 3, s.viewers);
  ok('R41 計算：総再生数 7', s.plays === 7, s.plays);
  ok('R41 計算：1視聴者あたりの平均 7/3', near(s.avgPerViewer, 7 / 3), s.avgPerViewer);
  ok('R41 計算：1視聴者あたりの中央値 2（4・2・1 回）', s.medianPerViewer === 2, s.medianPerViewer);
  ok('R41 計算：「これ好き！」のユニーク端末数 2', s.likeDevices === 2, s.likeDevices);
  const w = Object.fromEntries(s.works.map(x => [x.url, x]));
  ok('R41 計算：作品A 再生4・ユニーク3・リピート率 4/3', w[A].plays === 4 && w[A].viewers === 3 && near(w[A].repeat, 4 / 3), w[A]);
  ok('R41 計算：作品B 再生3・ユニーク2・リピート率 1.5', w[B].plays === 3 && w[B].viewers === 2 && near(w[B].repeat, 1.5), w[B]);
  ok('R41 計算：まだ再生されていない作品Cも 0 で入る', w[C] && w[C].plays === 0 && w[C].viewers === 0 && w[C].name === '架空C', w[C]);
  ok('R41 計算：作品は再生数の多い順', s.works.map(x => x.url).join() === [A, B, C].join());
  ok('R41 計算：日別は日本時間で区切る（1/1：1人・4回、1/2：2人・3回）', JSON.stringify(s.days) === JSON.stringify([{ day: '2027-01-01', viewers: 1, plays: 4 }, { day: '2027-01-02', viewers: 2, plays: 3 }]), s.days);
  const s2 = E.ctx.buildViewerSummary([[at('2027-01-01T00:00:00Z'), A, DEV(1)], ...[1, 2].map(() => [at('2027-01-01T00:00:00Z'), A, DEV(2)]), ...[1, 2, 3].map(() => [at('2027-01-01T00:00:00Z'), A, DEV(3)]), ...Array.from({ length: 10 }, () => [at('2027-01-01T00:00:00Z'), B, DEV(4)])], [], {});
  ok('R41 計算：中央値は偶数のとき真ん中2つの平均（1・2・3・10 回 → 2.5）', s2.medianPerViewer === 2.5 && s2.viewers === 4 && s2.plays === 16, s2);
  const s0 = E.ctx.buildViewerSummary([], [], {});
  ok('R41 計算：データが無いときは全部 0（エラーにならない）', s0.viewers === 0 && s0.plays === 0 && s0.avgPerViewer === 0 && s0.medianPerViewer === 0 && s0.works.length === 0 && s0.days.length === 0, s0);
}

/* ---------- サマリー：送信からシートまで通しで ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.clock.now = Date.UTC(2027, 0, 1, 3, 0, 0);     // 日本時間 1/1 12:00
  E.ctx.setupStats();
  const A = YT(1), B = YT(2);
  const send = (iso, u, d) => { E.clock.now = Date.parse(iso); E.post({ t: 'view', u, d }); };
  send('2027-01-01T03:00:00Z', A, DEV(1));
  send('2027-01-01T03:05:00Z', A, DEV(1));
  send('2027-01-01T10:00:00Z', B, DEV(1));
  send('2027-01-01T14:59:59Z', B, DEV(1));
  send('2027-01-01T15:00:00Z', A, DEV(2));
  send('2027-01-02T01:00:00Z', B, DEV(2));
  send('2027-01-02T02:00:00Z', A, DEV(3));
  E.post({ t: 'like', u: A, d: DEV(2) });
  ok('R41 通し：「集計」の表示回数は10分ルールで A=3・B=3、再生ログは 7 行', E.row(A).views === 3 && E.row(B).views === 3 && playRows(E).length === 7, [E.row(A).views, E.row(B).views, playRows(E).length]);
  const got = E.ctx.updateViewerSummary();
  const d = E.sheets[SUM].data;
  const cell = (r, c) => (d[r - 1] || [])[c - 1];
  ok('R41 シート：A1:B1 見出し', cell(1, 1) === '項目（すべて近似値）' && cell(1, 2) === '値');
  ok('R41 シート：最終計算に日時', cell(2, 2) instanceof Date);
  ok('R41 シート：ユニーク視聴者数 3・総再生数 7', cell(3, 2) === 3 && cell(4, 2) === 7, [cell(3, 2), cell(4, 2)]);
  ok('R41 シート：平均 7/3・中央値 2', Math.abs(cell(5, 2) - 7 / 3) < 1e-9 && cell(6, 2) === 2, [cell(5, 2), cell(6, 2)]);
  ok('R41 シート：「これ好き！」端末数 1', cell(7, 2) === 1, cell(7, 2));
  ok('R41 シート：作品別（D〜H 列）の見出し', JSON.stringify([4, 5, 6, 7, 8].map(c => cell(1, c))) === JSON.stringify(['動画URL', '投稿者名', '再生数', 'ユニーク視聴者数', 'リピート率（再生数÷ユニーク視聴者数）']));
  ok('R41 シート：作品別 1行目は A（再生4・ユニーク3・名前は「集計」から）', cell(2, 4) === A && cell(2, 5) === 'テスト歌い手1（架空）' && cell(2, 6) === 4 && cell(2, 7) === 3 && Math.abs(cell(2, 8) - 4 / 3) < 1e-9, d[1]);
  ok('R41 シート：作品別 2行目は B（再生3・ユニーク2・1.5）', cell(3, 4) === B && cell(3, 6) === 3 && cell(3, 7) === 2 && cell(3, 8) === 1.5, d[2]);
  ok('R41 シート：再生 0 の作品はリピート率を空欄', cell(4, 4) === NICO(12345) && cell(4, 6) === 0 && cell(4, 8) === '', d[3]);
  ok('R41 シート：日別（J〜L 列、日本時間）', cell(1, 10) === '日付（日本時間）' && cell(2, 10) === '2027-01-01' && cell(2, 11) === 1 && cell(2, 12) === 4 && cell(3, 10) === '2027-01-02' && cell(3, 11) === 2 && cell(3, 12) === 3, [d[0], d[1], d[2]].map(r => r && r.slice(9, 12)));
  ok('R41 シート：日付の列は文字の書式（日付に化けない）', E.sheets[SUM].meta.formats.some(f => f[1] === 10 && f[4] === '@'));
  ok('R41 updateViewerSummary は計算結果も返す', got.viewers === 3 && got.plays === 7);
  // 2回目：データが減っても古い行が残らない（まるごと書き直す）
  E.sheets[PLAY].data.length = 2;   // 見出し＋1行だけに
  E.ctx.updateViewerSummary();
  const d2 = E.sheets[SUM].data;
  ok('R41 シート：書き直すと古い行が残らない', d2[2][1] === 1 && d2[3][1] === 1 && d2[1][3] === YT(1) && d2[1][5] === 1 && d2[2][5] === 0 && d2[3][5] === 0 && d2[1][9] === '2027-01-01' && !(d2[2] || [])[9], d2.slice(0, 4));
  // doGet は件数を返さないまま
  E.cache.remove('st_low_v1');
  const body = E.ctx.doGet().body;
  const o = JSON.parse(body);
  ok('R41 doGet：再生ログ・サマリーがあってもキーは updated と low だけ', Object.keys(o).sort().join(',') === 'low,updated', Object.keys(o));
  ok('R41 doGet：件数（数字）・端末ID を返さない', o.low.every(u => typeof u === 'string' && /^https:\/\/www\.(youtube\.com|nicovideo\.jp)\//.test(u)) && !/:\s*\d/.test(body.replace(/"updated":"[^"]*"/, '')) && !body.includes('0f0e0d0c'), body);
  const r = E.post({ t: 'view', u: A, d: DEV(5) });
  ok('R41 doPost は {"ok":true} だけのまま', r.body === '{"ok":true}');
}

/* ---------- メニュー・ファイルの中身 ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.onOpen();
  ok('R41 onOpen：メニュー「発掘の集計」→「視聴者サマリーを今すぐ更新」', E.menus.length === 1 && E.menus[0].items.some(([l, f]) => l === '視聴者サマリーを今すぐ更新' && f === 'updateViewerSummary'), E.menus);
  ok('R41 ファイル：再生ログ・視聴者サマリー・updateViewerSummary・時間主導トリガーがある', /var ST_PLAY_SHEET = '再生ログ';/.test(src) && /var ST_SUM_SHEET = '視聴者サマリー';/.test(src) && /function updateViewerSummary\(\)/.test(src) && /timeBased\(\)\.everyHours\(/.test(src));
  ok('R41 ファイル：日本時間で日付を区切る', /ST_TZ = 'Asia\/Tokyo'/.test(src) && /ST_TZ_OFFSET_MS = 9 \* 3600 \* 1000/.test(src));
}

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
