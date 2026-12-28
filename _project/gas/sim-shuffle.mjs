// 発掘ページのランダムの出し方のシミュレーション（R-039-g）
// 使い方: node _project/gas/sim-shuffle.mjs [作品数=210] [端末数=1000] [seed=1]
//
// 比べる3つ：
//   今の方式 … ページを開くたびに新しくシャッフル（開き直すと最初から。端末どうしの連携なし）
//   A だけ   … シャッフルバッグの残りを端末に保存し、開き直しても続きから（hakkutsu/app.js の restoreBag / refill / draw と同じ手順）
//   A＋B    … A に加えて、バッグを作るときに「表示回数が少ない作品」（hakkutsu-stats.gs の buildLowList、5分キャッシュ）を前に寄せる
//
// 端末のモデル：端末ごとに視聴数 1〜30 曲（一様）。それを 1〜10 曲ずつの「開いている間」（セッション）に分け、
// セッションの間は 1〜48 時間あける（＝開き直し）。1曲 4 分。端末の最初の来訪は 7 日間に一様に散らばる。
// 1曲出したら、その場で表示回数 1（再生が始まったとみなす）。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const N = Number(process.argv[2] || 210), DEVICES = Number(process.argv[3] || 1000), SEED = Number(process.argv[4] || 1);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// hakkutsu-stats.gs の buildLowList をそのまま使う
const gs = readFileSync(join(here, 'hakkutsu-stats.gs'), 'utf8');
const gctx = { console: { log() {}, error() {} } };
vm.createContext(gctx);
vm.runInContext(gs, gctx, { filename: 'hakkutsu-stats.gs' });

function run(mode, seed) {
  const rnd = mulberry32(seed);
  vm.runInContext('Math', gctx).random = rnd;
  const R = n => Math.floor(rnd() * n);
  const keys = Array.from({ length: N }, (_, i) => 'k' + i);
  const list = Object.fromEntries(keys.map(k => [k, '']));
  const views = Object.fromEntries(keys.map(k => [k, 0]));

  // ---- page と同じ手順（hakkutsu/app.js） ----
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lowFirst = (ks, low) => { if (!low) return shuffle(ks.slice()); const lo = [], hi = []; for (const k of ks) (low.has(k) ? lo : hi).push(k); return shuffle(lo).concat(shuffle(hi)); };
  const notLastFirst = (a, last) => { if (a.length > 1 && a[0] === last) [a[0], a[1]] = [a[1], a[0]]; return a; };

  // 端末とセッションを作る
  const DAY = 24 * 60, DUR = 4;   // 分
  const devs = [];
  const events = [];   // セッションの始まり
  for (let d = 0; d < DEVICES; d++) {
    const total = 1 + R(30);
    const dev = { id: d, seen: [], saved: null };
    devs.push(dev);
    let t = R(7 * DAY), left = total;
    while (left > 0) {
      const n = Math.min(left, 1 + R(10));
      events.push({ t, d, n });
      left -= n;
      t += n * DUR + 60 + R(47 * 60);
    }
  }
  events.sort((a, b) => a.t - b.t);

  let low = null, lowAt = -1e9;
  const lowNow = t => {
    if (mode !== 'AB') return null;
    if (t - lowAt >= 5) { low = new Set(gctx.buildLowList(list, views)); lowAt = t; }
    return low;
  };

  for (const ev of events) {
    const dev = devs[ev.d];
    // ページを開く
    let bag, done, last, b, lowKeys = null;
    if (mode === 'now') { bag = []; done = []; last = ''; b = false; }
    else {
      const s = dev.saved;
      bag = s ? s.rest.slice() : []; done = s ? s.done.slice() : []; last = s ? s.last : ''; b = s ? s.b : false;
      if (!bag.length) done = [];
    }
    if (mode === 'AB') {
      lowKeys = lowNow(ev.t);
      if (lowKeys && lowKeys.size && !b && bag.length) { bag = notLastFirst(lowFirst(bag, lowKeys), last); b = true; }
    }
    for (let i = 0; i < ev.n; i++) {
      if (!bag.length) { bag = notLastFirst(lowFirst(keys, lowKeys && lowKeys.size ? lowKeys : null), last); done = []; b = !!(lowKeys && lowKeys.size); }
      const k = bag.shift(); done.push(k); last = k;
      views[k]++;
      dev.seen.push(k);
    }
    if (mode !== 'now') dev.saved = { rest: bag, done, last, b };
  }

  // ---- 集計 ----
  const v = Object.values(views);
  const mean = v.reduce((a, x) => a + x, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / v.length);
  let rep = 0, firstRep = [], minGap = Infinity;
  for (const dev of devs) {
    const pos = new Map(); let first = 0;
    dev.seen.forEach((k, i) => {
      if (pos.has(k)) { if (!first) first = i + 1; minGap = Math.min(minGap, i - pos.get(k)); }
      pos.set(k, i);
    });
    if (first) { rep++; firstRep.push(first); }
  }
  firstRep.sort((a, b) => a - b);
  const totalViews = v.reduce((a, x) => a + x, 0);
  return { min: Math.min(...v), max: Math.max(...v), mean, sd, totalViews, rep, firstRep, minGap };
}

const name = { now: '今の方式', A: 'A だけ', AB: 'A＋B' };
console.log(`作品 ${N} / 端末 ${DEVICES} / 視聴数 1〜30 曲（開き直しあり） / seed ${SEED}〜${SEED + 9} の10回の平均\n`);
console.log('方式      | 表示回数 最小 | 最大 | 平均 | 標準偏差 | 同じ作品が2回出た端末 | 2回目が出るまでの曲数（最短・中央値） | 同じ作品の間隔の最短');
for (const m of ['now', 'A', 'AB']) {
  const rs = Array.from({ length: 10 }, (_, i) => run(m, SEED + i));
  const avg = f => rs.reduce((a, r) => a + f(r), 0) / rs.length;
  const fr = rs.flatMap(r => r.firstRep).sort((a, b) => a - b);
  const gaps = rs.map(r => r.minGap).filter(isFinite);
  console.log(`${name[m].padEnd(8)} | ${avg(r => r.min).toFixed(1).padStart(6)} | ${avg(r => r.max).toFixed(1).padStart(5)} | ${avg(r => r.mean).toFixed(1)} | ${avg(r => r.sd).toFixed(2).padStart(6)} | ${avg(r => r.rep).toFixed(1).padStart(6)} 台（${(avg(r => r.rep) / DEVICES * 100).toFixed(1)}%） | ${fr.length ? fr[0] + '・' + fr[Math.floor(fr.length / 2)] : 'なし（30曲まで重複なし）'} | ${gaps.length ? Math.min(...gaps) + ' 曲' : '—'}`);
}
