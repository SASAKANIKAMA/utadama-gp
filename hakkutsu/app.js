/* 歌魂GP「発掘」ページ（R-027 / R-028 / R-033 / R-034 / R-036 / R-039 / R-040 / R-042 / R-046）
 *
 * DATA_URL に、Apps Script（_project/gas/hakkutsu.gs）をウェブアプリとして公開した URL を入れる。
 * 空のあいだは「ただいま発掘の準備中です」と表示し、ボタンは押せない。受け取るのは {"items":[{"url","name","x"}]} の3項目だけ（シートには触らない）。
 * STATS_URL（R-039）には集計用 Apps Script（_project/gas/hakkutsu-stats.gs）の URL を入れる。空なら集計の送信も取得もしない。
 */
const DATA_URL = "https://script.google.com/macros/s/AKfycbw-DaF16ii_hkXSdsDd_dozQbM4v2bLXggZd1yiEZoBMwBkTAeC33MMJvS2-1KsPiJq/exec";
const STATS_URL = "https://script.google.com/macros/s/AKfycbx7VWiPkDeifbda0eKvHiC9OqoNNNji40XAcEXkEg4ukGslO3UHfJeTpNzoad_pgloQ/exec";

(() => {
"use strict";

const YT_RE   = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/;
const NICO_RE = /^https:\/\/www\.nicovideo\.jp\/watch\/((?:sm|so|nm)[0-9]{1,12})$/;
const X_RE    = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})$/;
const NICO_ORIGIN = "https://embed.nicovideo.jp";
const NICO_WAIT_MS = 7000;          // この間にニコニコのプレイヤーから応答が無ければ「直接操作」に切り替える
const YT_ERRORS = [2, 5, 100, 101, 150];
const CHEER_TEXT = "#歌魂GP2027 で素敵な歌を発掘しました！";     // R-034-a（ユーザー原文「発掘しました！」。R-033-e の文言から変更）
const TUT_KEY = "utadama-gp.hakkutsu.tutorial";                  // R-033-a: 初回チュートリアルを閉じたら "1"
const LIKE_KEY = "utadama-gp.hakkutsu.likes";                    // R-039-b: 「これ好き！」を押した作品（"yt:ID" / "nico:ID" の配列）
const LIKE_AT_KEY = "utadama-gp.hakkutsu.likesAt";               // R-042-b: 「これ好き！」を押した日時（{"yt:ID": ミリ秒}。名前・X は保存しない）
const RESUME_WAIT_MS = 1500;                                     // R-042-a: 戻ってからこの間に再生が始まらなければ「続きから再生」ボタンを出す
const LIKE_PATH = "M12 20.6l-1.3-1.2C5.6 14.8 2.5 12 2.5 8.4 2.5 5.6 4.7 3.4 7.5 3.4c1.6 0 3.2.8 4.5 2 1.3-1.2 2.9-2 4.5-2 2.8 0 5 2.2 5 5 0 3.6-3.1 6.4-8.2 11z";   // R-040-a: 「これ好き！」のハート
const BAG_KEY = "utadama-gp.hakkutsu.bag";                       // R-039-g A: シャッフルバッグの残り（ページを開き直しても続きから）
const DEVICE_KEY = "utadama-gp.hakkutsu.device";                 // R-039-f: 端末ID（匿名の乱数。STATS_URL があるときだけ作る）
// R-033-b〜d：文言はユーザー原文から一字も変えない
const TUT_STEPS = [
  { target: "play", text: "応募作品の中からランダムに再生される" },
  { target: "next", text: "「前の曲に戻る」ボタンはありません！いいなと思ったら、直接伝えに行ってあげよう" },
  { target: "dig",  text: "「発掘」ボタンを押すと、投稿者名とXリンクが表示されます！" },
];

const $ = id => document.getElementById(id);
const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const screen = $("screen"), site = $("site"), face = $("face"), seek = $("seek");
const btnPlay = $("play"), btnDig = $("dig"), btnNext = $("next");   // R-040-a: 「これ好き！」（#like）は発掘したときにだけ作る
const live = $("live"), note = $("note"), debris = $("debris");
const btnResume = $("resume");                                                          // R-042-a
const likesOpen = $("likesOpen"), likesN = $("likesN"), likesPanel = $("likesPanel"), likesClose = $("likesClose"), likesList = $("likesList"), likesEmpty = $("likesEmpty");   // R-042-b

/* ---------- 状態 ---------- */
let items = [];                 // {kind:"yt"|"nico", id, name, x}
let lastIdx = -1;
const st = { idx: -1, seq: 0, playing: false, busy: false, dragging: false, dug: false, digging: false, fails: 0, cur: 0, dur: 0, viewed: false, intent: false, fromLikes: false };   // intent: 聴き手が再生中のつもりか（R-042-a）。fromLikes: 好きリストの「ここで聴く」で出した作品（R-043-b、view を送らない）
let yt = null;                  // { player, ready, want:{id,autoplay} }
let nico = null;                // { iframe, pid, ok, fallback, ct, at, dur, timer, autoplay }
let nicoSeq = 0;
let coach = null;               // チュートリアル表示中は { root, close }

/* ---------- 画面の文言 ---------- */
function showMsg(m1, m2) {
  let box = $("msg");
  if (!box) {
    box = document.createElement("div"); box.className = "msg"; box.id = "msg"; box.setAttribute("role", "status");
    const p1 = document.createElement("p"); p1.className = "m1"; p1.id = "msg1";
    const p2 = document.createElement("p"); p2.className = "m2"; p2.id = "msg2";
    box.append(p1, p2);
  }
  box.querySelector(".m1").textContent = m1;
  box.querySelector(".m2").textContent = m2 || "";
  screen.replaceChildren(box);
}
function setNote(t) { note.textContent = t || ""; }
function setControls({ play, seekOn, dig, next }) {
  btnPlay.disabled = !play; seek.disabled = !seekOn; btnDig.disabled = !dig; btnNext.disabled = !next;
}
function closed(m2) {
  destroyPlayers();
  closeLikes();
  likesOpen.hidden = true;
  showMsg("ただいま発掘の準備中です", m2 || "公開まで、もうしばらくお待ちください");
  setControls({ play: false, seekOn: false, dig: false, next: false });
}

/* ---------- データ ---------- */
function devSource(name, fallback) {
  const q = new URLSearchParams(location.search).get(name);
  if (q != null) {
    // 開発用：同じオリジンの相対パスだけ（例 ?data=../_project/gas/sample.json）
    if (!/^[A-Za-z0-9._~-][A-Za-z0-9._~\/-]*$/.test(q) || q.includes("//")) return null;
    try {
      const u = new URL(q, location.href);
      return u.origin === location.origin ? u.href : null;
    } catch (e) { return null; }
  }
  return fallback || null;
}
function dataSource() { return devSource("data", DATA_URL); }
function statsSource() { return devSource("stats", STATS_URL); }   // R-039-f（?stats= は確認用。DATA と同じく同じオリジンの相対パスだけ）
function sanitizeUrl(u) {
  const url = typeof u === "string" ? u.trim() : "";
  let m;
  if ((m = YT_RE.exec(url))) return "yt:" + m[1];
  if ((m = NICO_RE.exec(url))) return "nico:" + m[1];
  return "";
}
function sanitize(list) {
  const out = [], seen = new Set();
  if (!Array.isArray(list)) return out;
  for (const it of list.slice(0, 3000)) {
    if (!it || typeof it !== "object") continue;
    const url = typeof it.url === "string" ? it.url.trim() : "";
    let kind = "", id = "", m;
    if ((m = YT_RE.exec(url))) { kind = "yt"; id = m[1]; }
    else if ((m = NICO_RE.exec(url))) { kind = "nico"; id = m[1]; }
    else continue;
    const name = typeof it.name === "string" ? it.name.trim().slice(0, 80) : "";
    if (!name) continue;
    const key = kind + ":" + id;
    if (seen.has(key)) continue;
    seen.add(key);
    const xm = typeof it.x === "string" ? X_RE.exec(it.x.trim()) : null;
    out.push({ kind, id, name, x: xm ? xm[1] : "" });
  }
  return out;
}
async function loadData() {
  const src = dataSource();
  if (!src) return [];
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12000);
  try {
    const res = await fetch(src, { cache: "no-store", credentials: "omit", signal: ac.signal });
    if (!res.ok) return [];
    const json = await res.json();
    return sanitize(json && json.items);
  } catch (e) {
    return [];
  } finally { clearTimeout(timer); }
}

/* ---------- シャッフルバッグ（R-039-g：A＋B） ----------
 * A: 作品を1周ずつシャッフルして出す（同じ曲が続かない）。残りを localStorage に保存し、ページを開き直しても続きから出す。
 *    リストが変わったら、増えた作品は残りのランダムな位置に足し、無くなった作品は外す。空になったら作り直す（直前の曲は先頭にしない）。
 * B: 集計の doGet が返す「表示回数が少ない作品」（件数は返さない）を、作り直すときに前の方へ寄せる（寄せた中でもシャッフル）。
 *    STATS_URL が空・取得に失敗したときは A だけ。 */
const keyOf = w => w.kind + ":" + w.id;
let bag = [], bagDone = [], bagLast = "", bagB = false, lowKeys = null, keyIdx = new Map();
/* R-058-a・D-063：bagResume＝シャッフルから出して、まだ聴き終えていない作品（次に開いたとき、この作品から始める）。
 * draw で入れ、聴き終えた（YouTube ENDED・ニコニコ終了）・再生できずに飛ばしたときに消す。好きリストの「ここで聴く」では変えない
 * （シャッフルの直前の作品のまま）。保存データ {v,rest,done,last,b} に resume を足すだけ（resume キーが無い古いデータは、R-059-a で一度だけ last から始める） */
let bagResume = "";
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function lowFirst(keys) {
  if (!lowKeys) return shuffle(keys.slice());
  const lo = [], hi = [];
  for (const k of keys) (lowKeys.has(k) ? lo : hi).push(k);
  return shuffle(lo).concat(shuffle(hi));
}
function notLastFirst(a) { if (a.length > 1 && a[0] === bagLast) [a[0], a[1]] = [a[1], a[0]]; return a; }
function saveBag() {
  try { localStorage.setItem(BAG_KEY, JSON.stringify({ v: 1, rest: bag, done: bagDone, last: bagLast, b: bagB, resume: bagResume })); } catch (e) {}
}
function restoreBag() {
  keyIdx = new Map(items.map((w, i) => [keyOf(w), i]));
  let o = null;
  try { o = JSON.parse(localStorage.getItem(BAG_KEY) || "null"); } catch (e) {}
  const pick = (a, used) => (Array.isArray(a) ? a : []).filter(k => typeof k === "string" && keyIdx.has(k) && !used.has(k) && used.add(k));
  const used = new Set();
  bag = o && o.v === 1 ? pick(o.rest, used) : [];
  bagDone = o && o.v === 1 ? pick(o.done, used) : [];
  bagLast = o && typeof o.last === "string" && keyIdx.has(o.last) ? o.last : "";
  bagB = !!(o && o.b);
  bagResume = o && o.v === 1 && typeof o.resume === "string" && keyIdx.has(o.resume) ? o.resume : "";   // R-058-a：リストから消えていたら使わない
  // R-059-a：resume キーが無い旧形式（R-058 より前から使っている端末）は一度だけ、last（この周で出した作品）を再開する作品とみなす。
  // 聴き終えたか・飛ばしたかは分からないが、そのまま出す（再生できなければ skipBroken で次へ）。下の saveBag で新形式に保存し直すので二度目は無い
  if (o && o.v === 1 && !("resume" in o) && bagLast && bagDone.includes(bagLast)) bagResume = bagLast;
  if (bagResume) { const j = bag.indexOf(bagResume); if (j >= 0) { bag.splice(j, 1); bagDone.push(bagResume); } }   // 念のため：残りに入っていたら「出た」へ移す（二重に出さない）
  if (bag.length) {
    // リストに増えた作品（この周でまだ出ていない）を、残りのランダムな位置に足す
    for (const k of keyIdx.keys()) if (!used.has(k)) bag.splice(Math.floor(Math.random() * (bag.length + 1)), 0, k);
    notLastFirst(bag);
  } else bagDone = [];
  saveBag();
}
function refill() {
  bag = notLastFirst(lowFirst([...keyIdx.keys()]));
  bagDone = []; bagB = !!lowKeys;
  saveBag();
}
function applyLow(list) {
  // B の一覧が届いた。まだ B を使わずに作った周なら、残りを「少ない作品が前」に並べ直す
  const set = new Set();
  for (const u of Array.isArray(list) ? list : []) {
    const w = sanitizeUrl(u);
    if (w) set.add(w);
  }
  if (!set.size) return;
  lowKeys = set;
  if (!bagB && bag.length) { bag = notLastFirst(lowFirst(bag)); bagB = true; saveBag(); }
}
function draw() {
  if (!bag.length) refill();
  const k = bag.shift();
  bagDone.push(k); bagLast = k; bagResume = k;
  saveBag();
  return (lastIdx = keyIdx.get(k));
}
// R-058-a：開いたときの最初の作品。前回の続き（bagResume）があればそれを（bagDone には入れ直さない）、無ければ今までどおり draw
function firstDraw() {
  const k = bagResume;
  if (!k || !keyIdx.has(k)) return draw();
  bagLast = k;                                           // いま画面に出ている作品＝直前の作品（作り直したとき先頭にしない）
  saveBag();
  return (lastIdx = keyIdx.get(k));
}
// R-058-a：今の作品を聴き終えた・飛ばしたら、次に開いたときは次の作品から（好きリストから出した別の作品のときは変えない）
function clearResume() {
  const w = st.idx >= 0 ? items[st.idx] : null;
  if (w && bagResume === keyOf(w)) { bagResume = ""; saveBag(); }
}

/* ---------- 集計（R-039-f）：送るのは {t, u, d} だけ。失敗しても何もしない ---------- */
function deviceId() {
  try {
    let d = localStorage.getItem(DEVICE_KEY);
    if (!d || !/^[A-Za-z0-9-]{16,64}$/.test(d)) {
      if (crypto.randomUUID) d = crypto.randomUUID();
      else { const b = crypto.getRandomValues(new Uint8Array(16)); d = [...b].map(x => x.toString(16).padStart(2, "0")).join(""); }
      localStorage.setItem(DEVICE_KEY, d);
    }
    return d;
  } catch (e) { return ""; }
}
function sendStat(t, w) {
  const url = statsSource();
  if (!url || !w) return;
  const d = deviceId();
  if (!d) return;
  const body = JSON.stringify({ t, u: videoUrl(w), d });
  try {
    fetch(url, { method: "POST", mode: "no-cors", credentials: "omit", keepalive: true, headers: { "Content-Type": "text/plain" }, body }).catch(() => {});
  } catch (e) {}
}
async function loadLow() {
  const url = statsSource();
  if (!url) return null;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 8000);
  try {
    const res = await fetch(url, { cache: "no-store", credentials: "omit", signal: ac.signal });
    if (!res.ok) return null;
    const j = await res.json();
    return j && Array.isArray(j.low) ? j.low.slice(0, 3000) : null;
  } catch (e) { return null; } finally { clearTimeout(timer); }
}
/* 表示回数：その作品の再生が実際に始まったとき、1回の読み込みにつき1回だけ。
 * 好きリストの「ここで聴く」で出した作品は数えない（R-043-b・D-060：一人のリピートで「表示の少ない作品」から外れないように。
 * 表示回数・再生ログ・low の均しのどれにも入れない）。そのあと「次の曲へ」で出た作品は今までどおり数える */
function markViewed() {
  if (st.viewed || st.fromLikes || st.idx < 0) return;
  st.viewed = true;
  sendStat("view", items[st.idx]);
}

/* ---------- 「これ好き！」（R-039-b → R-040-a）：1端末から1作品1回まで ----------
 * ボタンは「発掘！」を押したときにだけ発掘スペースの中に作る（発掘前は DOM に無い。次の曲へで消える）。 */
function likedArr() {
  try { const a = JSON.parse(localStorage.getItem(LIKE_KEY) || "[]"); return Array.isArray(a) ? a.filter(k => typeof k === "string") : []; } catch (e) { return []; }
}
function likedSet() { return new Set(likedArr()); }
function likedAt() {
  try { const o = JSON.parse(localStorage.getItem(LIKE_AT_KEY) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
function makeLike() {
  const b = document.createElement("button");
  b.type = "button"; b.id = "like"; b.className = "btn-like";
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", LIKE_PATH);
  svg.append(path);
  b.append(svg, mk("span", "like-label"));
  b.addEventListener("click", like);
  return b;
}
function updateLike() {
  const b = $("like");
  if (!b) return;
  const w = st.idx >= 0 ? items[st.idx] : null;
  const done = !!w && likedSet().has(keyOf(w));
  b.setAttribute("aria-pressed", done ? "true" : "false");
  b.dataset.state = done ? "done" : "ready";
  b.querySelector(".like-label").textContent = done ? "好き！済み" : "これ好き！";
  b.disabled = done || !w;
}
function like() {
  const b = $("like");
  if (!b || b.disabled || st.idx < 0 || !(st.dug || st.digging)) return;
  const w = items[st.idx], k = keyOf(w), set = likedSet();
  if (set.has(k)) { updateLike(); return; }
  set.add(k);
  const keep = [...set].slice(-5000);
  try { localStorage.setItem(LIKE_KEY, JSON.stringify(keep)); } catch (e) {}
  // R-042-b: 押した日時だけを残す（好きリストの並びと表示に使う。前からある記録は日時なし）
  const at = likedAt(), at2 = {};
  for (const x of keep) if (Number(at[x]) > 0) at2[x] = Number(at[x]);
  at2[k] = Date.now();
  try { localStorage.setItem(LIKE_AT_KEY, JSON.stringify(at2)); } catch (e) {}
  updateLike();
  updateLikesBtn();
  live.textContent = "「これ好き！」を送りました";
  sendStat("like", w);
}

/* ---------- 再生状態の表示 ---------- */
function setPlaying(v) {
  st.playing = v;
  if (v) showResume(false);
  btnPlay.dataset.state = v ? "playing" : "paused";
  btnPlay.setAttribute("aria-label", v ? "一時停止" : "再生");
}
function setBusy(v) { st.busy = v; btnPlay.setAttribute("aria-busy", v ? "true" : "false"); }
function setProgress(cur, dur) {
  st.cur = cur; st.dur = dur;
  if (st.dragging) return;
  const p = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
  seek.value = String(Math.round(p * 1000));
  root.style.setProperty("--p", (p * 100).toFixed(2) + "%");
}

/* ---------- プレイヤーの片付け ---------- */
function destroyPlayers() {
  if (yt) { try { yt.player.destroy(); } catch (e) {} yt = null; }
  if (nico) { clearTimeout(nico.timer); nico.iframe.remove(); nico = null; }
  setPlaying(false); setBusy(false); setProgress(0, 0);
  showResume(false);
}

/* ---------- YouTube（IFrame Player API） ---------- */
let ytApi = null;
function loadYtApi() {
  if (ytApi) return ytApi;
  ytApi = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (typeof prev === "function") prev(); resolve(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => reject(new Error("yt"));
    document.head.appendChild(s);
    setTimeout(() => reject(new Error("yt-timeout")), 15000);
  });
  ytApi.catch(() => { ytApi = null; });
  return ytApi;
}
async function playYt(id, autoplay) {
  if (yt) {
    yt.want = { id, autoplay };
    if (yt.ready) applyYt();
    return;
  }
  destroyPlayers();
  showMsg("プレイヤーを読み込んでいます…");
  setControls({ play: false, seekOn: false, dig: true, next: true });   // 再生・シークはプレイヤーの準備ができてから
  let YTns;
  try { YTns = await loadYtApi(); } catch (e) {
    showMsg("動画プレイヤーを読み込めませんでした", "時間をおいて、ページを読み込み直してください");
    setControls({ play: false, seekOn: false, dig: true, next: true });
    return;
  }
  const cur = items[st.idx];
  if (!cur || cur.kind !== "yt" || cur.id !== id || yt || nico) return;   // 読み込み中に曲が変わった
  const host = document.createElement("div"); host.id = "player";
  screen.replaceChildren(host);
  const vars = { controls: 0, playsinline: 1, rel: 0, cc_load_policy: 0, iv_load_policy: 3, autoplay: autoplay ? 1 : 0 };   // R-036-a: 字幕・アノテーションを既定で出さない
  if (/^https?:$/.test(location.protocol)) vars.origin = location.origin;
  const me = { player: null, ready: false, want: { id, autoplay }, loaded: id };
  yt = me;
  setTimeout(() => { if (yt === me && !me.ready) setNote("動画の読み込みに時間がかかっています。「次の曲へ」もお試しください"); }, 15000);
  me.player = new YTns.Player(host, {
    width: "100%", height: "100%", videoId: id, playerVars: vars,
    events: {
      onReady: () => {
        if (yt !== me) return;
        me.ready = true;
        const f = screen.querySelector("iframe"); if (f) f.title = "応募作品の動画（YouTube）";
        setControls({ play: true, seekOn: true, dig: true, next: true });
        setNote("");
        applyYt();
        hideCaptions(me.player);
      },
      onStateChange: e => {
        if (yt !== me) return;
        const S = YTns.PlayerState;
        if (e.data === S.PLAYING) { setPlaying(true); setBusy(false); setIntent(true); st.fails = 0; hideCaptions(me.player); if (me.loaded === (items[st.idx] || {}).id) markViewed(); }
        else if (e.data === S.BUFFERING) { setBusy(true); }
        else if (e.data === S.PAUSED) { setPlaying(false); setBusy(false); pausedOutside(); }
        else if (e.data === S.ENDED) { clearResume(); setPlaying(false); setBusy(false); setIntent(false, true); setProgress(st.dur || 1, st.dur || 1); }
        else if (e.data === S.CUED) { setPlaying(false); setBusy(false); pausedOutside(); }
      },
      onError: e => { if (yt === me && YT_ERRORS.includes(Number(e.data))) skipBroken(); },
    },
  });
}
/* R-036-a 字幕を消す。cc_load_policy=0 は視聴者側の「字幕を常に表示」設定には負けるため、
 * onReady・曲の読み込み・再生開始のたびに字幕モジュールを外す。unloadModule は公式に文書化されていない API なので、
 * 無い・例外が出るときは何もしない（プレイヤーの上に物を重ねたり CSS で隠したりはしない＝D-046） */
function hideCaptions(p) {
  for (const m of ["captions", "cc"]) {
    try { if (p && typeof p.unloadModule === "function") p.unloadModule(m); } catch (e) { /* 非公式 API：失敗しても再生は続ける */ }
  }
}
function applyYt() {
  const w = yt.want;
  if (w.id !== yt.loaded) {
    yt.loaded = w.id;
    setProgress(0, 0);
    if (w.autoplay) { yt.player.loadVideoById(w.id); setBusy(true); } else yt.player.cueVideoById(w.id);
    hideCaptions(yt.player);
  } else if (w.autoplay) {
    yt.player.playVideo();
  }
  w.autoplay = false;
}

/* ---------- ニコニコ動画（埋め込みプレイヤー。postMessage の API は非公式） ---------- */
function nicoSend(eventName, data) {
  if (!nico || !nico.iframe.contentWindow) return;
  const msg = { eventName, sourceConnectorType: 1, playerId: nico.pid };
  if (data) msg.data = data;
  try { nico.iframe.contentWindow.postMessage(msg, NICO_ORIGIN); } catch (e) {}
}
function playNico(id, autoplay) {
  destroyPlayers();
  const pid = String(++nicoSeq);
  const f = document.createElement("iframe");
  f.id = "player";
  f.title = "応募作品の動画（ニコニコ動画）";
  f.allow = "autoplay; fullscreen";
  f.allowFullscreen = true;
  f.src = NICO_ORIGIN + "/watch/" + id + "?jsapi=1&playerId=" + pid;
  nico = { iframe: f, pid, ok: false, fallback: false, ct: 0, at: 0, dur: 0, autoplay, timer: 0 };
  screen.replaceChildren(f);
  // まだ応答が無いので、再生・シークは押せない。発掘！・次の曲へは使える
  setControls({ play: false, seekOn: false, dig: true, next: true });
  setNote("");
  const me = nico;
  me.timer = setTimeout(() => {
    if (nico !== me || me.ok) return;
    // 応答が無い：ページのボタンでは操作せず、プレイヤーを直接操作してもらう
    me.fallback = true;
    setControls({ play: false, seekOn: false, dig: true, next: true });
    setNote("この動画は、動画の画面の中の再生ボタンで再生してください");
  }, NICO_WAIT_MS);
}
function nicoReady() {
  if (!nico || nico.ok) return;
  nico.ok = true; clearTimeout(nico.timer);
  setControls({ play: true, seekOn: true, dig: true, next: true });
  setNote("");
  if (nico.autoplay) { nico.autoplay = false; nicoSend("play"); setBusy(true); }
}
window.addEventListener("message", e => {
  if (e.origin !== NICO_ORIGIN) return;                       // ニコニコの埋め込み以外は無視
  if (!nico || e.source !== nico.iframe.contentWindow) return;
  let d = e.data;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch (err) { return; } }
  if (!d || typeof d !== "object" || typeof d.eventName !== "string") return;
  if (d.playerId != null && String(d.playerId) !== nico.pid) return;
  const data = d.data && typeof d.data === "object" ? d.data : {};
  switch (d.eventName) {
    case "loadComplete": {
      const len = data.videoInfo && Number(data.videoInfo.lengthInSeconds);
      if (len > 0) nico.dur = len;
      nicoReady();
      break;
    }
    case "playerMetadataChange": {
      const m = data.playerMetadata;
      if (!m) break;
      nicoReady();
      const ct = Number(m.currentTime);                       // ミリ秒
      if (isFinite(ct)) { nico.ct = ct / 1000; nico.at = performance.now(); }
      let du = Number(m.duration);
      if (!(nico.dur > 0) && du > 0) nico.dur = du > 20000 ? du / 1000 : du;   // 単位が秒かミリ秒か不確かなため
      break;
    }
    case "playerStatusChange":
    case "statusChange": {
      nicoReady();
      const s = Number(data.playerStatus);
      if (s === 2) { setPlaying(true); setBusy(false); setIntent(true); st.fails = 0; markViewed(); }
      else if (s === 3) { setPlaying(false); setBusy(false); pausedOutside(); }
      else if (s === 4) { clearResume(); setPlaying(false); setBusy(false); setIntent(false, true); nico.ct = nico.dur; }
      break;
    }
  }
});

/* ---------- 初回チュートリアル（R-033-a〜d）----------
 * 操作部のボタンを順に光らせ、吹き出しで説明する（全3ステップ）。
 * 表示中はプレイヤー（iframe）を作らない。プレイヤーの上に物を重ねないため（D-046）。閉じてから初めて読み込む。 */
function tutorialSeen() { try { return localStorage.getItem(TUT_KEY) === "1"; } catch (e) { return false; } }
function markTutorialSeen() { try { localStorage.setItem(TUT_KEY, "1"); } catch (e) {} }
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function startTutorial() {
  let resolveDone;
  const done = new Promise(r => { resolveDone = r; });
  const app = document.querySelector(".app");
  const rootEl = mk("div", "coach"); rootEl.id = "coach";
  const spot = mk("div", "coach-spot"); spot.setAttribute("aria-hidden", "true");
  const tip = mk("div", "coach-tip");
  tip.setAttribute("role", "dialog"); tip.setAttribute("aria-modal", "true");
  tip.setAttribute("aria-label", "操作のチュートリアル"); tip.setAttribute("aria-describedby", "coachText");
  const arrow = mk("span", "coach-arrow"); arrow.setAttribute("aria-hidden", "true");
  const count = mk("p", "coach-count");
  const text = mk("p", "coach-text"); text.id = "coachText"; text.setAttribute("aria-live", "polite");
  const btns = mk("div", "coach-btns");
  const skip = mk("button", "coach-skip", "スキップ"); skip.type = "button"; skip.id = "coachSkip";
  const go = mk("button", "coach-go", "次へ"); go.type = "button"; go.id = "coachGo";
  btns.append(skip, go);
  tip.append(arrow, count, text, btns);
  rootEl.append(spot, tip);

  let step = 0, target = null;
  const place = () => {
    if (!target) return;
    const r = target.getBoundingClientRect(), pad = 6, m = 12;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const br = getComputedStyle(target).borderTopLeftRadius;
    spot.style.left = (r.left - pad) + "px"; spot.style.top = (r.top - pad) + "px";
    spot.style.width = (r.width + pad * 2) + "px"; spot.style.height = (r.height + pad * 2) + "px";
    spot.style.borderRadius = br.endsWith("%") ? br : (parseFloat(br) || 0) + pad + "px";
    const w = Math.min(340, vw - m * 2);
    tip.style.width = w + "px";
    const th = tip.offsetHeight, gap = pad + 14, cx = r.left + r.width / 2;
    const left = Math.round(Math.min(Math.max(cx - w / 2, m), vw - m - w));
    let top, side;
    if (r.top - gap - th >= m) { top = r.top - gap - th; side = "above"; }
    else { top = Math.max(m, Math.min(r.bottom + gap, vh - m - th)); side = "below"; }
    tip.style.left = left + "px"; tip.style.top = Math.round(top) + "px";
    tip.dataset.side = side;
    arrow.style.left = Math.round(Math.min(Math.max(cx - left, 20), w - 20)) + "px";
  };
  const show = n => {
    step = n;
    if (target) target.classList.remove("coach-target");
    target = $(TUT_STEPS[n].target);
    target.classList.add("coach-target");
    rootEl.dataset.step = String(n + 1);
    count.textContent = (n + 1) + " / " + TUT_STEPS.length;
    text.textContent = TUT_STEPS[n].text;
    go.textContent = n === TUT_STEPS.length - 1 ? "はじめる" : "次へ";
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
    place();
    go.focus({ preventScroll: true });
  };
  const onKey = e => {
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "Tab") {           // フォーカスは吹き出しのボタンの中だけを回る
      const f = [skip, go], i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  };
  const close = seen => {
    if (!coach) return;
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true);
    if (ro) ro.disconnect();
    if (target) target.classList.remove("coach-target");
    rootEl.remove();
    app.inert = false; app.removeAttribute("aria-hidden");
    for (const e of siteChrome()) { e.inert = false; e.removeAttribute("aria-hidden"); }
    document.body.classList.remove("coaching");
    coach = null;
    if (seen) markTutorialSeen();
    resolveDone();
  };
  go.addEventListener("click", () => { if (step < TUT_STEPS.length - 1) show(step + 1); else close(true); });
  skip.addEventListener("click", () => close(true));
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
  // R-039-c: X の埋め込みが後から読み込まれて高さが変わっても、吹き出しと光の位置を合わせ直す
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => place()) : null;
  if (ro) ro.observe(app);

  app.inert = true; app.setAttribute("aria-hidden", "true");
  for (const e of siteChrome()) { e.inert = true; e.setAttribute("aria-hidden", "true"); }   // R-046-d: サイトのヘッダー・メニューも背面に
  document.body.classList.add("coaching");
  document.body.append(rootEl);
  coach = { root: rootEl, close };
  show(0);
  return { done, abort: () => close(false) };
}

/* ---------- 操作 ---------- */
function togglePlay() {
  if (btnPlay.disabled) return;
  if (yt && yt.ready) {
    if (st.playing || st.busy) { setIntent(false, true); yt.player.pauseVideo(); setBusy(false); }
    else { setIntent(true); yt.player.playVideo(); }
  } else if (nico && nico.ok) {
    if (st.playing) { setIntent(false, true); nicoSend("pause"); } else { setIntent(true); nicoSend("play"); setBusy(true); }
  }
}
function select(idx, autoplay) {
  st.idx = idx; st.seq++; st.viewed = false; st.fromLikes = false;
  setIntent(!!autoplay, true);
  resumeSnap = null; clearTimeout(resumeTimer); showResume(false);
  if (st.dug || st.digging) rebury();
  setProgress(0, 0);
  const it = items[idx];
  if (it.kind === "yt") {
    if (nico) destroyPlayers();
    playYt(it.id, autoplay);
  } else {
    playNico(it.id, autoplay);
  }
}
function nextSong() {
  if (btnNext.disabled || !items.length) return;
  setNote("");
  select(draw(), true);
}
function skipBroken() {
  // 埋め込み禁止・削除などで再生できない動画は、自動で次へ
  clearResume();                                         // R-058-a：飛ばした作品からは始めない
  st.fails++;
  if (st.fails >= items.length) {
    closed("いま再生できる作品がありません");
    return;
  }
  setNote("再生できない動画だったので、次の曲へ進みました");
  select(draw(), true);
}

/* シークバー（時間の数字は出さない） */
seek.addEventListener("pointerdown", () => { st.dragging = true; });
seek.addEventListener("input", () => { st.dragging = true; root.style.setProperty("--p", (seek.value / 10) + "%"); });
seek.addEventListener("change", () => {
  st.dragging = false;
  const t = seek.value / 1000 * (st.dur || 0);
  if (!(st.dur > 0)) return;
  if (yt && yt.ready) yt.player.seekTo(t, true);
  else if (nico && nico.ok) { nicoSend("seek", { time: Math.round(t * 1000) }); nico.ct = t; nico.at = performance.now(); }
});
window.addEventListener("pointerup", () => { if (st.dragging) setTimeout(() => { st.dragging = false; }, 0); });

/* 進み具合（約4回/秒） */
setInterval(() => {
  if (yt && yt.ready && typeof yt.player.getCurrentTime === "function") {
    const d = Number(yt.player.getDuration()) || 0, c = Number(yt.player.getCurrentTime()) || 0;
    if (d > 0) setProgress(c, d);
  } else if (nico && nico.ok && nico.dur > 0) {
    const c = nico.ct + (st.playing ? (performance.now() - nico.at) / 1000 : 0);
    setProgress(Math.min(c, nico.dur), nico.dur);
  }
}, 250);

/* 再生中は石板とたいまつが灯る（音量は取れないので一定） */
let pulse = 0;
(function glow() {
  const target = st.playing ? .55 : .12;
  pulse = reduceMotion.matches ? target : pulse + (target - pulse) * .08;
  root.style.setProperty("--pulse", pulse.toFixed(3));
  requestAnimationFrame(glow);
})();

/* ---------- 応援コメント（R-033-e）：sanitize 済みの値（ハンドル・動画 ID）だけから本文を作る ---------- */
function videoUrl(w) { return w.kind === "yt" ? "https://www.youtube.com/watch?v=" + w.id : "https://www.nicovideo.jp/watch/" + w.id; }
function cheerHref(w) {
  const body = CHEER_TEXT + (w.x ? " @" + w.x : "") + " " + videoUrl(w);
  return "https://x.com/intent/post?text=" + encodeURIComponent(body);
}

/* ---------- 発掘の演出（発掘スペースの中だけ。プレイヤーには重ねない） ---------- */
function fillFind() {
  const w = items[st.idx];
  $("fNo").textContent = "発掘No." + String(st.seq).padStart(2, "0");
  $("fName").textContent = w.name;
  const fx = $("fX"); fx.textContent = "";
  if (w.x) {
    const a = document.createElement("a");
    a.href = "https://x.com/" + w.x;
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = "x.com/" + w.x;
    a.setAttribute("aria-label", w.name + " の X（新しいタブで開きます）");
    fx.append(a);
  } else {
    const sm = document.createElement("small"); sm.textContent = "（X の登録なし）"; fx.append(sm);
  }
  // 「これ好き！」（R-040-a）と応援コメントのボタンは、発掘したときにだけ DOM に入れる（発掘前は本文も入れない）
  const fl = $("fLike"); fl.textContent = "";
  fl.append(makeLike());
  updateLike();
  const fc = $("fCheer"); fc.textContent = "";
  const ca = document.createElement("a");
  ca.className = "cheer";
  ca.href = cheerHref(w);
  ca.target = "_blank"; ca.rel = "noopener";
  ca.textContent = "応援コメントを送る";
  ca.setAttribute("aria-label", "応援コメントを送る（X の投稿画面を新しいタブで開きます）");
  fc.append(ca);
}
function dig() {
  if (btnDig.disabled || st.dug || st.digging || st.idx < 0) return;
  fillFind();
  const ms = reduceMotion.matches ? 250 : 1200;
  site.style.setProperty("--dig-ms", ms + "ms");
  site.classList.remove("burying"); site.classList.add("digging");
  st.digging = true; btnDig.setAttribute("aria-disabled", "true");
  if (!reduceMotion.matches) spawnDebris(ms);
  const idx = st.idx;
  setTimeout(() => {
    if (!st.digging || st.idx !== idx) return;
    st.digging = false; st.dug = true;
    site.classList.remove("digging"); site.classList.add("dug");
    face.inert = false;
    live.textContent = items[idx].name + " を発掘しました";
  }, ms);
}
function spawnDebris(ms) {
  debris.textContent = "";
  const cols = ["#5a3320", "#7a5640", "#3c1e11", "#8a6248", "#4a2716"];
  for (let i = 0; i < 34; i++) {
    const f = i / 34, el = document.createElement("i");
    el.style.cssText = `left:${6 + f * 86}%;top:${10 + Math.random() * 60}%;--s:${3 + Math.random() * 7}px;--c:${cols[i % 5]};--d:${(f * ms * .9) | 0}ms;--dx:${(Math.random() * 40 - 20) | 0}px;--dy:${(50 + Math.random() * 110) | 0}px;--r:${(Math.random() * 360) | 0}deg`;
    debris.appendChild(el);
  }
  setTimeout(() => { debris.textContent = ""; }, ms + 1000);
}
function rebury() {
  st.dug = false; st.digging = false;
  face.inert = true; btnDig.removeAttribute("aria-disabled");
  site.classList.remove("dug", "digging"); debris.textContent = "";
  void site.offsetWidth;
  site.classList.add("burying");
  const clear = () => { ["fNo", "fName", "fX", "fLike", "fCheer"].forEach(id => { $(id).textContent = ""; }); };
  if (reduceMotion.matches) clear();
  setTimeout(() => { if (!st.dug && !st.digging) { site.classList.remove("burying"); clear(); } }, reduceMotion.matches ? 0 : 460);
}

btnPlay.addEventListener("click", togglePlay);
btnDig.addEventListener("click", dig);
btnNext.addEventListener("click", nextSong);
document.addEventListener("keydown", e => {
  if (coach || likesIsOpen() || menuIsOpen() || e.altKey || e.ctrlKey || e.metaKey) return;     // チュートリアル中・好きリスト・メニューを開いている間はページの操作キーを使わない
  const t = e.target;
  if (t && t.tagName === "A") return;
  if (e.code === "Space" || e.key === " ") { e.preventDefault(); if (!e.repeat) togglePlay(); }
  else if (e.key === "ArrowRight" && t !== seek) { e.preventDefault(); nextSong(); }
});
document.addEventListener("keyup", e => { if (!coach && !likesIsOpen() && !menuIsOpen() && (e.code === "Space" || e.key === " ") && !(e.target && e.target.tagName === "A")) e.preventDefault(); });

/* ---------- 外から戻ったら続きから（R-042-a） ----------
 * スマホでは、X や応援コメントで別のアプリ・タブに移るとページが裏に回り、ブラウザが再生を止める（裏で流し続けることはしない。D-046・D-059）。
 * 裏に回ったときに「再生中だったか」と位置を覚え、戻ったら止まった所から続きを再生する。自分で一時停止していたときは再生しない。
 * 端末に自動再生を止められて始まらないときは、プレイヤーのすぐ下（外）に「続きから再生」ボタンを出す。表示回数は増やさない（同じ読み込みのまま）。 */
let resumeSnap = null, resumeTimer = 0, intentLost = { at: 0, hard: true };
function setIntent(v, hard) {
  st.intent = !!v;
  if (!v) intentLost = { at: performance.now(), hard: !!hard };
}
// プレイヤーから「止まった」と来た：ページが見えているときだけ、聴き手が止めたとみなす（裏に回って止まったときは覚えておく）
function pausedOutside() { if (st.intent && document.visibilityState !== "hidden") setIntent(false, false); }
function curTime() {
  if (yt && yt.ready) { try { return Number(yt.player.getCurrentTime()) || 0; } catch (e) { return st.cur || 0; } }
  if (nico && nico.ok) return nico.ct + (st.playing ? (performance.now() - nico.at) / 1000 : 0);
  return st.cur || 0;
}
function showResume(v) {
  if (!btnResume || btnResume.hidden === !v) return;
  btnResume.hidden = !v;
  if (v) live.textContent = "「続きから再生」を押すと、止まった所から流れます";
}
function onHide() {
  clearTimeout(resumeTimer);
  if (resumeSnap || coach || st.idx < 0 || !items[st.idx]) return;
  if (!((yt && yt.ready) || (nico && nico.ok))) return;
  // ブラウザによっては、裏に回る直前に「止まった」が届く。ボタン以外で止まって1秒以内なら、再生中だったとみなす
  const justLost = !intentLost.hard && performance.now() - intentLost.at < 1000;
  if (!(st.intent || st.playing || justLost)) return;
  resumeSnap = { seq: st.seq, t: curTime() };
}
function playFrom(t) {
  if (yt && yt.ready) {
    let c = 0; try { c = Number(yt.player.getCurrentTime()) || 0; } catch (e) {}
    if (t > 0 && c < t - 3) { try { yt.player.seekTo(t, true); } catch (e) {} }   // プレイヤーが頭に戻っていたら、止まった所へ
    setIntent(true); yt.player.playVideo();
    return true;
  }
  if (nico && nico.ok) {
    if (t > 0 && curTime() < t - 3) { nicoSend("seek", { time: Math.round(t * 1000) }); nico.ct = t; nico.at = performance.now(); }
    setIntent(true); nicoSend("play"); setBusy(true);
    return true;
  }
  return false;
}
function watchStart(seq) {
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    if (document.visibilityState === "hidden" || st.seq !== seq || st.playing || likesIsOpen() || menuIsOpen()) return;
    showResume(true);
  }, RESUME_WAIT_MS);
}
function onShow() {
  if (document.visibilityState === "hidden") return;
  const r = resumeSnap; resumeSnap = null;
  if (!r || coach || st.idx < 0 || st.seq !== r.seq || st.playing || likesIsOpen()) return;   // 別の曲になった・すでに流れている（PC の別タブなど）
  if (menuIsOpen()) { menuResume = true; return; }      // R-046-d: メニューを開いたまま戻った → 閉じたときに続きから
  if (!playFrom(r.t)) return;
  watchStart(r.seq);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") onHide(); else onShow(); });
window.addEventListener("pagehide", onHide);
window.addEventListener("pageshow", onShow);           // bfcache から戻ったときも
btnResume.addEventListener("click", () => {
  showResume(false);
  clearTimeout(resumeTimer);
  playFrom(0);
});

/* ---------- 好きリスト（R-042-b）：この端末で「これ好き！」した作品の一覧 ----------
 * 端末の localStorage（動画の記録と日時）だけから作り、サーバーには何も送らない。名前・X は最新の作品リストから引く。
 * リストから外れた作品は出さない。<dialog> はプレイヤーの上に重なるので、開いている間は動画を一時停止し、閉じたら続きから再生する（D-046）。 */
let likesResume = false, likesPlayed = false;
function likesIsOpen() { return likesPanel.hasAttribute("open"); }
function likesEntries() {
  const arr = likedArr(), at = likedAt(), seen = new Set(), out = [];
  arr.forEach((k, i) => {
    if (seen.has(k) || !keyIdx.has(k)) return;
    seen.add(k);
    const t = Number(at[k]);
    out.push({ k, i, t: t > 0 ? t : 0, w: items[keyIdx.get(k)] });
  });
  return out.sort((a, b) => (b.t - a.t) || (b.i - a.i));     // 新しい順（日時のない前からの記録は、押した順の新しい方から）
}
function updateLikesBtn() {
  const n = items.length ? likesEntries().length : 0;
  likesN.textContent = "（" + n + "）";
  likesOpen.dataset.n = String(n);
}
function siteLabel(w) { return w.kind === "yt" ? "YouTube" : "ニコニコ動画"; }
function renderLikes() {
  const list = likesEntries(), cur = st.idx >= 0 && items[st.idx] ? keyOf(items[st.idx]) : "";
  likesList.textContent = "";
  for (const { k, t, w } of list) {
    const li = mk("li", "likes-item");
    if (k === cur) li.dataset.current = "1";
    li.append(mk("p", "li-name", w.name));
    if (t) {
      const d = new Date(t);
      li.append(mk("p", "li-when", (d.getMonth() + 1) + "月" + d.getDate() + "日に「これ好き！」"));
    }
    const links = mk("p", "li-links");
    if (w.x) {
      const a = mk("a", "li-x", "x.com/" + w.x);
      a.href = "https://x.com/" + w.x; a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("aria-label", w.name + " の X（新しいタブで開きます）");
      links.append(a);
    } else links.append(mk("small", "", "（X の登録なし）"));
    const v = mk("a", "li-video", siteLabel(w) + "で開く");
    v.href = videoUrl(w); v.target = "_blank"; v.rel = "noopener";
    v.setAttribute("aria-label", w.name + " の動画を" + siteLabel(w) + "で開く（新しいタブで開きます）");
    links.append(v);
    li.append(links);
    const b = mk("button", "li-play");
    b.type = "button"; b.dataset.key = k;
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M7 4.5v15l13-7.5z");
    svg.append(path);
    b.append(svg, document.createTextNode("ここで聴く"));
    b.setAttribute("aria-label", w.name + " をここで聴く");
    b.addEventListener("click", () => playHere(k));
    li.append(b);
    likesList.append(li);
  }
  likesEmpty.hidden = list.length > 0;
}
function openLikes() {
  if (!items.length || coach || likesIsOpen() || menuIsOpen()) return;
  renderLikes();
  likesPlayed = false;
  likesResume = st.playing || st.busy;
  if (likesResume) {
    setIntent(false, true);
    if (yt && yt.ready) yt.player.pauseVideo(); else if (nico && nico.ok) nicoSend("pause");
    setBusy(false);
  }
  showResume(false); clearTimeout(resumeTimer);
  if (typeof likesPanel.showModal === "function") likesPanel.showModal(); else likesPanel.setAttribute("open", "");
  likesClose.focus();
}
function closeLikes() {
  if (!likesIsOpen()) return;
  if (typeof likesPanel.close === "function") likesPanel.close(); else { likesPanel.removeAttribute("open"); onLikesClosed(); }
}
function onLikesClosed() {
  const again = likesResume && !likesPlayed;
  likesResume = false;
  if (!likesPlayed) likesOpen.focus({ preventScroll: true });
  if (again && playFrom(0)) watchStart(st.seq);           // 開く前に流れていたら、続きから
}
function playHere(k) {
  const idx = keyIdx.get(k);
  if (idx == null) return;
  likesPlayed = true;
  closeLikes();
  if (idx !== st.idx) {
    // シャッフルバッグ：この周の残りから外し、出たことにする（次の曲へは今までどおり残りから）
    const j = bag.indexOf(k);
    if (j >= 0) bag.splice(j, 1);
    if (!bagDone.includes(k)) bagDone.push(k);
    bagLast = k; lastIdx = idx;
    saveBag();
    setNote("");
    select(idx, true);
    st.fromLikes = true;                                 // R-043-b：この読み込みは view を送らない（select のあと。再生開始の通知より先）
  } else if (!st.playing && !st.busy) {
    st.fromLikes = true;                                 // R-043-b：今の作品を好きリストから聴き直す場合も、まだ数えていなければ数えない
    if (yt && !yt.ready) yt.want.autoplay = true;
    else if (!playFrom(0) && nico) nico.autoplay = true;
  }
  if (!st.dug && !st.digging) dig();                     // もう発掘済みの作品なので、名前と X を出す
  (btnPlay.disabled ? btnDig : btnPlay).focus({ preventScroll: true });
}
likesOpen.addEventListener("click", openLikes);
likesClose.addEventListener("click", closeLikes);
likesPanel.addEventListener("close", onLikesClosed);
likesPanel.addEventListener("click", e => {
  if (e.target !== likesPanel) return;                  // 外側（背景）を押したら閉じる
  const r = likesPanel.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeLikes();
});
likesPanel.addEventListener("keydown", e => {
  if (e.key === "Escape" && typeof likesPanel.showModal !== "function") { e.preventDefault(); closeLikes(); }
});

/* ---------- サイトのヘッダーとスマホのメニュー（R-046-d） ----------
 * サイト（assets/main.js）と同じ動き：ハンバーガーで全画面メニュー、Esc・リンクで閉じる、Tab はヘッダーとメニューの中を回る、背面は inert。
 * メニューはプレイヤーを覆う（D-046）ので、開くときに再生中なら一時停止し、閉じたら（ページを離れなければ）続きから再生する（好きリストと同じ）。 */
const menuBtn = document.querySelector(".menu-btn"), spMenu = $("sp-menu"), siteHeader = $("site-header");
function siteChrome() { return [siteHeader, spMenu].filter(Boolean); }
let menuResume = false;
function menuIsOpen() { return !!(menuBtn && menuBtn.getAttribute("aria-expanded") === "true"); }
function setMenu(open) {
  if (!menuBtn || !spMenu || open === menuIsOpen()) return;
  if (open && coach) return;
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
  spMenu.classList.toggle("is-open", open);
  document.body.classList.toggle("is-menu-open", open);
  const app = document.querySelector(".app");
  if (app) { app.inert = open; if (open) app.setAttribute("aria-hidden", "true"); else app.removeAttribute("aria-hidden"); }
  if (open) {
    if (likesIsOpen()) closeLikes();
    menuResume = st.playing || st.busy;
    if (menuResume) {
      setIntent(false, true);
      if (yt && yt.ready) { try { yt.player.pauseVideo(); } catch (e) {} } else if (nico && nico.ok) nicoSend("pause");
      setBusy(false);
    }
    showResume(false); clearTimeout(resumeTimer);
    requestAnimationFrame(() => requestAnimationFrame(() => { const a = spMenu.querySelector("a"); if (a) a.focus({ preventScroll: true }); }));
  } else {
    const again = menuResume;
    menuResume = false;
    if (again && document.visibilityState !== "hidden" && playFrom(0)) watchStart(st.seq);   // 開く前に流れていたら、続きから
  }
}
if (menuBtn && spMenu) {
  menuBtn.addEventListener("click", () => setMenu(!menuIsOpen()));
  spMenu.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a) return;
    if (a.getAttribute("aria-current") === "page") e.preventDefault();      // いまのページ（作品発掘）は閉じるだけ
    else menuResume = false;                                                 // ほかのページへ移る：再生は戻さない
    setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (!menuIsOpen()) return;
    if (e.key === "Escape") { e.preventDefault(); setMenu(false); menuBtn.focus(); }
    else if (e.key === "Tab") {
      const list = [...document.querySelectorAll("#site-header a, #site-header button, #sp-menu a")].filter(el => el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1], i = list.indexOf(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || i === -1)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || i === -1)) { e.preventDefault(); first.focus(); }
    }
  }, true);
  window.addEventListener("resize", () => { if (window.innerWidth >= 1100 && menuIsOpen()) setMenu(false); });
}

/* ---------- 開始 ---------- */
(async () => {
  showMsg("発掘の準備をしています…");
  const loading = loadData();               // データの取得はチュートリアルと並行して先に進める
  const lowing = loadLow();                 // R-039-g B：表示回数が少ない作品の一覧（STATS_URL が空なら取得しない）
  const withTutorial = !!dataSource() && !tutorialSeen();
  if (withTutorial) {
    // 初回だけ：チュートリアルのあいだ、プレイヤー枠は待機画面（iframe はまだ作らない）
    showMsg("説明のあとで、動画を読み込みます", "まずは、操作のしかたをご案内します");
    const tut = startTutorial();
    loading.then(list => { if (!list.length) tut.abort(); });   // 載せる作品が無いときは出さない（閉じた記録もしない）
    await tut.done;
  }
  items = await loading;
  if (!items.length) { closed(); return; }
  restoreBag();
  likesOpen.hidden = false; updateLikesBtn();      // R-042-b
  // B の一覧は少しだけ待つ（間に合わなければ A だけで始め、届いたら残りを並べ直す）
  const low = await Promise.race([lowing, new Promise(r => setTimeout(() => r(undefined), 2500))]);
  if (low) applyLow(low); else if (low === undefined) lowing.then(l => { if (l) applyLow(l); });
  select(firstDraw(), false); // 最初の1曲は、再生ボタンを押してから（自動再生しない）。R-058-a：前回の続きの作品があればそこから
  if (withTutorial) (btnPlay.disabled ? btnDig : btnPlay).focus({ preventScroll: true });   // チュートリアルを閉じたあとのフォーカス先
})();

// 確認用（中身の名前は出さない）
window.__hakkutsu = {
  get count() { return items.length; }, get kind() { return st.idx >= 0 && items[st.idx] ? items[st.idx].kind : ""; },
  get st() { return { ...st }; }, get bag() { return bag.slice(); }, get lastIdx() { return lastIdx; }, get resumeKey() { return bagResume; },
  get key() { return st.idx >= 0 && items[st.idx] ? keyOf(items[st.idx]) : ""; },
  get yt() { return yt ? yt.player : null; }, get nico() { return nico ? { ok: nico.ok, fallback: nico.fallback } : null; },
  get tutorial() { return !!coach; },
  get resume() { return { pending: !!resumeSnap, shown: !btnResume.hidden }; },   // R-042-a
  get likes() { return likesEntries().map(e => e.k); },                           // R-042-b（並び順のキーだけ）
  get menu() { return menuIsOpen(); },                                            // R-046-d
};
})();
