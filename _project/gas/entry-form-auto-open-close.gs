/**
 * 歌魂GP2027 エントリーフォーム 自動オープン／クローズ（R-007-i）
 * 受付期間: 2026.12.26(土) 0:00:00 〜 2027.1.1(金) 23:59:59（日本時間）
 *
 * 使い方: フォームの「︙」→「スクリプト エディタ」にこのコードを貼り、
 *          関数 setup を1回だけ実行して権限を許可する。
 * 仕組み: setup 実行時から公開し「受付開始前」の案内を表示。開始の数分前に1分ごとのチェックを始め、期間に入ったら公開（回答受付）、
 *          期間が終わったら受付終了にして、チェックを止める。
 *          Googleのトリガーは最大1分ほど遅れることがあるため、締切直後の回答は
 *          回答シートのタイムスタンプで判断する（23:59:59 より後は無効）。
 */
const FORM_ID = '1kdhBp8_wFBKVznOx-N6v-PXoRcvWq5CSxc8PhG7oE2Q';
const START = new Date('2026-12-26T00:00:00+09:00'); // この時刻から受付
const END   = new Date('2027-01-02T00:00:00+09:00'); // この時刻から受付終了（＝1/1 23:59:59 まで）
// 受付開始前に表示する文（フォームを公開したまま「受付していません」状態にして見せる）
const BEFORE_MESSAGE =
  '歌魂GP2027 のエントリー受付は 2026.12.26(土) 0:00:00 から始まります（締切 2027.1.1(金) 23:59:59）。\n' +
  '受付開始までもう少しお待ちください。最新情報は公式X（@utaite_damashii）で。';
// 締切後に表示する文
const CLOSED_MESSAGE =
  '歌魂GP2027 のエントリー受付は終了しました（受付期間 2026.12.26(土) 0:00:00 〜 2027.1.1(金) 23:59:59）。\n' +
  '結果発表は 2027.1.10(日) 21:00〜 歌魂GP 公式YouTubeチャンネルで。';

/** 最初に1回だけ実行する */
function setup() {
  deleteTriggers_();
  const now = new Date();
  const watchFrom = new Date(START.getTime() - 5 * 60 * 1000); // 開始5分前から監視
  if (now < watchFrom) {
    ScriptApp.newTrigger('startWatching').timeBased().at(watchFrom).create();
  } else {
    startWatching();
  }
  tick(); // いまの状態に合わせる（開始前なら受付しない）
  Logger.log('setup 完了: %s', status_());
}

/** 1分ごとのチェックを始める（setup から自動で呼ばれる） */
function startWatching() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'startWatching')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
}

/** 期間に合わせて公開・受付を切り替える */
function tick() {
  const form = FormApp.openById(FORM_ID);
  const now = new Date();
  if (now < START) {
    // 公開はするが受付はしない → 回答者には BEFORE_MESSAGE が表示される
    if (!form.isPublished()) form.setPublished(true); // 公開すると受付も始まるので、すぐ下で止める
    if (form.isAcceptingResponses()) form.setAcceptingResponses(false);
    setClosedMessage_(form, BEFORE_MESSAGE);
  } else if (now < END) {
    if (!form.isPublished()) form.setPublished(true); // 公開すると回答受付も始まる
    if (!form.isAcceptingResponses()) form.setAcceptingResponses(true);
  } else {
    if (form.isAcceptingResponses()) form.setAcceptingResponses(false);
    setClosedMessage_(form, CLOSED_MESSAGE);
    deleteTriggers_(); // 終了したらチェックを止める
  }
}

/** 状態確認用（手動で実行するとログに出る） */
function showStatus() { Logger.log(status_()); }

function status_() {
  const form = FormApp.openById(FORM_ID);
  return JSON.stringify({
    published: form.isPublished(),
    accepting: form.isAcceptingResponses(),
    newPublishing: form.supportsAdvancedResponderPermissions(),
    triggers: ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction()),
  });
}

/** 受付停止中のメッセージを設定。失敗しても受付の開閉は止めない */
function setClosedMessage_(form, message) {
  try {
    form.setCustomClosedFormMessage(message);
  } catch (e) {
    try {
      form.setCustomClosedFormMessage(message.replace(/\n/g, ' ')); // 改行なしで再試行
    } catch (e2) {
      Logger.log('メッセージを設定できませんでした（受付の開閉は続けます）: %s', e2);
    }
  }
}

function deleteTriggers_() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
}
