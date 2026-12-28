// hakkutsu.gs の正規化・リスト作成・フォーム用正規表現のテスト（R-028 / R-029）
// 使い方: node _project/gas/test-normalize.mjs   （どこから実行しても可）
// 値はすべて架空（形だけ実データに合わせたもの）。実在の応募データは使わない。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'hakkutsu.gs'), 'utf8');

// GAS の外部サービスの代わり（doGet・testList のテスト用）
const logs = [];
let sheetValues = null, excludeValues = null, dupValues = null, cacheStore = {}, throwOnRead = false;
const fakeSheet = vals => ({
  getDataRange: () => ({ getDisplayValues: () => vals }),
  getLastRow: () => vals.length,
  getRange: (r, c, n) => ({ getDisplayValues: () => vals.slice(r - 1, r - 1 + n).map(row => [row[c - 1]]) }),
});
const ctx = {
  console: { log: s => logs.push(String(s)), error: s => logs.push('ERR ' + s) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ({
    getSheetByName: n => {
      if (throwOnRead) throw new Error('boom secret detail');
      if (n === '回答生データ（いじらない）') return sheetValues && fakeSheet(sheetValues);
      if (n === '発掘_除外') return excludeValues && fakeSheet(excludeValues.map(v => [v]));
      if (n === '重複判定') return dupValues && fakeSheet(dupValues);
      return null;
    },
  }) },
  CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = v; }, remove: k => { delete cacheStore[k]; } }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: body => ({ body, setMimeType(m) { this.mime = m; return this; } }) },
};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'hakkutsu.gs' });
const G = ctx;

let pass = 0, fail = 0;
function eq(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  ← got ${JSON.stringify(got)} / want ${JSON.stringify(want)}`}`);
}

const ID = 'AAAAAAAAAAA', ID2 = 'Ab-_9zZ_x-1';
const YT = id => `https://www.youtube.com/watch?v=${id}`;
const NICO = n => `https://www.nicovideo.jp/watch/${n}`;

/* ---------- 動画URL の正規化 ---------- */
const urlCases = [
  [`https://youtu.be/${ID}`, YT(ID)],
  [`https://youtu.be/${ID}?si=xxxx`, YT(ID)],
  [`https://youtu.be/${ID}?si=xxxx `, YT(ID)],
  [`https://youtu.be/${ID}?si=xxxx　`, YT(ID)],
  [`https://www.youtube.com/watch?v=${ID}`, YT(ID)],
  [`youtu.be/${ID}`, YT(ID)],
  [`https://youtu.be/${ID2}`, YT(ID2)],
  [`https://www.youtube.com/watch?v=${ID2}&t=30s`, YT(ID2)],
  [`https://www.youtube.com/watch?feature=share&v=${ID2}`, YT(ID2)],
  [`https://m.youtube.com/watch?v=${ID}`, YT(ID)],
  [`https://music.youtube.com/watch?v=${ID}&si=x`, YT(ID)],
  [`https://youtube.com/shorts/${ID}?feature=share`, YT(ID)],
  [`https://www.youtube.com/live/${ID}?si=x`, YT(ID)],
  [`https://www.youtube.com/embed/${ID}`, YT(ID)],
  [`　ｈｔｔｐｓ：／／ｙｏｕｔｕ．ｂｅ／${ID}　`, YT(ID)],
  [`Https://Youtu.be/${ID}`, YT(ID)],
  [`  https://youtu.be/${ID}\n`, YT(ID)],
  [`https://www.nicovideo.jp/watch/sm12345678`, NICO('sm12345678')],
  [`https://www.nicovideo.jp/watch/sm12345678?ref=nicoiphone_other`, NICO('sm12345678')],
  [`https://www.nicovideo.jp/watch/sm12345678?ref=androidapp_other`, NICO('sm12345678')],
  [`https://sp.nicovideo.jp/watch/sm12345678?ref=x`, NICO('sm12345678')],
  [`https://nico.ms/sm12345678`, NICO('sm12345678')],
  [`nicovideo.jp/watch/so12345678`, NICO('so12345678')],
  [`https://www.nicovideo.jp/watch/nm1234567`, NICO('nm1234567')],
  // セルに URL が2つ → 最初の有効なもの
  [`https://youtu.be/${ID} https://youtu.be/${ID2}`, YT(ID)],
  [`https://youtu.be/${ID}https://youtu.be/${ID2}`, YT(ID)],
  [`ソロ→https://www.nicovideo.jp/watch/sm111 コラボ→https://youtu.be/${ID2}`, NICO('sm111')],
  [`https://example.com/page https://youtu.be/${ID2}`, YT(ID2)],
  // ダメな入力
  ['よろしくお願いします', ''],
  ['', ''],
  [null, ''],
  ['   ', ''],
  ['https://example.com/watch?v=AAAAAAAAAAA', ''],
  ['https://www.tiktok.com/@abc/video/1234567890', ''],
  ['https://x.com/abc/status/1234567890', ''],
  ['https://notyoutube.com/watch?v=AAAAAAAAAAA', ''],
  ['https://youtu.be/AAAAAAAAAA', ''],          // 10文字
  ['https://youtu.be/AAAAAAAAAAAA', ''],        // 12文字
  ['https://www.youtube.com/@channel', ''],
  ['https://www.nicovideo.jp/user/12345', ''],
  ['https://www.nicovideo.jp/watch/lv12345', ''],
];
for (const [inp, want] of urlCases) eq(`url ${JSON.stringify(inp)}`, G.normalizeVideoUrl(inp), want);

/* ---------- X の正規化 ---------- */
const xCases = [
  ['@abc_123', 'abc_123'],
  ['＠abc', 'abc'],
  ['@ abc', 'abc'],
  ['@yu_ka.abc', ''],                       // 「.」は X で使えない → 空
  ['abc', 'abc'],
  [' @ABC_def ', 'ABC_def'],
  ['https://x.com/abc_123?s=21', 'abc_123'],
  ['https://twitter.com/abc', 'abc'],
  ['https://mobile.twitter.com/abc/status/1', 'abc'],
  ['x.com/@abc', 'abc'],
  ['@abcdefghijklmnop', ''],                // 16文字
  ['@abc（サブ垢）', ''],
  ['', ''],
  ['よろしくお願いします', ''],
  ['https://x.com/i/status/1', ''],
];
for (const [inp, want] of xCases) eq(`x ${JSON.stringify(inp)}`, G.normalizeXHandle(inp), want);

/* ---------- リスト作成 ---------- */
const HEADER = ['タイムスタンプ', '活動者名', 'よみがな', 'X ID (@からご入力ください。 例：@SASAKANIKAMA  )', '応募作品の【YouTube or ニコ動リンク】',
  '応募条件1', '応募条件2', 'エントリーを希望する審査員特別賞', '応募作品を、歌魂GPの結果発表配信や公式Xで紹介（再生・URL掲載）することに同意しますか？', 'その他1', 'その他2'];
const row = (ts, name, x, url, consent = '同意します', yomi = 'てすと') => [ts, name, yomi, x, url, 'はい', 'はい', '賞A', consent, '', ''];
const rows = [
  HEADER,
  row('2026/1/1 10:00', ' テスト歌い手A ', '@test_a', `https://youtu.be/${ID}?si=zz `),
  row('2026/1/1 11:00', 'テスト歌い手B', '＠test_b', 'https://www.nicovideo.jp/watch/sm12345678?ref=nicoiphone_other'),
  row('2026/1/1 12:00', 'テスト歌い手C', '@te.st', `https://www.youtube.com/watch?v=${ID2}`),       // X 無効 → x=''
  row('2026/1/1 13:00', 'テスト歌い手D', '@test_d', 'よろしくお願いします'),                         // 動画URL無効
  row('2026/1/1 14:00', '', '@test_e', 'https://youtu.be/BBBBBBBBBBB'),                              // 名前空
  row('2026/1/1 15:00', 'テスト歌い手F', '@test_f', 'https://youtu.be/CCCCCCCCCCC', ''),            // 同意なし
  row('2026/1/1 16:00', 'テスト歌い手A2', '@test_a', `youtu.be/${ID}`),                               // 重複 → 後の行を採用
  row('2026/1/1 17:00', 'テスト歌い手G', '@test_g', 'https://youtu.be/DDDDDDDDDDD'),                 // 除外（URL）
  row('2026/1/1 18:00', 'テスト歌い手H', '@Test_H', 'https://youtu.be/EEEEEEEEEEE'),                 // 除外（X ID・大文字小文字違い）
  ['', '', '', '', '', '', '', '', '', '', ''],
];
const EXCLUDE = ['除外する動画URL か X ID', 'https://youtu.be/DDDDDDDDDDD?si=1', '@test_h'];
const r1 = G.buildHakkutsuList(rows, EXCLUDE, { requireConsent: true });
eq('list items', JSON.parse(JSON.stringify(r1.items)), [
  { url: NICO('sm12345678'), name: 'テスト歌い手B', x: 'https://x.com/test_b' },
  { url: YT(ID2), name: 'テスト歌い手C', x: '' },
  { url: YT(ID), name: 'テスト歌い手A2', x: 'https://x.com/test_a' },
]);
// R-029 で stats に dupInvalid / xFromDup / dupSheet を追加（重複判定シートを渡さないときは 0 / 0 / false。元の数はそのまま）
eq('list stats', JSON.parse(JSON.stringify(r1.stats)), { rows: 9, noName: 1, noVideo: 1, noConsent: 1, dupInvalid: 0, duplicate: 1, excluded: 2, xEmpty: 1, xFromDup: 0, items: 3, dupSheet: false });
eq('items のキーは url/name/x だけ', [...new Set(r1.items.flatMap(o => Object.keys(o)))].sort(), ['name', 'url', 'x']);
const r2 = G.buildHakkutsuList(rows, [], { requireConsent: false });
eq('同意の絞り込みを切ると同意なしも載る', r2.items.some(i => i.name === 'テスト歌い手F'), true);
eq('除外シートなし', r2.stats.excluded, 0);
// 見出しが変わっても語で探す（列の順番を入れ替え）
const perm = [8, 4, 1, 3, 0, 2, 5, 6, 7, 9, 10];
const shuffled = rows.map(r => perm.map(i => r[i]));
eq('列の順番が変わっても同じ結果', JSON.parse(JSON.stringify(G.buildHakkutsuList(shuffled, EXCLUDE, { requireConsent: true }).items)), JSON.parse(JSON.stringify(r1.items)));
// 見出しが見つからないときは B/D/E/I
const noHeader = [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], row('t', 'テスト歌い手Z', '@zz', `https://youtu.be/${ID}`)];
eq('見出しが無いときは B/D/E/I', JSON.parse(JSON.stringify(G.buildHakkutsuList(noHeader, [], { requireConsent: true }).items)), [{ url: YT(ID), name: 'テスト歌い手Z', x: 'https://x.com/zz' }]);
// 応募条件の列にも「同意」がある場合でも、「紹介」を含む列を同意列にする
const h2 = HEADER.slice(); h2[5] = '応募規約に同意しますか';
const rows2 = [h2, row('t', 'テスト歌い手Y', '@yy', `https://youtu.be/${ID}`, 'いいえ')];
rows2[1][5] = '同意します';
eq('同意列は「紹介」を含む列を優先', G.buildHakkutsuList(rows2, [], { requireConsent: true }).items.length, 0);

/* ---------- doGet ---------- */
sheetValues = rows; excludeValues = EXCLUDE; cacheStore = {};
const out = JSON.parse(G.doGet().body);
eq('doGet のキー', Object.keys(out).sort(), ['items', 'updated']);
eq('doGet updated は ISO 時刻', /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(out.updated), true);
eq('doGet items', out.items, JSON.parse(JSON.stringify(r1.items)));
eq('doGet に行番号・タイムスタンプ・よみがな・賞が出ない', /2026\/1\/1|てすと|賞A|はい/.test(G.doGet().body), false);
sheetValues = [HEADER]; // キャッシュが効いているので前の結果のまま
eq('doGet はキャッシュを使う', JSON.parse(G.doGet().body).items.length, 3);
G.clearHakkutsuCache();
eq('キャッシュを消すと読み直す', JSON.parse(G.doGet().body).items.length, 0);
cacheStore = {}; throwOnRead = true;
const errBody = G.doGet().body;
eq('エラー時は items:[] だけ', JSON.parse(errBody).items, []);
eq('エラーの詳細はページに出ない', errBody.includes('boom'), false);
throwOnRead = false;

/* ---------- testList は件数だけ ---------- */
sheetValues = rows; excludeValues = EXCLUDE; logs.length = 0;
G.testList();
const logText = logs.join('\n');
eq('testList に件数が出る', /ページに載る作品: 3 件/.test(logText), true);
eq('testList に名前・URL が出ない', /テスト歌い手|youtu|nicovideo|test_/.test(logText), false);

/* ---------- フォーム用の正規表現 ---------- */
const urlRe = new RegExp(G.HK_FORM_URL_PATTERN);
const xRe = new RegExp(G.HK_FORM_X_PATTERN);
eq('フォームの正規表現に先読み・後読みが無い（Google フォームで使える）', /\(\?[=!<]/.test(G.HK_FORM_URL_PATTERN + G.HK_FORM_X_PATTERN), false);
const urlOk = [
  `https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=xxxx`, `https://youtu.be/${ID}?si=xxxx `, `https://youtu.be/${ID}?si=xxxx　`,
  `https://www.youtube.com/watch?v=${ID}`, `youtu.be/${ID}`, `https://youtu.be/${ID2}`, `http://youtu.be/${ID}`,
  `https://www.youtube.com/watch?v=${ID2}&t=30s`, `https://www.youtube.com/watch?feature=share&v=${ID}`,
  `https://m.youtube.com/watch?v=${ID}`, `https://music.youtube.com/watch?v=${ID}`, `https://youtube.com/shorts/${ID}?feature=share`,
  `https://www.youtube.com/live/${ID}`, `https://www.youtube.com/embed/${ID}`, `Https://Youtu.be/${ID}`, `Youtu.be/${ID}`,
  `www.youtube.com/watch?v=${ID}`, ` https://youtu.be/${ID}`,
  'https://www.nicovideo.jp/watch/sm12345678', 'https://www.nicovideo.jp/watch/sm12345678?ref=nicoiphone_other',
  'https://www.nicovideo.jp/watch/sm12345678?ref=androidapp_other', 'https://sp.nicovideo.jp/watch/sm12345678',
  'https://nico.ms/sm12345678', 'nicovideo.jp/watch/so12345678', 'www.nicovideo.jp/watch/nm1234567',
];
const urlNg = [
  'よろしくお願いします', '', 'https://example.com/', 'https://example.com/watch?v=AAAAAAAAAAA', 'https://www.tiktok.com/@abc/video/1',
  'https://x.com/abc/status/1', 'https://notyoutube.com/watch?v=AAAAAAAAAAA', 'https://youtu.be/AAAAAAAAAA', 'https://youtu.be/AAAAAAAAAAAA',
  'https://www.youtube.com/@channel', 'https://www.nicovideo.jp/user/12345', 'https://www.nicovideo.jp/watch/lv12345',
  `https://youtu.be/${ID} https://youtu.be/${ID2}`, `https://youtu.be/${ID}https://youtu.be/${ID2}`,
  `動画はこちら https://youtu.be/${ID}`, `https://youtu.be/${ID} よろしくお願いします`, `https://youtu.be/${ID}\nhttps://youtu.be/${ID2}`,
  `ｈｔｔｐｓ：／／youtu.be/${ID}`,
];
for (const s of urlOk) eq(`form url OK ${JSON.stringify(s)}`, urlRe.test(s), true);
for (const s of urlNg) eq(`form url NG ${JSON.stringify(s)}`, urlRe.test(s), false);
// フォームで通るものは、GAS の正規化でも必ず動画URLになる
for (const s of urlOk) eq(`form OK → 正規化できる ${JSON.stringify(s)}`, G.normalizeVideoUrl(s) !== '', true);
// R-029-c で緩めた（元は 'abc'・'@ abc' を弾いていた。@ なし・@ の後ろの空白は通すように変更）
const xOk = ['@abc_123', '＠abc', '@A', '@abcdefghijklmno', ' @abc ', 'abc', '@ abc', 'abc_123', 'abcdefghijklmno', '　＠　Test_9　', '\t@abc\t', 'ABC'];
const xNg = ['@yu_ka.abc', 'yu_ka.abc', '@abcdefghijklmnop', 'abcdefghijklmnop', 'https://x.com/abc', 'x.com/abc', 'twitter.com/abc', '@', '＠', '@あいう', 'あいう', '',
  '   ', 'よろしくお願いします', 'abc def', '@abc よろしく', 'XのIDは@abcです', '@@abc', '@abc@', 'ａｂｃ', '@abc-1', '@abc!', '@abc\n@def'];
for (const s of xOk) eq(`form x OK ${JSON.stringify(s)}`, xRe.test(s), true);
for (const s of xNg) eq(`form x NG ${JSON.stringify(s)}`, xRe.test(s), false);

// フォームで通るものは、GAS の正規化でも必ず X ID になる（重複判定 B列の処理と同じく @・空白・全角＠を除いて正規化）
for (const s of xOk) eq(`form x OK → 正規化できる ${JSON.stringify(s)}`, G.normalizeXHandle(s) !== '', true);
// 重複判定 B列の数式（LOWER(REGEXREPLACE(TO_TEXT(D), "[@＠\s　]", ""))）を通した値も、正規化で X ID になる
const sheetB = v => v.replace(/[@＠\s　]/g, '').toLowerCase();
for (const s of xOk) eq(`form x OK → B列の値 → 正規化できる ${JSON.stringify(s)}`, G.normalizeXHandle(sheetB(s)) === sheetB(s), true);
eq('X の正規表現に先読み・後読み・後方参照が無い（RE2）', /\(\?[=!<]|\\[1-9]/.test(G.HK_FORM_X_PATTERN), false);

/* ---------- R-029: 重複判定シート ---------- */
// 回答シート（架空）。X ID 列はわざと崩した値にしておき、B列から取られることを確かめる
const dRows = [
  HEADER,
  row('2026/1/2 10:00', 'テスト歌い手P', 'よろしくお願いします', 'https://youtu.be/PPPPPPPPPPP'),     // No.1 回答の X は文章 → B列 'test_p' を使う
  row('2026/1/2 11:00', 'テスト歌い手Q', '@ Test_Q', 'https://youtu.be/QQQQQQQQQQQ'),               // No.2 D=TRUE → 載せない
  row('2026/1/2 12:00', 'テスト歌い手R', '@test_r', 'https://www.nicovideo.jp/watch/sm22222222'),   // No.3 B列が使えない値 → x=''
  row('2026/1/2 13:00', 'テスト歌い手S', 'test_s', 'https://youtu.be/SSSSSSSSSSS'),                 // No.4 重複判定シートに行が無い → 回答の列から
  row('2026/1/2 14:00', 'テスト歌い手T', '@x_t', 'https://youtu.be/TTTTTTTTTTT', ''),               // No.5 同意なし（D=TRUE でもない）
  row('2026/1/2 15:00', 'テスト歌い手U', '＠ＴＥＳＴ＿Ｕ', 'https://youtu.be/UUUUUUUUUUU'),            // No.6 B列 'test_u'
];
const DUP_HEADER = ['エントリーNo.', 'X ID（@・空白・大文字小文字の違いを除いたもの）', '同じX IDの最新エントリーNo.', '重複のため無効'];
const dDup = [
  DUP_HEADER,
  ['1', 'test_p', '1', 'FALSE'],
  ['2', 'test_q', '7', 'TRUE'],
  ['3', 'test.r', '3', 'FALSE'],
  ['5', 'x_t', '5', 'FALSE'],
  ['6', 'test_u', '6', 'FALSE'],
  ['', '', '', ''],
];
const d1 = G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: dDup });
eq('重複判定: items（B列から X・D=TRUE を除外・シートに無い行は回答から）', JSON.parse(JSON.stringify(d1.items)), [
  { url: YT('PPPPPPPPPPP'), name: 'テスト歌い手P', x: 'https://x.com/test_p' },
  { url: NICO('sm22222222'), name: 'テスト歌い手R', x: '' },
  { url: YT('SSSSSSSSSSS'), name: 'テスト歌い手S', x: 'https://x.com/test_s' },
  { url: YT('UUUUUUUUUUU'), name: 'テスト歌い手U', x: 'https://x.com/test_u' },
]);
eq('重複判定: D=TRUE の行（テスト歌い手Q）が載らない', d1.items.some(i => i.name === 'テスト歌い手Q'), false);
eq('重複判定: stats', [d1.stats.dupInvalid, d1.stats.xFromDup, d1.stats.dupSheet, d1.stats.noConsent, d1.stats.items], [1, 3, true, 1, 4]);
eq('重複判定: D=TRUE は同意の絞り込みを切っても載らない',
  G.buildHakkutsuList(dRows, [], { requireConsent: false, dupValues: dDup }).items.map(i => i.name),
  ['テスト歌い手P', 'テスト歌い手R', 'テスト歌い手S', 'テスト歌い手T', 'テスト歌い手U']);
// D列の表示が小文字・空白付きでも TRUE とみなす
const dDup2 = dDup.map((r, i) => i === 2 ? ['2', 'test_q', '7', ' true '] : r);
eq('重複判定: D列 " true " も無効扱い', G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: dDup2 }).stats.dupInvalid, 1);
// 見出しの語で探す（列の並びを入れ替えても同じ）
const dPerm = [3, 2, 0, 1];
eq('重複判定: 列の並びが変わっても見出しで探す',
  JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: dDup.map(r => dPerm.map(i => r[i])) }).items)),
  JSON.parse(JSON.stringify(d1.items)));
// 重複判定シートが無い・列が見つからない → 元の処理（回答シートの X ID 列・D列での除外なし）
const fallbackWant = [
  { url: YT('PPPPPPPPPPP'), name: 'テスト歌い手P', x: '' },
  { url: YT('QQQQQQQQQQQ'), name: 'テスト歌い手Q', x: 'https://x.com/Test_Q' },
  { url: NICO('sm22222222'), name: 'テスト歌い手R', x: 'https://x.com/test_r' },
  { url: YT('SSSSSSSSSSS'), name: 'テスト歌い手S', x: 'https://x.com/test_s' },
  { url: YT('UUUUUUUUUUU'), name: 'テスト歌い手U', x: 'https://x.com/TEST_U' },
];
const noDup = G.buildHakkutsuList(dRows, [], { requireConsent: true });
eq('重複判定シートなし → 元の処理', JSON.parse(JSON.stringify(noDup.items)), fallbackWant);
eq('重複判定シートなし → stats', [noDup.stats.dupInvalid, noDup.stats.xFromDup, noDup.stats.dupSheet], [0, 0, false]);
eq('重複判定シートが見出しだけでも B列が見つかれば使う（全行シートに無い → 回答から）',
  JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: [DUP_HEADER] }).items)), fallbackWant);
const noXcol = dDup.map(r => [r[0], r[2], r[3]]);   // B列（X ID）を消した
eq('重複判定シートに X ID 列が無い → 元の処理', JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: noXcol }).items)), fallbackWant);
const noDcol = dDup.map(r => r.slice(0, 3));         // D列（重複）を消した
eq('重複判定シートに「重複」列が無い → 元の処理', JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: noDcol }).items)), fallbackWant);
eq('重複判定シートが空 → 元の処理', JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: [] }).items)), fallbackWant);
// C列「同じX IDの最新エントリーNo.」を「エントリーNo.」や「X ID」の列と取り違えない
const dupTrap = dDup.map(r => [r[2], r[0], r[1], r[3]]); dupTrap[0] = [DUP_HEADER[2], DUP_HEADER[0], DUP_HEADER[1], DUP_HEADER[3]];
eq('重複判定: C列（最新エントリーNo.）を取り違えない',
  JSON.parse(JSON.stringify(G.buildHakkutsuList(dRows, [], { requireConsent: true, dupValues: dupTrap }).items)), JSON.parse(JSON.stringify(d1.items)));
// 発掘_除外の X ID は B列の値でも効く
eq('重複判定: 発掘_除外の X ID（大文字）も B列の値で効く',
  G.buildHakkutsuList(dRows, ['@TEST_P'], { requireConsent: true, dupValues: dDup }).items.some(i => i.name === 'テスト歌い手P'), false);

// doGet / testList（vm のモックシートで）
sheetValues = dRows; excludeValues = null; dupValues = dDup; cacheStore = {};
const dOut = JSON.parse(G.doGet().body);
eq('doGet: 重複判定シートを読んで B列の X・D=TRUE 除外', dOut.items, JSON.parse(JSON.stringify(d1.items)));
eq('doGet: キーは url/name/x だけ', [...new Set(dOut.items.flatMap(o => Object.keys(o)))].sort(), ['name', 'url', 'x']);
cacheStore = {}; dupValues = null;
eq('doGet: 重複判定シートなし → 元の処理', JSON.parse(G.doGet().body).items, fallbackWant);
cacheStore = {}; dupValues = dDup; logs.length = 0;
G.testList();
const dLog = logs.join('\n');
eq('testList: X ID の取り方と重複無効の件数が出る', /X ID の取り方: 「重複判定」シート B 列/.test(dLog) && /重複のため無効（重複判定 D列） 1/.test(dLog), true);
eq('testList: 名前・URL・X ID が出ない', /テスト歌い手|youtu|nicovideo|test_|x_t/.test(dLog), false);
dupValues = null; logs.length = 0;
G.testList();
eq('testList: 重複判定シートなしのときはそう出る', /X ID の取り方: 回答シートの X ID 列/.test(logs.join('\n')), true);
dupValues = null;

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
