/**
 * 歌魂GP「発掘」ページの集計用 Apps Script（R-039-f / R-039-g、D-055）
 *
 * 使い方は同じフォルダの README-stats.md を見てください。
 * このスクリプトは「集計用のスプレッドシート」（エントリー／審査シートとは別のファイル）に紐づけて使います。
 * シートの ID はここに書きません（getActiveSpreadsheet を使う）。
 *
 * ページから受け取るもの（doPost）: {"t":"view"|"like","u":"動画URL","d":"端末ID（匿名の乱数）"} だけ。
 *   名前・X・IP などは受け取りません（Apps Script では IP も取れません）。
 * ページに返すもの: doPost は {"ok":true} だけ。doGet は {"updated":…,"low":[動画URL…]} だけ（件数は返しません）。
 * エントリーのリストは、発掘 GAS（hakkutsu.gs）のウェブアプリの URL（HK_LIST_URL）から読むだけです。
 * エントリーシート・審査シートには一切アクセスしません。
 */

/* ===================== 設定 ===================== */

/** 発掘 GAS（hakkutsu.gs）をウェブアプリとして公開した URL（…/exec）。ここだけ書き換えてください */
var HK_LIST_URL = '';

var ST_SHEET = '集計';
var ST_LOG_SHEET = 'これ好きログ';
var ST_HEADER = ['動画URL', '投稿者名', '表示回数', 'これ好き！', '最終更新'];
var ST_LOG_HEADER = ['日時', '動画URL', '端末ID'];

/** リスト（発掘 GAS の出力）を覚えておく秒数（10分） */
var ST_LIST_CACHE_SECONDS = 600;
/** 同じ端末・同じ作品の「表示」を数えない間隔（秒、10分） */
var ST_VIEW_WINDOW_SECONDS = 600;
/** 1つの端末ID から1分間に受け付ける送信の数。超えた分は捨てる */
var ST_RATE_PER_MINUTE = 30;
/** doGet（表示回数が少ない作品の一覧）を覚えておく秒数（5分） */
var ST_LOW_CACHE_SECONDS = 300;
/** 「表示回数が少ない作品」として返す割合（下から3割） */
var ST_LOW_RATIO = 0.3;

/* ===================== 形のチェック ===================== */

var ST_YT_RE = /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/;
var ST_NICO_RE = /^https:\/\/www\.nicovideo\.jp\/watch\/(?:sm|so|nm)[0-9]{1,12}$/;
/** 端末ID：ページが crypto.randomUUID などで作る乱数（英数字とハイフン 16〜64 文字） */
var ST_DEVICE_RE = /^[A-Za-z0-9-]{16,64}$/;

function stIsVideoUrl_(u) { return typeof u === 'string' && (ST_YT_RE.test(u) || ST_NICO_RE.test(u)); }
function stIsDevice_(d) { return typeof d === 'string' && ST_DEVICE_RE.test(d); }

/** 本文（text/plain の JSON）を読む。形が違えば null */
function stParse_(text) {
  if (typeof text !== 'string' || text.length > 400) return null;
  var o;
  try { o = JSON.parse(text); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  var keys = Object.keys(o).sort().join(',');
  if (keys !== 'd,t,u') return null;                      // {t,u,d} 以外のものが入っていたら捨てる
  if (o.t !== 'view' && o.t !== 'like') return null;
  if (!stIsVideoUrl_(o.u) || !stIsDevice_(o.d)) return null;
  return { t: o.t, u: o.u, d: o.d };
}

/* ===================== エントリーのリスト（発掘 GAS から） ===================== */

var stListMemo_ = null;

/** { 動画URL: 投稿者名 } を返す。読めないときは null（そのときは何も数えない） */
function stList_() {
  if (stListMemo_) return stListMemo_;
  var cache = CacheService.getScriptCache();
  var hit = cache.get('st_list_v1');
  if (hit) {
    try { stListMemo_ = JSON.parse(hit); return stListMemo_; } catch (e) {}
  }
  if (!HK_LIST_URL) return null;
  var res;
  try {
    res = UrlFetchApp.fetch(HK_LIST_URL, { muteHttpExceptions: true, followRedirects: true });
  } catch (e) {
    console.error('リストを読めませんでした');
    return null;
  }
  if (res.getResponseCode() !== 200) return null;
  var o;
  try { o = JSON.parse(res.getContentText()); } catch (e) { return null; }
  if (!o || !Array.isArray(o.items) || !o.items.length) return null;
  var map = {};
  o.items.forEach(function (it) {
    if (it && stIsVideoUrl_(it.url)) map[it.url] = typeof it.name === 'string' ? it.name.slice(0, 80) : '';
  });
  stListMemo_ = map;
  try { cache.put('st_list_v1', JSON.stringify(map), ST_LIST_CACHE_SECONDS); } catch (e) { /* 大きすぎるときは毎回読む */ }
  return map;
}

/* ===================== シート ===================== */

function stSheet_(name, header) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (sh.getLastRow() < 1) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
  }
  return sh;
}

/** 「集計」と「これ好きログ」を作る（エディタから1回だけ実行） */
function setupStats() {
  var sh = stSheet_(ST_SHEET, ST_HEADER);
  sh.getRange(1, 1, 1, ST_HEADER.length).setValues([ST_HEADER]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 320); sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 90); sh.setColumnWidth(4, 90); sh.setColumnWidth(5, 160);
  var log = stSheet_(ST_LOG_SHEET, ST_LOG_HEADER);
  log.getRange(1, 1, 1, ST_LOG_HEADER.length).setValues([ST_LOG_HEADER]).setFontWeight('bold');
  log.setFrozenRows(1);
  log.setColumnWidth(1, 160); log.setColumnWidth(2, 320); log.setColumnWidth(3, 300);
  var n = HK_LIST_URL ? syncStatsList() : 0;
  // 並べ替え・絞り込み用のフィルタ。あとから足される行も入るよう、シートの最後の行まで（既定 1000 行）
  if (!sh.getFilter()) sh.getRange(1, 1, Math.max(sh.getMaxRows(), 1000), ST_HEADER.length).createFilter();
  console.log('「' + ST_SHEET + '」と「' + ST_LOG_SHEET + '」を用意しました。' +
    (HK_LIST_URL ? '作品の行を ' + n + ' 件足しました。' : 'HK_LIST_URL が空なので、作品の行は、ページから送られてきたときに足されます。'));
}

/** エントリーのリストにある作品のうち、「集計」にまだ無いものを 0 件の行として足す。投稿者名も新しくする */
function syncStatsList() {
  stListMemo_ = null;
  CacheService.getScriptCache().remove('st_list_v1');
  var list = stList_();
  if (!list) throw new Error('リストを読めませんでした。HK_LIST_URL（発掘 GAS の …/exec）を確かめてください。');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = stSheet_(ST_SHEET, ST_HEADER);
    var rows = stRows_(sh);
    var add = [];
    Object.keys(list).forEach(function (u) {
      var r = rows.index[u];
      if (r) { if (rows.values[r - 2][1] !== list[u]) sh.getRange(r, 2).setValue(list[u]); }
      else add.push([u, list[u], 0, 0, '']);
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, ST_HEADER.length).setValues(add);
    return add.length;
  } finally { lock.releaseLock(); }
}

/** 「集計」の全行と { 動画URL: 行番号 } */
function stRows_(sh) {
  var last = sh.getLastRow();
  var values = last >= 2 ? sh.getRange(2, 1, last - 1, ST_HEADER.length).getValues() : [];
  var index = {};
  values.forEach(function (row, i) { if (row[0]) index[String(row[0])] = i + 2; });
  return { values: values, index: index };
}

/* ===================== 送信を受ける（ページから） ===================== */

function stOk_() {
  return ContentService.createTextOutput('{"ok":true}').setMimeType(ContentService.MimeType.JSON);
}

/** 記録する（成功したら 'view' / 'like'、数えなかったら理由の文字列）。テスト・確認用に結果を返す */
function stRecord_(msg, now) {
  var cache = CacheService.getScriptCache();
  // いたずら対策：1つの端末ID から1分に ST_RATE_PER_MINUTE 回まで
  var rk = 'st_rate_' + msg.d + '_' + Math.floor(now.getTime() / 60000);
  var n = Number(cache.get(rk) || 0) + 1;
  cache.put(rk, String(n), 120);
  if (n > ST_RATE_PER_MINUTE) return 'rate';

  var list = stList_();
  if (!list) return 'nolist';
  if (!Object.prototype.hasOwnProperty.call(list, msg.u)) return 'notlisted';

  var vk = 'st_view_' + msg.d + '_' + msg.u;
  if (msg.t === 'view') {
    if (cache.get(vk)) return 'view-repeat';               // 同じ端末・同じ作品は10分に1回まで
  }
  var log = null;
  if (msg.t === 'like') {
    log = stSheet_(ST_LOG_SHEET, ST_LOG_HEADER);
    var lk = 'st_like_' + msg.d + '_' + msg.u;
    if (cache.get(lk)) return 'like-repeat';
    var last = log.getLastRow();
    if (last >= 2) {
      var past = log.getRange(2, 2, last - 1, 2).getValues();
      for (var i = 0; i < past.length; i++) {
        if (String(past[i][0]) === msg.u && String(past[i][1]) === msg.d) { cache.put(lk, '1', 21600); return 'like-repeat'; }
      }
    }
  }

  var sh = stSheet_(ST_SHEET, ST_HEADER);
  var rows = stRows_(sh);
  var r = rows.index[msg.u];
  if (!r) {
    r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, ST_HEADER.length).setValues([[msg.u, list[msg.u], 0, 0, '']]);
  }
  var col = msg.t === 'view' ? 3 : 4;
  var cell = sh.getRange(r, col);
  cell.setValue((Number(cell.getValue()) || 0) + 1);
  sh.getRange(r, 5).setValue(now);
  if (msg.t === 'view') cache.put(vk, '1', ST_VIEW_WINDOW_SECONDS);
  else {
    log.getRange(log.getLastRow() + 1, 1, 1, 3).setValues([[now, msg.u, msg.d]]);
    cache.put('st_like_' + msg.d + '_' + msg.u, '1', 21600);
  }
  return msg.t;
}

function doPost(e) {
  try {
    var msg = stParse_(e && e.postData ? e.postData.contents : '');
    if (!msg) return stOk_();                               // 形が違うものは黙って捨てる
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return stOk_();               // 混んでいるときは捨てる（件数は参考値）
    try { stRecord_(msg, new Date()); } finally { lock.releaseLock(); }
  } catch (err) {
    console.error('doPost failed: ' + (err && err.message));
  }
  return stOk_();                                           // 何が起きても、件数などは返さない
}

/* ===================== 表示回数が少ない作品の一覧（ページが読む） ===================== */

/**
 * @param {Object} list { 動画URL: 名前 }（いまのエントリー）
 * @param {Object} views { 動画URL: 表示回数 }（「集計」に無い作品は 0）
 * @return {Array<string>} 下から ST_LOW_RATIO の作品＋表示回数が最小の作品すべて（順番はシャッフル）
 */
function buildLowList(list, views) {
  var urls = Object.keys(list || {});
  if (!urls.length) return [];
  var arr = urls.map(function (u) { return { u: u, v: Number(views[u]) || 0, r: Math.random() }; });
  arr.sort(function (a, b) { return a.v - b.v || a.r - b.r; });   // 同じ回数どうしはランダム
  var k = Math.max(1, Math.ceil(arr.length * ST_LOW_RATIO));
  var min = arr[0].v;
  var out = arr.filter(function (x, i) { return i < k || x.v === min; }).map(function (x) { return x.u; });
  for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}

function doGet() {
  var body;
  try {
    var cache = CacheService.getScriptCache();
    body = cache.get('st_low_v1');
    if (!body) {
      var list = stList_() || {};
      var views = {};
      var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ST_SHEET);
      if (sh) stRows_(sh).values.forEach(function (row) { views[String(row[0])] = Number(row[2]) || 0; });
      body = JSON.stringify({ updated: new Date().toISOString(), low: buildLowList(list, views) });
      try { cache.put('st_low_v1', body, ST_LOW_CACHE_SECONDS); } catch (e) {}
    }
  } catch (err) {
    console.error('doGet failed: ' + (err && err.message));
    body = JSON.stringify({ updated: new Date().toISOString(), low: [] });
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== 確認用 ===================== */

/** リストが読めるか・作品の数・集計の行数だけをログに出す（名前や URL は出さない） */
function testStats() {
  stListMemo_ = null;
  CacheService.getScriptCache().remove('st_list_v1');
  var list = stList_();
  console.log('HK_LIST_URL: ' + (HK_LIST_URL ? '設定あり' : '空') + ' / リスト: ' + (list ? Object.keys(list).length + ' 作品' : '読めない'));
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ST_SHEET);
  console.log('「' + ST_SHEET + '」の行数: ' + (sh ? Math.max(0, sh.getLastRow() - 1) : 'シートなし（setupStats を実行してください）'));
}

/** キャッシュ（リスト・少ない作品の一覧）を今すぐ消す */
function clearStatsCache() {
  var c = CacheService.getScriptCache();
  c.remove('st_list_v1'); c.remove('st_low_v1');
  console.log('キャッシュを消しました。');
}
