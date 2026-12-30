// hakkutsu-stats.gs（発掘ページの集計）のテスト（R-039-f / R-039-g、再生ログ・視聴者サマリーは R-041-a、ログから数式で計算する「集計」は R-045-a）
// R-045-a（D-061）で「集計」はログから数式で計算する形になった。前の版の「送信のたびに集計の数字を足す（view は10分ルール）」を
// 前提にしたテストは、新しい仕様に合わせて付け替えた（それぞれの所に「R45 付け替え：旧 …」と元の内容を残す）。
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
    const meta = { frozen: 0, filter: null, bold: [], formats: [], cleared: 0, formulaCalls: [] };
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
          // 数式は文字列のまま入れる（node では数式を計算できないので、式の文字列を確かめる）。どこに入れたかを meta.formulaCalls に残す
          setFormulas: fs => {
            if (fs.length !== nr || fs.some(v => v.length !== nc)) throw new Error('setFormulas の大きさが合わない');
            if (fs.some(v => v.some(f => typeof f !== 'string' || !f.startsWith('=')))) throw new Error('数式でないものを setFormulas した');
            meta.formulaCalls.push([r, c, nr, nc]);
            return rng.setValues(fs);
          },
          setFormula: f => rng.setFormulas([[f]]),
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
  const row = u => { const sh = sheets['集計']; const r = sh ? sh.data.find(x => x[0] === u) : null; return r ? { name: r[1], views: r[2], likes: r[3], updated: r[4], rowNo: sh.data.indexOf(r) + 1 } : null; };
  // R-045-a：数はログから。表示回数（聴いた人数）＝再生ログのその作品の端末IDの種類の数（GAS の buildListenerCounts）、これ好き！＝これ好きログの行数
  const logRows = n => (sheets[n] ? sheets[n].data.slice(1) : []);
  const listeners = u => ctx.buildListenerCounts(logRows('再生ログ'))[u] || 0;
  const likeCount = u => logRows('これ好きログ').filter(r => r[1] === u).length;
  const plays = u => logRows('再生ログ').filter(r => u === undefined || r[1] === u).length;
  return { ctx, clock, sheets, store, counts, lockState, post, row, logs, cache, triggers, tz, menus, listeners, likeCount, plays };
}

const ITEMS = [
  { url: YT(1), name: 'テスト歌い手1（架空）', x: 'https://x.com/test_1' },
  { url: YT(2), name: 'テスト歌い手2（架空）', x: '' },
  { url: NICO(12345), name: 'テスト歌い手3（架空）', x: 'https://x.com/test_3' },
];

// R-045-a：「集計」の r 行目に入るはずの数式（式の文字列そのもの）
const F = r => [
  `=IF($A${r}="","",COUNTUNIQUEIFS('再生ログ'!$C:$C,'再生ログ'!$B:$B,$A${r}))`,
  `=IF($A${r}="","",COUNTIF('これ好きログ'!$B:$B,$A${r}))`,
  `=IF($A${r}="","",IF(MAX(MAXIFS('再生ログ'!$A:$A,'再生ログ'!$B:$B,$A${r}),MAXIFS('これ好きログ'!$A:$A,'これ好きログ'!$B:$B,$A${r}))=0,"",MAX(MAXIFS('再生ログ'!$A:$A,'再生ログ'!$B:$B,$A${r}),MAXIFS('これ好きログ'!$A:$A,'これ好きログ'!$B:$B,$A${r}))))`,
];
const HEADER45 = ['動画URL', '投稿者名', '表示回数（聴いた人数）', 'これ好き！（件数）', '最終更新（ログの最新）'];
const hasFormulas = (E, u) => { const r = E.row(u); return !!r && JSON.stringify([r.views, r.likes, r.updated]) === JSON.stringify(F(r.rowNo)); };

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
  // R45 付け替え：旧「見出しは 動画URL/投稿者名/表示回数/これ好き！/最終更新」
  ok('setupStats:「集計」の見出し（表示回数（聴いた人数）・これ好き！（件数）・最終更新（ログの最新））', s && JSON.stringify(s.data[0]) === JSON.stringify(HEADER45), s && s.data[0]);
  ok('setupStats:「これ好きログ」の見出し', l && JSON.stringify(l.data[0]) === JSON.stringify(['日時', '動画URL', '端末ID']), l && l.data[0]);
  ok('setupStats: 見出しを固定（両シート）', s.meta.frozen === 1 && l.meta.frozen === 1);
  ok('setupStats: 見出しが太字', s.meta.bold.length > 0 && l.meta.bold.length > 0);
  ok('setupStats: フィルタ（A〜E 列、1000 行以上）', s.meta.filter && s.meta.filter.r === 1 && s.meta.filter.c === 1 && s.meta.filter.nc === 5 && s.meta.filter.nr >= 1000, s.meta.filter);
  // R45 付け替え：旧「リストの作品を 0 件の行として足す（表示回数 0・これ好き！ 0 の数字）」
  ok('setupStats: リストの作品の行を足す（名前はリストから、C〜E 列は数式）', s.data.length === 4 && ITEMS.every(it => { const r = E.row(it.url); return r && r.name === it.name && hasFormulas(E, it.url); }), s.data);
  E.ctx.setupStats();
  ok('setupStats をもう一度実行しても行が増えない', s.data.length === 4 && l.data.length === 1);
}

/* ---------- like の重複 ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const r1 = E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('doPost の返り値は {"ok":true} だけ', r1.body === '{"ok":true}' && r1.mime === 'json', r1.body);
  // R45 付け替え（このブロック）：旧は「集計」の これ好き！ の数字（E.row().likes）で確かめていた。いまはこれ好きログの行数で確かめる
  ok('like: 1回目はこれ好きログに記録', E.likeCount(YT(1)) === 1);
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  E.clock.now += 3600 * 1000;
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('like: 同じ端末×同じ作品は、2回目以降（1時間後も）記録しない', E.likeCount(YT(1)) === 1, E.likeCount(YT(1)));
  for (const k of Object.keys(E.store)) delete E.store[k];      // キャッシュが消えても
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('like: キャッシュが消えても、これ好きログで重複を見つけて記録しない', E.likeCount(YT(1)) === 1, E.likeCount(YT(1)));
  E.post({ t: 'like', u: YT(1), d: DEV(2) });
  E.post({ t: 'like', u: YT(2), d: DEV(1) });
  ok('like: 別の端末、別の作品なら記録する', E.likeCount(YT(1)) === 2 && E.likeCount(YT(2)) === 1);
  const log = E.sheets['これ好きログ'].data.slice(1);
  ok('これ好きログ: 3行（日時・動画URL・端末ID）', log.length === 3 && log.every(r => r.length === 3 && r[0] instanceof Date && /^https:/.test(r[1]) && /^[0-9a-f-]+$/.test(r[2])), log);
  ok('like は再生ログに書かない（表示回数（聴いた人数）を増やさない）', E.plays() === 0 && E.listeners(YT(1)) === 0);
  // R45 付け替え：旧「「集計」の最終更新（E 列）に日時が入る」。いまは E 列は数式のまま（ログの最新日時を数式で出す）
  ok('「集計」の最終更新は数式のまま（doPost が日時を書き込まない）', hasFormulas(E, YT(1)) && hasFormulas(E, YT(2)), E.row(YT(1)));
}

/* ---------- view：再生ログに全部・人数は端末の種類 ---------- */
// R45 付け替え（このブロック）：旧「view の10分ルール」＝同じ端末×作品は10分に1回だけ「集計」の表示回数を足す
//   （5分後・9分59秒後は数えない、別の端末は数える、10分過ぎたらまた数える、ニコニコも数える、行の名前はリストから）。
//   いまは10分ルールをやめ、再生ログには全部記録し、表示回数＝聴いた人数（1人が何回聴いても1）
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 1回目は再生ログに記録・聴いた人数 1', E.plays(YT(2)) === 1 && E.listeners(YT(2)) === 1);
  E.clock.now += 5 * 60 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  E.clock.now += 4 * 60 * 1000 + 59 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 同じ端末×同じ作品のくり返しも再生ログには全部（3行）、聴いた人数は 1 のまま', E.plays(YT(2)) === 3 && E.listeners(YT(2)) === 1, [E.plays(YT(2)), E.listeners(YT(2))]);
  E.post({ t: 'view', u: YT(2), d: DEV(2) });
  ok('view: 別の端末なら聴いた人数 2', E.listeners(YT(2)) === 2);
  E.clock.now += 11 * 60 * 1000;
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  ok('view: 10分を過ぎても同じ端末は 1人のまま（聴いた人数 2・再生ログ 5行）', E.listeners(YT(2)) === 2 && E.plays(YT(2)) === 5, [E.listeners(YT(2)), E.plays(YT(2))]);
  E.post({ t: 'view', u: NICO(12345), d: DEV(1) });
  ok('view: ニコニコの URL も記録する', E.listeners(NICO(12345)) === 1);
  ok('「集計」の行の投稿者名はリストから', E.row(NICO(12345)).name === 'テスト歌い手3（架空）');
  ok('view を何回送っても「集計」の C〜E 列は数式のまま', ITEMS.every(it => hasFormulas(E, it.url)));
  ok('view は10分ルールのキャッシュを使わない（st_view_ のキーを作らない）', !Object.keys(E.store).some(k => k.startsWith('st_view_')), Object.keys(E.store));
}

/* ---------- レート制限 ---------- */
{
  const many = Array.from({ length: 40 }, (_, i) => ({ url: YT(100 + i), name: 'テスト' + i, x: '' }));
  const E = makeEnv({ listItems: many });
  E.ctx.setupStats();
  for (let i = 0; i < 35; i++) E.post({ t: 'view', u: YT(100 + i), d: DEV(9) });
  // R45 付け替え（このブロック）：旧は「集計」の表示回数の合計で数えていた。いまは再生ログの行数で数える
  const total = () => E.plays();
  ok('レート制限: 1つの端末から1分に35回 → 30回だけ記録する', total() === 30, total());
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
  ok('リストにない URL・形の違う送信は数えない（集計・これ好きログ・再生ログとも変わらない）', JSON.stringify(E.sheets['集計'].data) === before && E.sheets['これ好きログ'].data.length === 1 && E.plays() === 0);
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
  // R45 付け替え：旧「「集計」の表示回数が 0 のまま」。いまは再生ログに記録しないことで確かめる
  ok('ロックが取れないときは数えない（再生ログに記録しない）', E.plays(YT(2)) === 0);
}

/* ---------- リストのキャッシュ（10分） ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.post({ t: 'view', u: YT(2), d: DEV(1) });
  // R45 付け替え：旧「setupStats を実行していなくても、最初の送信で「集計」のシートと行を作る（表示回数 1）」。
  //   いまは doPost は「集計」に書かないので、再生ログのシートと行を作る（「集計」の行は setupStats／1時間ごとの同期で作る）
  ok('setupStats を実行していなくても、最初の送信で再生ログのシートと行を作る（「集計」は作らない）', E.plays(YT(1)) === 1 && !E.sheets['集計']);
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
  // R45 付け替え（このブロック）：旧は「集計」の表示回数の数字を書き換えて差をつけていた。いまは low は再生ログの聴いた人数で決まるので、再生ログに行を入れて差をつける
  const playSh = E.sheets['再生ログ'];
  const setPlays = per => { playSh.data.length = 1; many.forEach((it, i) => { for (let k = 0; k < per(i); k++) playSh.data.push([new Date(E.clock.now), it.url, DEV(1000 + k)]); }); };
  // 聴いた人数に差をつける：i 番目の作品を i 人
  setPlays(i => i);
  E.clock.now += 6 * 60 * 1000;      // 5分のキャッシュを過ぎる
  o = JSON.parse(E.ctx.doGet().body);
  const views = Object.fromEntries(many.map(it => [it.url, E.listeners(it.url)]));
  ok('doGet: 下から3割（20作品 → 6作品）を返す', o.low.length === 6, o.low.length);
  ok('doGet: 返すのは聴いた人数が少ない作品だけ（0〜5人）', o.low.every(u => views[u] <= 5), o.low.map(u => views[u]));
  ok('doGet: 表示回数が最小の作品を含む', o.low.includes(YT(200)));
  const body = E.ctx.doGet().body;
  ok('doGet: 件数（数字）を返さない（中身は動画URLの文字列と updated だけ）', o.low.every(u => typeof u === 'string' && /^https:\/\/www\.(youtube\.com|nicovideo\.jp)\//.test(u)) && !/"(views|count|n|likes)"/.test(body) && !/:\s*\d/.test(body.replace(/"updated":"[^"]*"/, '')), body);
  // 並び順がない（何度か作り直すと順番が変わる）
  const orders = new Set();
  for (let i = 0; i < 8; i++) { E.clock.now += 6 * 60 * 1000; orders.add(JSON.parse(E.ctx.doGet().body).low.join(',')); }
  ok('doGet: 並び順はシャッフル（作り直すたびに順番が変わる）', orders.size > 1, orders.size);
  // キャッシュ：5分以内なら同じもの
  E.clock.now += 6 * 60 * 1000;
  const a = E.ctx.doGet().body; for (let k = 0; k < 50; k++) playSh.data.push([new Date(E.clock.now), YT(200), DEV(2000 + k)]); E.clock.now += 60 * 1000;
  ok('doGet: 5分はキャッシュ（同じ内容を返す）', E.ctx.doGet().body === a);
  // 同じ回数が多いときも最小の群は全部入る
  setPlays(i => (i < 10 ? 1 : 3));
  E.clock.now += 6 * 60 * 1000;
  o = JSON.parse(E.ctx.doGet().body);
  ok('doGet: 最小の回数の作品が3割より多いときは、その全部を返す', o.low.length === 10 && o.low.every(u => Number(u.slice(-3)) < 210), o.low.length);
  // 再生ログに無い作品（新しく増えた作品）は 0 人あつかい（R45 付け替え：旧は「集計」に行の無い作品を 0 回あつかい）
  const E2 = makeEnv({ listItems: many.slice(0, 10) });
  E2.ctx.setupStats();
  many.slice(0, 10).forEach(it => { for (let k = 0; k < 5; k++) E2.sheets['再生ログ'].data.push([new Date(E2.clock.now), it.url, DEV(3000 + k)]); });
  vm.runInContext(`stListMemo_ = null;`, E2.ctx);
  E2.cache.remove('st_list_v1');
  const E2more = many.slice(0, 11);
  E2.ctx.UrlFetchApp.fetch = () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ items: E2more }) });
  o = JSON.parse(E2.ctx.doGet().body);
  ok('doGet: 「集計」にまだ行の無い・再生ログに無い新しい作品は 0 人として扱い、low に入る', o.low.includes(YT(210)) && !E2.sheets['集計'].data.some(r => r[0] === YT(210)), o.low);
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
  // R45 付け替え：旧「10分以内のくり返し：「集計」の表示回数は 1 のまま（10分ルールはそのまま）」。いまは聴いた人数が 1（10分ルールはやめた）
  ok('R41 10分以内のくり返し：表示回数（聴いた人数）は 1（R45 で10分ルールはやめた）', E.listeners(YT(1)) === 1 && hasFormulas(E, YT(1)), E.row(YT(1)));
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
  // R45 付け替え：旧「そのとき「集計」の表示回数は 1（10分ルール）」
  ok('R41 レート制限：そのとき表示回数（聴いた人数）は 1', E.listeners(YT(1)) === 1);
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
  // R45 付け替え：旧「前の版のデータ（集計の表示回数 5・これ好き！ 2、これ好きログ）を消さない」。
  //   いまは「集計」の固定の数字は数式に置き換わる（ログが元のデータ）。動画URL・投稿者名とこれ好きログは消さない
  ok('R41 前の版のデータ（集計の動画URL・投稿者名、これ好きログ）を消さない', E.row(YT(1)).name === 'テスト歌い手1（架空）' && l0.data.length === 3 && E.likeCount(YT(1)) === 2, E.row(YT(1)));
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
  // R45 付け替え：旧「「集計」の表示回数は10分ルールで A=3・B=3、再生ログは 7 行」。いまは聴いた人数で A=3（DEV1・2・3）・B=2（DEV1・2）
  ok('R41 通し：表示回数（聴いた人数）は A=3・B=2、再生ログは 7 行', E.listeners(A) === 3 && E.listeners(B) === 2 && playRows(E).length === 7, [E.listeners(A), E.listeners(B), playRows(E).length]);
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

/* ====================== R-045-a 「集計」はログから数式で計算する（D-061） ====================== */
/* ---------- doPost は「集計」に数字を書かない ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const sh = E.sheets['集計'];
  const before = JSON.stringify(sh.data), fc = sh.meta.formulaCalls.length;
  for (let i = 0; i < 5; i++) E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.post({ t: 'view', u: YT(2), d: DEV(2) });
  E.post({ t: 'view', u: NICO(12345), d: DEV(3) });
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  E.post({ t: 'like', u: YT(1), d: DEV(1) });
  E.post({ t: 'like', u: YT(2), d: DEV(2) });
  ok('R45 doPost は「集計」を書き換えない（view 7回・like 3回のあとも中身がまったく同じ）', JSON.stringify(sh.data) === before && sh.meta.formulaCalls.length === fc, sh.data);
  ok('R45 doPost は「集計」に数字を書かない（C〜E 列はすべて数式の文字列）', sh.data.slice(1).every(r => [r[2], r[3], r[4]].every(v => typeof v === 'string' && v.startsWith('='))), sh.data);
  ok('R45 doPost はログに追記するだけ（再生ログ 7行・これ好きログ 2行、like の重複は記録しない）', E.plays() === 7 && E.sheets['これ好きログ'].data.length === 3, [E.plays(), E.sheets['これ好きログ'].data.length]);
  ok('R45 ログから見た数：聴いた人数 YT1=1・YT2=1・ニコ=1、これ好き！ YT1=1・YT2=1', E.listeners(YT(1)) === 1 && E.listeners(YT(2)) === 1 && E.listeners(NICO(12345)) === 1 && E.likeCount(YT(1)) === 1 && E.likeCount(YT(2)) === 1);
  // 「集計」のシートが無くても doPost はログだけに書く（「集計」を作らない）
  const E2 = makeEnv({ listItems: ITEMS });
  E2.post({ t: 'view', u: YT(1), d: DEV(1) });
  E2.post({ t: 'like', u: YT(1), d: DEV(1) });
  ok('R45 setupStats 前でも、doPost は「集計」を作らずログだけに書く', !E2.sheets['集計'] && E2.plays() === 1 && E2.likeCount(YT(1)) === 1, Object.keys(E2.sheets));
}

/* ---------- setupStats が数式を入れる（式の文字列） ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  E.ctx.setupStats();
  const sh = E.sheets['集計'];
  ok('R45 setupStats: 見出しは「表示回数（聴いた人数）」「これ好き！（件数）」「最終更新（ログの最新）」', JSON.stringify(sh.data[0]) === JSON.stringify(HEADER45), sh.data[0]);
  ok('R45 setupStats: 各行の C 列＝ =IF($A{r}="","",COUNTUNIQUEIFS(\'再生ログ\'!$C:$C,\'再生ログ\'!$B:$B,$A{r}))', sh.data.slice(1).every((r, i) => r[2] === F(i + 2)[0]), sh.data.map(r => r[2]));
  ok('R45 setupStats: 各行の D 列＝ =IF($A{r}="","",COUNTIF(\'これ好きログ\'!$B:$B,$A{r}))', sh.data.slice(1).every((r, i) => r[3] === F(i + 2)[1]), sh.data.map(r => r[3]));
  ok('R45 setupStats: 各行の E 列＝ 再生ログ・これ好きログの MAXIFS の大きい方、0 なら空', sh.data.slice(1).every((r, i) => r[4] === F(i + 2)[2]), sh.data.map(r => r[4]));
  ok('R45 数式はその行の動画URL（$A＋自分の行番号）だけを見る（並べ替えても行と一緒に動く）', sh.data.slice(1).every((r, i) => [r[2], r[3], r[4]].every(f => (f.match(/\$A(\d+)/g) || []).every(m => m === '$A' + (i + 2)))));
  ok('R45 数式の関数名は英語（COUNTUNIQUEIFS・COUNTIF・MAXIFS・MAX・IF）で、ロケールに左右されない', sh.data.slice(1).every(r => [r[2], r[3], r[4]].every(f => (f.match(/[A-Z]+(?=\()/g) || []).every(fn => ['IF', 'COUNTUNIQUEIFS', 'COUNTIF', 'MAXIFS', 'MAX'].includes(fn)))));
  ok('R45 setupStats: 最終更新（E 列）は日時の書式', sh.meta.formats.some(f => f[1] === 5 && f[3] === 1 && /yyyy\/MM\/dd HH:mm/.test(f[4])), sh.meta.formats);
  ok('R45 setupStats: フィルタはそのまま（A〜E 列）', sh.meta.filter && sh.meta.filter.nc === 5);
  const snap = JSON.stringify(sh.data);
  E.post({ t: 'view', u: YT(1), d: DEV(1) });
  E.post({ t: 'like', u: YT(2), d: DEV(1) });
  const logSnap = JSON.stringify([E.sheets['再生ログ'].data, E.sheets['これ好きログ'].data]);
  E.ctx.setupStats();
  E.ctx.setupStats();
  ok('R45 setupStats を2回実行しても「集計」は同じ（同じ数式を入れ直すだけ）・行も増えない', JSON.stringify(sh.data) === snap, sh.data);
  ok('R45 setupStats を2回実行しても、ログのデータは変わらない', JSON.stringify([E.sheets['再生ログ'].data, E.sheets['これ好きログ'].data]) === logSnap);
  ok('R45 setupStats 2回でエラーなし', noErr(E), E.logs.filter(l => l.startsWith('ERR')));
}

/* ---------- 前の版の固定の数字が数式に置き換わる ---------- */
{
  const E = makeEnv({ listItems: ITEMS });
  const ss = E.ctx.SpreadsheetApp.getActiveSpreadsheet();
  const s0 = ss.insertSheet('集計');
  s0.data.push(['動画URL', '投稿者名', '表示回数', 'これ好き！', '最終更新'],
    [YT(1), 'テスト歌い手1（架空）', 1, 0, new Date(E.clock.now)],
    [YT(2), 'テスト歌い手2（架空）', 1, 0, new Date(E.clock.now)],
    [NICO(12345), 'テスト歌い手3（架空）', 7, 3, new Date(E.clock.now)],
    [YT(77), '前の版だけにある作品（架空）', 1, 0, new Date(E.clock.now)]);
  const p0 = ss.insertSheet('再生ログ'); p0.data.push(['日時', '動画URL', '端末ID'], [new Date(E.clock.now), YT(1), DEV(1)]);
  const l0 = ss.insertSheet('これ好きログ'); l0.data.push(['日時', '動画URL', '端末ID']);
  const logBefore = JSON.stringify([p0.data, l0.data]);
  E.ctx.setupStats();
  const sh = E.sheets['集計'];
  ok('R45 前の版の「集計」：固定の数字（1・0・7・3 と日時）は、すべて数式に置き換わる', sh === s0 && sh.data.slice(1).every((r, i) => JSON.stringify([r[2], r[3], r[4]]) === JSON.stringify(F(i + 2))), sh.data);
  ok('R45 前の版の「集計」：動画URL・投稿者名は残り、行は増えない（リストにある3作品＋前の版だけの1行）', sh.data.length === 5 && sh.data[4][0] === YT(77) && sh.data[4][1] === '前の版だけにある作品（架空）' && sh.data[1][1] === 'テスト歌い手1（架空）', sh.data.map(r => r.slice(0, 2)));
  ok('R45 前の版の「集計」：見出しも新しいものに', JSON.stringify(sh.data[0]) === JSON.stringify(HEADER45), sh.data[0]);
  ok('R45 前の版のログ（再生ログ・これ好きログ）は変わらない', JSON.stringify([p0.data, l0.data]) === logBefore);
  ok('R45 置き換えたあとの数はログから：YT1 は聴いた人数 1、これ好きログが空なのでこれ好き！ 0', E.listeners(YT(1)) === 1 && E.likeCount(NICO(12345)) === 0);
}

/* ---------- 新しい作品の行にも数式が入る ---------- */
{
  const items = ITEMS.slice(0, 2);
  const E = makeEnv({ listItems: items });
  E.ctx.setupStats();
  items.push({ url: YT(3), name: '新しい応募（架空）', x: '' });
  const n = E.ctx.syncStatsList();
  const r = E.row(YT(3));
  ok('R45 syncStatsList：新しい作品の行を足し、その行にも数式（自分の行番号）が入る', n === 1 && r && r.rowNo === 4 && r.name === '新しい応募（架空）' && hasFormulas(E, YT(3)), [n, r]);
  items.push({ url: YT(4), name: 'もう1つの応募（架空）', x: '' });
  E.ctx.updateViewerSummary();
  ok('R45 1時間ごとの updateViewerSummary でも新しい作品の行を足す（数式つき）', hasFormulas(E, YT(4)) && E.row(YT(4)).rowNo === 5, E.row(YT(4)));
  E.ctx.updateViewerSummary();
  ok('R45 同期を何回しても行は増えない・既存の行の数式はそのまま', E.sheets['集計'].data.length === 5 && [YT(1), YT(2), YT(3), YT(4)].every(u => hasFormulas(E, u)));
  ok('R45 同期でエラーなし', noErr(E), E.logs.filter(l => l.startsWith('ERR')));
}

/* ---------- low は「聴いた人数」で決まる ---------- */
{
  const X = YT(501), Y = YT(502);
  const E0 = makeEnv({ listItems: [] });
  const t = new Date(Date.UTC(2027, 0, 1));
  const rows = [
    ...Array.from({ length: 5 }, () => [t, X, DEV(1)]),        // 1人が5回
    [t, Y, DEV(2)], [t, Y, DEV(3)],                             // 2人が1回ずつ
    ['', '', ''], [t, '', DEV(4)], [t, Y, ''],                  // 空・壊れた行は数えない
  ];
  const c = E0.ctx.buildListenerCounts(rows);
  ok('R45 buildListenerCounts：1人が5回聴いた作品は 1、2人が1回ずつの作品は 2（空・壊れた行は数えない）', c[X] === 1 && c[Y] === 2 && Object.keys(c).length === 2, c);
  const lows = new Set();
  for (let i = 0; i < 30; i++) lows.add(E0.ctx.buildLowList({ [X]: 'x', [Y]: 'y' }, c).join(','));
  ok('R45 low：1人×5回の作品のほうが「少ない」側（2作品なら low は X だけ、何回作り直しても）', lows.size === 1 && lows.has(X), [...lows]);
  // 送信から doGet まで通しで
  const E = makeEnv({ listItems: [{ url: X, name: 'X（架空）', x: '' }, { url: Y, name: 'Y（架空）', x: '' }] });
  E.ctx.setupStats();
  for (let i = 0; i < 5; i++) { E.post({ t: 'view', u: X, d: DEV(1) }); E.clock.now += 60 * 1000; }
  E.post({ t: 'view', u: Y, d: DEV(2) });
  E.post({ t: 'view', u: Y, d: DEV(3) });
  E.cache.remove('st_low_v1');
  let o = JSON.parse(E.ctx.doGet().body);
  ok('R45 doGet：再生ログが X=5回（1人）・Y=2回（2人）なら low は [X]（再生回数ではなく人数）', JSON.stringify(o.low) === JSON.stringify([X]), o.low);
  // ログの行を消すと low も変わる（5分のキャッシュのあと）
  E.sheets['再生ログ'].data.splice(1);
  E.post({ t: 'view', u: X, d: DEV(1) });
  E.post({ t: 'view', u: X, d: DEV(5) });
  E.clock.now += 6 * 60 * 1000;
  o = JSON.parse(E.ctx.doGet().body);
  ok('R45 再生ログの行を消すと、low もログに合わせて変わる（X=2人・Y=0人 → low は [Y]）', JSON.stringify(o.low) === JSON.stringify([Y]), o.low);
  ok('R45 doGet は「集計」の数式の値を読まない（集計の C 列を数字に書き換えても low は再生ログのまま）', (() => { E.sheets['集計'].data.slice(1).forEach(r => { r[2] = r[0] === Y ? 999 : 0; }); E.clock.now += 6 * 60 * 1000; return JSON.parse(E.ctx.doGet().body).low.join() === Y; })());
}

/* ---------- doGet は件数を返さない ---------- */
{
  const many = Array.from({ length: 12 }, (_, i) => ({ url: YT(600 + i), name: 'テスト' + i, x: '' }));
  const E = makeEnv({ listItems: many });
  E.ctx.setupStats();
  many.forEach((it, i) => { for (let k = 0; k <= i; k++) E.post({ t: 'view', u: it.url, d: DEV(700 + k) }); E.clock.now += 61 * 1000; });
  E.post({ t: 'like', u: many[0].url, d: DEV(700) });
  E.clock.now += 6 * 60 * 1000;
  const body = E.ctx.doGet().body;
  const o = JSON.parse(body);
  ok('R45 doGet：キーは updated と low だけ', Object.keys(o).sort().join(',') === 'low,updated', Object.keys(o));
  ok('R45 doGet：low は動画URLの文字列だけ（件数・人数・端末ID を返さない）', Array.isArray(o.low) && o.low.length > 0 && o.low.every(u => typeof u === 'string' && many.some(it => it.url === u)) && !/:\s*\d/.test(body.replace(/"updated":"[^"]*"/, '')) && !body.includes('0f0e0d0c') && !/"(views|count|listeners|likes|n)"/.test(body), body);
  ok('R45 doGet：聴いた人数の少ない作品（12作品が1〜12人 → 下から3割＝4作品：1〜4人）', o.low.length === 4 && o.low.every(u => Number(u.slice(-3)) <= 603), o.low);
}

/* ---------- ファイルの中身 ---------- */
{
  ok('R45 ファイル：10分ルール（ST_VIEW_WINDOW_SECONDS・st_view_）がない', !/ST_VIEW_WINDOW_SECONDS|st_view_/.test(src));
  ok('R45 ファイル：数式を setFormulas で入れる・COUNTUNIQUEIFS・COUNTIF・MAXIFS を使う', /\.setFormulas\(/.test(src) && /COUNTUNIQUEIFS\(/.test(src) && /COUNTIF\(/.test(src) && /MAXIFS\(/.test(src));
  ok('R45 ファイル：stRecord_ は「集計」（ST_SHEET）に触らない', (() => { const m = src.match(/function stRecord_\([\s\S]*?\n}\n/); return !!m && !/ST_SHEET\b|stRows_/.test(m[0]); })());
}

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
