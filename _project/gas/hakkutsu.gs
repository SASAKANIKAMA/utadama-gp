/**
 * 歌魂GP「発掘」ページ用 Apps Script（R-028 / D-048、R-029 / D-049）
 *
 * 使い方は同じフォルダの README.md を見てください。
 * このスクリプトはエントリーシート（スプレッドシート）に紐づけて使います。
 * シートの ID はここに書きません（getActiveSpreadsheet を使う）。
 *
 * ページに返すのは、1作品につき次の3項目だけです。
 *   url  … 動画URL（YouTube / ニコニコ動画の正しい形に直したもの）
 *   name … 投稿者名（活動者名）
 *   x    … X の URL（https://x.com/ハンドル。読めないときは空文字）
 * 行番号・タイムスタンプ・よみがな・賞・審査シートの中身などは一切返しません。
 * 回答シート・重複判定シートは読むだけで、書き換えません。
 */

/* ===================== 設定 ===================== */

/** 回答が入っているシートの名前（読むだけ） */
var HK_SOURCE_SHEET = '回答生データ（いじらない）';
/** 取り下げ・掲載停止用のシート（任意。無ければ何もしない） */
var HK_EXCLUDE_SHEET = '発掘_除外';
/**
 * 重複判定シート（数式で作られている。読むだけ）。R-029 / D-049
 *   A「エントリーNo.」（回答シートの行番号 - 1）
 *   B「X ID（@・空白・大文字小文字の違いを除いたもの）」… X の URL はここから作る
 *   D「重複のため無効」… TRUE のエントリーは載せない
 * シートが無い・列が見つからないときは、回答シートの X ID 列から作る（元の処理）。
 */
var HK_DUP_SHEET = '重複判定';
/** 重複判定シートの列を見出しの語で探す（not の語を含む見出しは除く） */
var HK_DUP_COLUMNS = {
  no:      { words: ['エントリーNO'], not: ['X ID', '最新'] },
  x:       { words: ['X ID'], not: ['エントリーNO', '最新'] },
  invalid: { words: ['重複'], not: [] }
};
/** true: 「紹介に同意します」の行だけ載せる / false: 同意の列を見ない */
var HK_REQUIRE_CONSENT = true;
/** 同意とみなす回答（前後の空白は無視） */
var HK_CONSENT_VALUE = '同意します';
/** キャッシュの秒数（5分） */
var HK_CACHE_SECONDS = 300;
var HK_CACHE_KEY = 'hakkutsu_items_v1';
/**
 * setupFormValidation で開くフォームの ID。
 * 空のままなら、このスプレッドシートに紐づいたフォーム（回答先がこのシートのフォーム）を自動で開きます。
 */
var HK_FORM_ID = '';

/** 見出しに含まれる語で列を探す。見つからないときの列番号（0始まり: B=1, D=3, E=4, I=8） */
var HK_COLUMNS = {
  name:    { words: ['活動者名'], fallback: 1 },
  x:       { words: ['X ID', 'XID', 'Xアカウント', 'X（旧Twitter）'], fallback: 3 },
  url:     { words: ['リンク'], fallback: 4 },
  consent: { words: ['同意'], prefer: ['紹介'], fallback: 8 }
};

/* ===================== フォームの入力規制に使う正規表現 =====================
 * Google フォームの「回答の検証 → 正規表現 → 一致する」にそのまま入れられる形です。
 * Google フォームの正規表現（RE2）では先読み・後読みが使えないので、使っていません。
 */

/** 動画URL: YouTube / ニコニコ動画の動画URLを1つだけ（https なし可・前後の空白可） */
var HK_FORM_URL_PATTERN =
  '^[ \\t　]*([Hh][Tt][Tt][Pp][Ss]?://)?(' +
    '([Ww][Ww][Ww]\\.|[Mm]\\.|[Mm]usic\\.)?[Yy]outube\\.com/(watch\\?([A-Za-z0-9_.~%=+-]*&)*v=|shorts/|live/|embed/)[A-Za-z0-9_-]{11}' +
    '|[Yy]outu\\.be/[A-Za-z0-9_-]{11}' +
    '|(([Ww][Ww][Ww]\\.|[Ss]p\\.)?[Nn]icovideo\\.jp/watch/|[Nn]ico\\.ms/)(sm|so|nm)[0-9]+' +
  ')([?&#/][^ \\t　:]*)?[ \\t　]*$';
var HK_FORM_URL_HELP =
  'YouTube またはニコニコ動画の「動画のURL」を1つだけ入力してください。' +
  '（例）https://youtu.be/xxxxxxxxxxx ／ https://www.nicovideo.jp/watch/sm00000000　※URL以外の文章は入れないでください';

/**
 * X ID: 半角英数字と _（15文字まで）。前の @ / ＠ はあってもなくても可（R-029-c）。
 * 前後の空白、@ の後ろの空白も可。文章・URL・16文字以上・「.」・日本語などは弾く。
 */
var HK_FORM_X_PATTERN = '^[ \\t　]*[@＠]?[ \\t　]*[A-Za-z0-9_]{1,15}[ \\t　]*$';
var HK_FORM_X_HELP =
  'X のユーザー名を入力してください（半角英数字と _ のみ、15文字まで。@ はあってもなくてもかまいません）。（例）@utadama_gp　※URLや文章、「.」は入れられません';

/* ===================== 正規化（ページに出す前の整形） ===================== */

/** 全角→半角・見えない文字の除去 */
function hkToHalf_(s) {
  s = String(s == null ? '' : s);
  if (s.normalize) s = s.normalize('NFKC');
  return s.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '');
}

var HK_YT_RE = /(?<![A-Za-z0-9.-])(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\/?\?(?:[^\s#]*?&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i;
var HK_NICO_RE = /(?<![A-Za-z0-9.-])(?:(?:www\.|sp\.)?nicovideo\.jp\/watch\/|nico\.ms\/)((?:sm|so|nm)[0-9]{1,12})(?![0-9A-Za-z])/i;

/**
 * セルの文字から、最初に出てくる有効な動画URLを正しい形にして返す。無ければ ''。
 *   YouTube → https://www.youtube.com/watch?v=ID（ID は11文字）
 *   ニコニコ → https://www.nicovideo.jp/watch/smNNN
 */
function normalizeVideoUrl(text) {
  var s = hkToHalf_(text);
  if (!s.trim()) return '';
  // URL が空白なしで続けて貼られたときのため、https:// の前で区切る
  s = s.replace(/(https?:\/\/)/gi, ' $1');
  var best = null;
  var m = HK_YT_RE.exec(s);
  if (m) best = { at: m.index, url: 'https://www.youtube.com/watch?v=' + m[1] };
  var n = HK_NICO_RE.exec(s);
  if (n && (!best || n.index < best.at)) {
    best = { at: n.index, url: 'https://www.nicovideo.jp/watch/' + n[1].toLowerCase() };
  }
  return best ? best.url : '';
}

var HK_X_RESERVED = { i: 1, intent: 1, home: 1, share: 1, search: 1, hashtag: 1, explore: 1, settings: 1, messages: 1, notifications: 1 };

/** X ID / X の URL からハンドルを取り出す。X で使える形でなければ ''。 */
function normalizeXHandle(text) {
  var s = hkToHalf_(text).replace(/\s+/g, '');
  if (!s) return '';
  var m = /(?:^|\/\/|\.|\/)(?:x|twitter)\.com\/@?([^\/?#]+)/i.exec(s);
  if (m) {
    s = m[1];
    if (HK_X_RESERVED[s.toLowerCase()]) return '';
  } else {
    s = s.replace(/^@+/, '');
  }
  return /^[A-Za-z0-9_]{1,15}$/.test(s) ? s : '';
}

/** 名前: 前後の空白を除く */
function normalizeName(text) {
  return hkToHalf_(text).replace(/^\s+|\s+$/g, '');
}

/* ===================== 列の特定 ===================== */

function hkFindColumns_(header) {
  var h = (header || []).map(function (v) { return hkToHalf_(v).replace(/\s+/g, ' ').toUpperCase(); });
  var out = {};
  Object.keys(HK_COLUMNS).forEach(function (key) {
    var spec = HK_COLUMNS[key];
    var words = spec.words.map(function (w) { return hkToHalf_(w).toUpperCase(); });
    var hits = [];
    h.forEach(function (text, i) {
      if (words.some(function (w) { return text.indexOf(w) >= 0; })) hits.push(i);
    });
    var col = -1;
    if (hits.length && spec.prefer) {
      var pref = spec.prefer.map(function (w) { return hkToHalf_(w).toUpperCase(); });
      hits.forEach(function (i) { if (col < 0 && pref.some(function (w) { return h[i].indexOf(w) >= 0; })) col = i; });
    }
    if (col < 0 && hits.length) col = hits[0];
    if (col < 0) col = spec.fallback;
    out[key] = col;
  });
  return out;
}

/**
 * 重複判定シートの値から { エントリーNo.: { x, invalid } } を作る。
 * シートが無い・列が見つからないときは null（＝元の処理に戻す）。
 */
function hkDupMap_(dupValues) {
  if (!dupValues || dupValues.length < 1) return null;
  var h = (dupValues[0] || []).map(function (v) { return hkToHalf_(v).replace(/\s+/g, ' ').toUpperCase(); });
  var col = {};
  var ok = true;
  Object.keys(HK_DUP_COLUMNS).forEach(function (key) {
    var spec = HK_DUP_COLUMNS[key];
    var up = function (w) { return hkToHalf_(w).toUpperCase(); };
    var words = spec.words.map(up), not = spec.not.map(up);
    var found = -1;
    h.forEach(function (text, i) {
      if (found >= 0) return;
      if (words.some(function (w) { return text.indexOf(w) >= 0; }) &&
          !not.some(function (w) { return text.indexOf(w) >= 0; })) found = i;
    });
    if (found < 0) ok = false;
    col[key] = found;
  });
  if (!ok) return null;
  var map = {};
  for (var r = 1; r < dupValues.length; r++) {
    var row = dupValues[r] || [];
    var no = hkToHalf_(row[col.no]).replace(/\s+/g, '');
    if (!/^[0-9]+$/.test(no)) continue;
    map[String(Number(no))] = {
      x: row[col.x] == null ? '' : String(row[col.x]),
      invalid: hkToHalf_(row[col.invalid]).replace(/\s+/g, '').toUpperCase() === 'TRUE'
    };
  }
  return map;
}

/* ===================== リストを作る（シートに触らない純粋な処理） ===================== */

/**
 * @param {Array<Array>} values 回答シートの全セル（1行目は見出し）
 * @param {Array} excludeValues 発掘_除外シート A 列の値（無ければ []）
 * @param {Object=} opt { requireConsent: boolean, dupValues: 重複判定シートの全セル（無ければ省略） }
 * @return {{items: Array<{url:string,name:string,x:string}>, stats: Object}}
 */
function buildHakkutsuList(values, excludeValues, opt) {
  opt = opt || {};
  var requireConsent = opt.requireConsent == null ? HK_REQUIRE_CONSENT : !!opt.requireConsent;
  var stats = { rows: 0, noName: 0, noVideo: 0, noConsent: 0, dupInvalid: 0, duplicate: 0, excluded: 0, xEmpty: 0, xFromDup: 0, items: 0 };
  if (!values || values.length < 1) return { items: [], stats: stats };
  var col = hkFindColumns_(values[0]);
  var dup = hkDupMap_(opt.dupValues);   // null なら重複判定シートを使わない（元の処理）
  stats.dupSheet = !!dup;

  var exUrls = {}, exX = {};
  (excludeValues || []).forEach(function (v) {
    var u = normalizeVideoUrl(v);
    if (u) { exUrls[u] = 1; return; }
    var x = normalizeXHandle(v);
    if (x) exX[x.toLowerCase()] = 1;
  });

  var map = {};   // url -> item（後から来た行で上書き）
  var order = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r] || [];
    if (row.every(function (c) { return String(c == null ? '' : c).trim() === ''; })) continue;
    stats.rows++;
    // エントリーNo. ＝ 回答シートの行番号 - 1 ＝ values の添字 r（values[0] が見出し＝1行目）
    var d = dup ? dup[String(r)] : null;
    if (d && d.invalid) { stats.dupInvalid++; continue; }   // 重複判定 D列 TRUE は載せない（R-029-d）
    if (requireConsent) {
      var c = hkToHalf_(row[col.consent]).replace(/^\s+|\s+$/g, '');
      if (c !== hkToHalf_(HK_CONSENT_VALUE)) { stats.noConsent++; continue; }
    }
    var name = normalizeName(row[col.name]);
    if (!name) { stats.noName++; continue; }
    var url = normalizeVideoUrl(row[col.url]);
    if (!url) { stats.noVideo++; continue; }
    // X は重複判定 B列から（R-029-b）。その行が重複判定シートに無いときだけ回答シートの X ID 列から
    var handle;
    if (d) { handle = normalizeXHandle(d.x); stats.xFromDup++; }
    else handle = normalizeXHandle(row[col.x]);
    if (exUrls[url] || (handle && exX[handle.toLowerCase()])) { stats.excluded++; continue; }
    if (map[url]) {
      stats.duplicate++;
      order.splice(order.indexOf(url), 1);
    }
    map[url] = { url: url, name: name, x: handle ? 'https://x.com/' + handle : '' };
    order.push(url);
  }
  var items = order.map(function (u) {
    var it = map[u];
    return { url: it.url, name: it.name, x: it.x };   // この3項目だけ
  });
  items.forEach(function (it) { if (!it.x) stats.xEmpty++; });
  stats.items = items.length;
  return { items: items, stats: stats };
}

/* ===================== シートからの読み込み ===================== */

function hkReadSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(HK_SOURCE_SHEET);
  if (!sh) throw new Error('回答シートが見つかりません: ' + HK_SOURCE_SHEET);
  var values = sh.getDataRange().getDisplayValues();
  var ex = [];
  var exSh = ss.getSheetByName(HK_EXCLUDE_SHEET);
  if (exSh && exSh.getLastRow() > 0) {
    ex = exSh.getRange(1, 1, exSh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; });
  }
  var dupSh = ss.getSheetByName(HK_DUP_SHEET);
  var dupValues = dupSh ? dupSh.getDataRange().getDisplayValues() : null;
  return { values: values, exclude: ex, dup: dupValues };
}

/* ===================== Web アプリ（ページが読むところ） ===================== */

function doGet() {
  var body;
  try {
    var cache = CacheService.getScriptCache();
    body = cache.get(HK_CACHE_KEY);
    if (!body) {
      var src = hkReadSheets_();
      var list = buildHakkutsuList(src.values, src.exclude, { dupValues: src.dup });
      body = JSON.stringify({ updated: new Date().toISOString(), items: list.items });
      try { cache.put(HK_CACHE_KEY, body, HK_CACHE_SECONDS); } catch (e) { /* 大きすぎる等は無視 */ }
    }
  } catch (err) {
    console.error('doGet failed: ' + (err && err.message));   // 詳細は実行ログだけに残し、ページには出さない
    body = JSON.stringify({ updated: new Date().toISOString(), items: [] });
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

/** キャッシュを今すぐ消す（取り下げをすぐ反映したいとき、エディタから実行） */
function clearHakkutsuCache() {
  CacheService.getScriptCache().remove(HK_CACHE_KEY);
  console.log('キャッシュを消しました。次にページを開いたときに最新のリストになります。');
}

/* ===================== 確認用 ===================== */

/** 件数と、載せなかった理由ごとの件数だけをログに出す（名前や URL は出さない） */
function testList() {
  var src = hkReadSheets_();
  var col = hkFindColumns_(src.values[0]);
  var letter = function (i) { return String.fromCharCode(65 + i); };
  var list = buildHakkutsuList(src.values, src.exclude, { dupValues: src.dup });
  var s = list.stats;
  console.log('使った列: 活動者名=' + letter(col.name) + ' / X ID=' + letter(col.x) + ' / 動画リンク=' + letter(col.url) + ' / 同意=' + letter(col.consent) +
    '（同意の絞り込み: ' + (HK_REQUIRE_CONSENT ? 'あり' : 'なし') + '）');
  console.log('X ID の取り方: ' + (s.dupSheet
    ? '「' + HK_DUP_SHEET + '」シート B 列（' + s.xFromDup + ' 件。シートに無い行は回答シートから）'
    : '回答シートの X ID 列（「' + HK_DUP_SHEET + '」シートが無いか、列が見つからないため）'));
  console.log('回答の行数: ' + s.rows);
  console.log('ページに載る作品: ' + s.items + ' 件（うち X が読めず X リンクなし: ' + s.xEmpty + ' 件）');
  console.log('載せなかった理由: 同意なし ' + s.noConsent + ' / 名前が空 ' + s.noName + ' / 動画URLが無効 ' + s.noVideo +
    ' / 重複のため無効（重複判定 D列） ' + s.dupInvalid + ' / 同じ動画の重複（古い方を除外） ' + s.duplicate + ' / 発掘_除外シート ' + s.excluded);
  console.log('除外シート: ' + (src.exclude.length ? src.exclude.length + ' 行' : 'なし'));
}

/* ===================== 応募フォームの入力規制 ===================== */

function setupFormValidation() {
  var form;
  if (HK_FORM_ID) {
    form = FormApp.openById(HK_FORM_ID);
  } else {
    var formUrl = SpreadsheetApp.getActiveSpreadsheet().getFormUrl();
    if (!formUrl) throw new Error('このスプレッドシートに紐づいたフォームが見つかりません。HK_FORM_ID にフォームの ID を入れてください。');
    form = FormApp.openByUrl(formUrl);
  }
  console.log('フォーム: ' + form.getTitle());
  var urlRule = FormApp.createTextValidation().setHelpText(HK_FORM_URL_HELP).requireTextMatchesPattern(HK_FORM_URL_PATTERN).build();
  var xRule = FormApp.createTextValidation().setHelpText(HK_FORM_X_HELP).requireTextMatchesPattern(HK_FORM_X_PATTERN).build();
  var done = 0;
  form.getItems(FormApp.ItemType.TEXT).forEach(function (item) {
    var title = item.getTitle();
    var t = hkToHalf_(title).toUpperCase();
    if (t.indexOf('リンク') >= 0) {
      item.asTextItem().setValidation(urlRule);
      console.log('動画URLの検証を設定: 「' + title + '」');
      done++;
    } else if (t.indexOf('X ID') >= 0) {
      item.asTextItem().setValidation(xRule);
      console.log('X ID の検証を設定: 「' + title + '」');
      done++;
    }
  });
  if (!done) console.log('対象の項目（題名に「リンク」「X ID」を含む記述式の項目）が見つかりませんでした。');
  console.log('設定した項目: ' + done + ' 件。すでに届いている回答は変わりません。');
}
