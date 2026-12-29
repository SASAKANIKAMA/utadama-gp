/**
 * 歌魂GP「発掘」ページの集計用 Apps Script（R-039-f / R-039-g、D-055。再生ログ・視聴者サマリーは R-041-a、D-058。
 * 「集計」をログから計算する形にしたのは R-045-a、D-061）
 *
 * 使い方は同じフォルダの README-stats.md を見てください。
 * このスクリプトは「集計用のスプレッドシート」（エントリー／審査シートとは別のファイル）に紐づけて使います。
 * シートの ID はここに書きません（getActiveSpreadsheet を使う）。
 *
 * ページから受け取るもの（doPost）: {"t":"view"|"like","u":"動画URL","d":"端末ID（匿名の乱数）"} だけ。
 *   名前・X・IP などは受け取りません（Apps Script では IP も取れません）。
 * doPost は「再生ログ」「これ好きログ」に1行足すだけです。「集計」の数字は、そのログから数式で計算します（R-045-a）。
 * ページに返すもの: doPost は {"ok":true} だけ。doGet は {"updated":…,"low":[動画URL…]} だけ（件数は返しません）。
 * エントリーのリストは、発掘 GAS（hakkutsu.gs）のウェブアプリの URL（HK_LIST_URL）から読むだけです。
 * エントリーシート・審査シートには一切アクセスしません。
 */

/* ===================== 設定 ===================== */

/** 発掘 GAS（hakkutsu.gs）をウェブアプリとして公開した URL（…/exec）。ここだけ書き換えてください */
var HK_LIST_URL = '';

var ST_SHEET = '集計';
var ST_LOG_SHEET = 'これ好きログ';
/** 「集計」の列。C〜E 列はログから計算する数式（stStatFormulas_）。A〜B 列だけが文字（作品のリストから） */
var ST_HEADER = ['動画URL', '投稿者名', '表示回数（聴いた人数）', 'これ好き！（件数）', '最終更新（ログの最新）'];
var ST_LOG_HEADER = ['日時', '動画URL', '端末ID'];
/** 再生ログ：再生が始まるたびに1行（くり返しも全部）。「集計」の表示回数（聴いた人数）と視聴者サマリーの元になる */
var ST_PLAY_SHEET = '再生ログ';
var ST_PLAY_HEADER = ['日時', '動画URL', '端末ID'];
/** 視聴者サマリー：updateViewerSummary が計算して書き込む（1時間ごとのトリガー＋メニューから今すぐ） */
var ST_SUM_SHEET = '視聴者サマリー';
/** 視聴者サマリーを自動で計算する間隔（時間） */
var ST_SUM_EVERY_HOURS = 1;
/** 日付の区切り（日本時間。日本には夏時間が無いので +9 時間で固定） */
var ST_TZ = 'Asia/Tokyo';
var ST_TZ_OFFSET_MS = 9 * 3600 * 1000;

/** リスト（発掘 GAS の出力）を覚えておく秒数（10分） */
var ST_LIST_CACHE_SECONDS = 600;
/** 1つの端末ID から1分間に受け付ける送信の数。超えた分は捨てる */
var ST_RATE_PER_MINUTE = 30;
/** doGet（表示回数が少ない作品の一覧）を覚えておく秒数（5分） */
var ST_LOW_CACHE_SECONDS = 300;
/** 「表示回数（聴いた人数）が少ない作品」として返す割合（下から3割） */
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

/**
 * 「集計」の r 行目の C〜E 列に入れる数式（R-045-a、D-061）。関数名は英語（スプレッドシートの言語に関係なく動く）。
 *   C 表示回数（聴いた人数）: 再生ログでその作品を再生した端末IDの種類の数（1人が何回聴いても1）
 *   D これ好き！（件数）    : これ好きログでのその作品の行数（like は端末×作品で1回なので、人数と同じ）
 *   E 最終更新（ログの最新）: 再生ログ・これ好きログでのその作品のいちばん新しい日時。どちらも0件なら空
 * $A は列だけ固定・行は相対なので、行を並べ替えても、その行の動画URLを指したままになる。
 */
function stStatFormulas_(r) {
  var a = '$A' + r;
  var P = "'" + ST_PLAY_SHEET + "'!", L = "'" + ST_LOG_SHEET + "'!";
  var last = 'MAX(MAXIFS(' + P + '$A:$A,' + P + '$B:$B,' + a + '),MAXIFS(' + L + '$A:$A,' + L + '$B:$B,' + a + '))';
  return [
    '=IF(' + a + '="","",COUNTUNIQUEIFS(' + P + '$C:$C,' + P + '$B:$B,' + a + '))',
    '=IF(' + a + '="","",COUNTIF(' + L + '$B:$B,' + a + '))',
    '=IF(' + a + '="","",IF(' + last + '=0,"",' + last + '))',
  ];
}

/** 「集計」の from 行目から n 行分の C〜E 列に数式を入れる（固定の数字が入っていても上書きする） */
function stSetStatFormulas_(sh, from, n) {
  if (n < 1) return;
  stSheet_(ST_PLAY_SHEET, ST_PLAY_HEADER); stSheet_(ST_LOG_SHEET, ST_LOG_HEADER);   // 数式が指すシートを先に用意（無いと #REF! になる）
  var f = [];
  for (var i = 0; i < n; i++) f.push(stStatFormulas_(from + i));
  sh.getRange(from, 3, n, 3).setFormulas(f);
  sh.getRange(from, 5, n, 1).setNumberFormat('yyyy/MM/dd HH:mm');
}

/**
 * 「集計」「これ好きログ」「再生ログ」「視聴者サマリー」を作る（エディタから実行）。
 * 何度実行しても安全：ログ（再生ログ・これ好きログ）のデータはそのまま。足りないシートと見出しだけを足す。
 * 「集計」の C〜E 列は、毎回ログから計算する数式に入れ直す（前の版の固定の数字も数式に置き換わる。R-045-a）。
 */
function setupStats() {
  var sh = stSheet_(ST_SHEET, ST_HEADER);
  sh.getRange(1, 1, 1, ST_HEADER.length).setValues([ST_HEADER]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 320); sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 150); sh.setColumnWidth(4, 130); sh.setColumnWidth(5, 170);
  var log = stSheet_(ST_LOG_SHEET, ST_LOG_HEADER);
  log.getRange(1, 1, 1, ST_LOG_HEADER.length).setValues([ST_LOG_HEADER]).setFontWeight('bold');
  log.setFrozenRows(1);
  log.setColumnWidth(1, 160); log.setColumnWidth(2, 320); log.setColumnWidth(3, 300);
  var play = stSheet_(ST_PLAY_SHEET, ST_PLAY_HEADER);
  play.getRange(1, 1, 1, ST_PLAY_HEADER.length).setValues([ST_PLAY_HEADER]).setFontWeight('bold');
  play.setFrozenRows(1);
  play.setColumnWidth(1, 160); play.setColumnWidth(2, 320); play.setColumnWidth(3, 300);
  var n = HK_LIST_URL ? syncStatsList() : 0;
  // 前の版の「集計」（送信のたびに足していた固定の数字）も含め、今ある全部の行の C〜E 列を数式にする（2回目以降も同じ式を入れ直すだけ）
  var lastRow = sh.getLastRow();
  stSetStatFormulas_(sh, 2, lastRow - 1);
  // 並べ替え・絞り込み用のフィルタ。あとから足される行も入るよう、シートの最後の行まで（既定 1000 行）
  if (!sh.getFilter()) sh.getRange(1, 1, Math.max(sh.getMaxRows(), 1000), ST_HEADER.length).createFilter();
  console.log('「' + ST_SHEET + '」「' + ST_LOG_SHEET + '」「' + ST_PLAY_SHEET + '」を用意しました。' +
    (HK_LIST_URL ? '作品の行を ' + n + ' 件足しました。' : 'HK_LIST_URL が空なので、作品の行を足せません（HK_LIST_URL を入れてからもう一度実行してください）。') +
    '「' + ST_SHEET + '」の表示回数・これ好き！・最終更新は、ログから計算する数式です（' + Math.max(0, lastRow - 1) + ' 行）。');
  // スプレッドシートの時刻表示を日本時間に（日時の列が日本時間で見えるように。日付の区切りは計算側でも日本時間）
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss.getSpreadsheetTimeZone() !== ST_TZ) { ss.setSpreadsheetTimeZone(ST_TZ); console.log('スプレッドシートのタイムゾーンを ' + ST_TZ + ' にしました。'); }
  } catch (e) { console.error('タイムゾーンを確かめられませんでした: ' + (e && e.message)); }
  // 視聴者サマリーを今すぐ1回計算し、1時間ごとに計算するトリガーを（まだ無ければ）作る
  try { updateViewerSummary(); } catch (e) { console.error('「' + ST_SUM_SHEET + '」を計算できませんでした: ' + (e && e.message)); }
  try {
    console.log(stEnsureSummaryTrigger_() ? '「' + ST_SUM_SHEET + '」を ' + ST_SUM_EVERY_HOURS + ' 時間ごとに計算するトリガーを作りました。' : 'トリガーはもうあります（増やしていません）。');
  } catch (e) { console.error('トリガーを作れませんでした（README-stats.md の手順で手で作ってください）: ' + (e && e.message)); }
}

/** updateViewerSummary の時間主導トリガーが無ければ作る。作ったら true（2回実行しても1つのまま） */
function stEnsureSummaryTrigger_() {
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'updateViewerSummary'; });
  if (has) return false;
  ScriptApp.newTrigger('updateViewerSummary').timeBased().everyHours(ST_SUM_EVERY_HOURS).create();
  return true;
}

/** スプレッドシートを開いたとき、メニュー「発掘の集計」→「視聴者サマリーを今すぐ更新」を出す */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('発掘の集計').addItem('視聴者サマリーを今すぐ更新', 'updateViewerSummary').addToUi();
  } catch (e) { /* ウェブアプリから呼ばれたときなど、画面が無いときは何もしない */ }
}

/**
 * エントリーのリストにある作品のうち、「集計」にまだ無いものの行を足す（C〜E 列は数式）。投稿者名も新しくする。
 * setupStats と、1時間ごとの updateViewerSummary から呼ばれる（新しい応募も1時間以内に行ができる）。足した行の数を返す
 */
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
      else add.push([u, list[u]]);
    });
    if (add.length) {
      var from = sh.getLastRow() + 1;
      sh.getRange(from, 1, add.length, 2).setValues(add);
      stSetStatFormulas_(sh, from, add.length);
    }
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

/**
 * 記録する（成功したら 'view' / 'like'、記録しなかったら理由の文字列）。テスト・確認用に結果を返す。
 * R-045-a：ログ（再生ログ・これ好きログ）に1行足すだけ。「集計」には書かない（集計はログから数式で計算する）。
 */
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

  if (msg.t === 'view') {
    // 再生ログ：再生が始まるたびに1行（同じ端末・同じ作品のくり返しも全部。人数にするのは数式・計算の側）
    var play = stSheet_(ST_PLAY_SHEET, ST_PLAY_HEADER);
    play.getRange(play.getLastRow() + 1, 1, 1, ST_PLAY_HEADER.length).setValues([[now, msg.u, msg.d]]);
    return 'view';
  }

  // like：同じ端末×同じ作品は1回だけ（キャッシュ → これ好きログの順に確かめる）
  var log = stSheet_(ST_LOG_SHEET, ST_LOG_HEADER);
  var lk = 'st_like_' + msg.d + '_' + msg.u;
  if (cache.get(lk)) return 'like-repeat';
  var last = log.getLastRow();
  if (last >= 2) {
    var past = log.getRange(2, 2, last - 1, 2).getValues();
    for (var i = 0; i < past.length; i++) {
      if (String(past[i][0]) === msg.u && String(past[i][1]) === msg.d) { cache.put(lk, '1', 21600); return 'like-repeat'; }
    }
  }
  log.getRange(last + 1, 1, 1, ST_LOG_HEADER.length).setValues([[now, msg.u, msg.d]]);
  cache.put(lk, '1', 21600);
  return 'like';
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

/* ===================== 視聴者サマリー（R-041-a） ===================== */

/** 日本時間の日付 'yyyy-MM-dd'。日時として読めなければ null */
function stJstDay_(v) {
  var t = v instanceof Date ? v.getTime() : (v === '' || v === null || v === undefined ? NaN : new Date(v).getTime());
  if (isNaN(t)) return null;
  var j = new Date(t + ST_TZ_OFFSET_MS);
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return j.getUTCFullYear() + '-' + p(j.getUTCMonth() + 1) + '-' + p(j.getUTCDate());
}

function stMedian_(nums) {
  if (!nums.length) return 0;
  var a = nums.slice().sort(function (x, y) { return x - y; });
  var m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/**
 * 再生ログ・これ好きログ・作品の名前から、視聴者サマリーの数字を作る（シートには触らない。テストしやすいように分けてある）
 * @param {Array<Array>} playRows 再生ログの行 [日時, 動画URL, 端末ID]（見出しは含めない）
 * @param {Array<Array>} likeRows これ好きログの行 [日時, 動画URL, 端末ID]（見出しは含めない）
 * @param {Object} names { 動画URL: 投稿者名 }（「集計」シートから。再生 0 の作品もここから入る）
 */
function buildViewerSummary(playRows, likeRows, names) {
  names = names || {};
  var perDev = {}, perWork = {}, perDay = {}, total = 0;
  (playRows || []).forEach(function (r) {
    var u = String(r[1] || ''), d = String(r[2] || '');
    if (!u || !d) return;                                 // 空の行・壊れた行は数えない
    total++;
    perDev[d] = (perDev[d] || 0) + 1;
    var w = perWork[u] || (perWork[u] = { plays: 0, devs: {} });
    w.plays++; w.devs[d] = 1;
    var day = stJstDay_(r[0]);
    if (day) { var x = perDay[day] || (perDay[day] = { plays: 0, devs: {} }); x.plays++; x.devs[d] = 1; }
  });
  var counts = Object.keys(perDev).map(function (d) { return perDev[d]; });
  var viewers = counts.length;
  var likeDevs = {};
  (likeRows || []).forEach(function (r) { var u = String(r[1] || ''), d = String(r[2] || ''); if (u && d) likeDevs[d] = 1; });
  var urls = Object.keys(names);
  Object.keys(perWork).forEach(function (u) { if (!Object.prototype.hasOwnProperty.call(names, u)) urls.push(u); });
  var works = urls.map(function (u) {
    var w = perWork[u] || { plays: 0, devs: {} };
    var uniq = Object.keys(w.devs).length;
    return { url: u, name: names[u] || '', plays: w.plays, viewers: uniq, repeat: uniq ? w.plays / uniq : 0 };
  });
  works.sort(function (a, b) { return b.plays - a.plays || b.viewers - a.viewers || (a.url < b.url ? -1 : a.url > b.url ? 1 : 0); });
  var days = Object.keys(perDay).sort().map(function (k) { return { day: k, viewers: Object.keys(perDay[k].devs).length, plays: perDay[k].plays }; });
  return {
    viewers: viewers,
    plays: total,
    avgPerViewer: viewers ? total / viewers : 0,
    medianPerViewer: stMedian_(counts),
    likeDevices: Object.keys(likeDevs).length,
    works: works,
    days: days,
  };
}

function stReadRows_(name, cols) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) return [];
  var last = sh.getLastRow();
  return last >= 2 ? sh.getRange(2, 1, last - 1, cols).getValues() : [];
}

/**
 * 「視聴者サマリー」を計算して書き直す（1時間ごとのトリガー・メニュー・setupStats から呼ばれる）。
 * このシートは毎回まるごと書き直すので、手で書き込んだものは消えます。
 * 置き場所：A〜B 列＝全体、D〜H 列＝作品別、J〜L 列＝日別（日本時間）
 */
function updateViewerSummary() {
  // 新しい応募の行を「集計」に足す（R-045-a。doPost は「集計」に書かなくなったので、ここで1時間ごとにそろえる）
  if (HK_LIST_URL) {
    try { syncStatsList(); } catch (e) { console.error('「' + ST_SHEET + '」の行をそろえられませんでした: ' + (e && e.message)); }
  }
  var names = {};
  stReadRows_(ST_SHEET, 2).forEach(function (r) { if (r[0]) names[String(r[0])] = String(r[1] || ''); });
  var s = buildViewerSummary(stReadRows_(ST_PLAY_SHEET, 3), stReadRows_(ST_LOG_SHEET, 3), names);
  var sh = stSheet_(ST_SUM_SHEET, ['項目']);
  sh.clearContents();
  var overall = [
    ['項目（すべて近似値）', '値'],
    ['最終計算', new Date()],
    ['ユニーク視聴者数（再生した端末の数）', s.viewers],
    ['総再生数（再生ログの行数）', s.plays],
    ['1視聴者あたりの再生曲数（平均）', s.avgPerViewer],
    ['1視聴者あたりの再生曲数（中央値）', s.medianPerViewer],
    ['「これ好き！」を押した端末の数', s.likeDevices],
  ];
  sh.getRange(1, 1, overall.length, 2).setValues(overall);
  sh.getRange(2, 2).setNumberFormat('yyyy/MM/dd HH:mm');
  sh.getRange(5, 2, 2, 1).setNumberFormat('0.00');
  var works = [['動画URL', '投稿者名', '再生数', 'ユニーク視聴者数', 'リピート率（再生数÷ユニーク視聴者数）']]
    .concat(s.works.map(function (w) { return [w.url, w.name, w.plays, w.viewers, w.viewers ? w.repeat : '']; }));
  sh.getRange(1, 4, works.length, 5).setValues(works);
  if (works.length > 1) sh.getRange(2, 8, works.length - 1, 1).setNumberFormat('0.00');
  var days = [['日付（日本時間）', 'ユニーク視聴者数', '再生数']]
    .concat(s.days.map(function (d) { return [d.day, d.viewers, d.plays]; }));
  if (days.length > 1) sh.getRange(2, 10, days.length - 1, 1).setNumberFormat('@');   // 日付は文字のまま（先に書式を決める）
  sh.getRange(1, 10, days.length, 3).setValues(days);
  sh.getRange(1, 1, 1, 12).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 280); sh.setColumnWidth(2, 140); sh.setColumnWidth(4, 320); sh.setColumnWidth(5, 200); sh.setColumnWidth(8, 120); sh.setColumnWidth(10, 130);
  return s;
}

/* ===================== 表示回数（聴いた人数）が少ない作品の一覧（ページが読む） ===================== */

/**
 * 再生ログの行から { 動画URL: 聴いた人数（端末IDの種類の数） } を作る（R-045-a、D-061）。
 * 「集計」の表示回数の数式（COUNTUNIQUEIFS）と同じ定義。1人が何回聴いても1。空の行・壊れた行は数えない
 * @param {Array<Array>} playRows 再生ログの行 [日時, 動画URL, 端末ID]（見出しは含めない）
 */
function buildListenerCounts(playRows) {
  var seen = {}, out = {};
  (playRows || []).forEach(function (r) {
    var u = String(r[1] || ''), d = String(r[2] || '');
    if (!u || !d) return;
    var k = u + '\n' + d;
    if (seen[k]) return;
    seen[k] = 1;
    out[u] = (out[u] || 0) + 1;
  });
  return out;
}

/**
 * @param {Object} list { 動画URL: 名前 }（いまのエントリー）
 * @param {Object} views { 動画URL: 聴いた人数 }（再生ログに無い作品は 0）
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
      // 聴いた人数は、再生ログから直接数える（「集計」の数式の値は読まない：手で書き換えられたり、再計算を待ったりしないため）
      var views = buildListenerCounts(stReadRows_(ST_PLAY_SHEET, 3));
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
