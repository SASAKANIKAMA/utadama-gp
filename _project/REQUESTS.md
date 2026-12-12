# 依頼台帳（REQUESTS）

ルール: `.claude/CLAUDE.md` 参照。1行 = 1つの確認可能な項目。完了は「検証OK」かつ証拠ありのみ。

| ID | 依頼内容（要約） | ステータス | 証拠 / メモ |
|---|---|---|---|
| R-001-a | 歌魂GPの公式サイトを作る | 検証OK | 2026-12-05 公開URL https://sasakanikama.github.io/utadama-gp/ で実ブラウザ検証（検証担当・実装非関与）。B-01〜B-19 検証OK済の内容がそのまま公開: 公開版 index/entry/faq/style.css/main.js/favicon/ogp.jpg/archive-thumb.jpg がローカル HEAD 89f9d45（origin/main と一致）とバイト一致。3頁×PC1280/SP390 で 4xx/5xx・失敗 0件、JSエラー 0件、3フォント loaded、横スクロールなし、画像破損 0。SPメニュー開閉（ボタン/Esc）・メニューのアンカー/ページ遷移、内部リンク 63件・アンカー全解決、FAQ絞り込み（12件→各3件→12件）OK。スクショ: _project/evidence/verify-live/root-pc-fv.png, root-sp-afterscroll-full.png, entry.html-sp-full.png, faq.html-pc-full.png, root-sp-menu-open.png, faq-pc-filter-judge.png。ログ: _project/evidence/verify-live/playwright-log.txt。run.mjs 142/142 PASS |
| R-001-b | 「歌踊コレ」のようなWebページにする | 検証OK | research/reference-sites.md（実ページ撮影・実測）→ SPEC §4 に反映。B 項目すべて検証OK |
| R-001-g | 「歌動画、送ってもいいですか？」のようなWebページにする | 保留(URL不明) | 検索12通り＋GitHub検索で未発見。ユーザーにURLを確認（調べてもわからないため D-002 の例外） |
| R-001-c | オーケストレーション（役割分担した複数エージェント）で作る | 検証OK | 調査×2・実装・検証×3 のサブエージェント分担で実施（evidence/verify-v1〜v3） |
| R-001-d | 過去の修正案を忘れない仕組み | 実装済(未検証) | CLAUDE.md ①、本台帳、DECISIONS.md |
| R-001-e | 複数箇所の修正で一部しか直さない問題を防ぐ仕組み | 実装済(未検証) | CLAUDE.md ② |
| R-001-f | 「直した」と言って直していない問題を防ぐ仕組み | 実装済(未検証) | CLAUDE.md ③、verify/run.mjs |
| R-002-a | 過去開催の内容は YouTube と X で調べる | 検証OK | research/past-events.md（YouTube/X 一次情報、出典付き）。verify-v1〜v3 のファクトチェックで照合済み |
| R-002-b | 今回の概要はスプレッドシートを使う | 検証OK | source/brief.md に原文転記（2026-11-29） |
| R-002-c | 調べてわかることはユーザーに聞かない | 運用ルール | DECISIONS.md D-002 |
| R-002-d | リポジトリはおすすめの方法でよい | 検証OK | DECISIONS.md D-003 |
| R-002-e | 公開は GitHub Pages | 検証OK | 2026-12-05 実URL検証: / ・entry.html・faq.html 200、og:url（3頁）/ og:image（assets/ogp.jpg, 1200×630）が 200。管理ファイル非公開: _project/REQUESTS.md, SPEC.md, DECISIONS.md, source/brief.md, research/past-events.md, verify/checks.json, .claude/CLAUDE.md すべて 404。旧 https://sasakanikama.github.io/singer-diagnosis/ は 200 で診断開始〜設問1表示まで動作（JSエラー0, _project/evidence/verify-live/old-singer-diagnosis-sp-q1.png）、/singer-diagnosis/utadama-gp/ は 404（重複公開なし）。ログ: _project/evidence/verify-live/playwright-log.txt |

## 実装項目（SPEC v0.1 から分解。R-001-a の内訳）
| ID | 項目 | ステータス | 証拠 / メモ |
|---|---|---|---|
| B-01 | 共通: 固定ヘッダー（ロゴ・ナビ・主CTA）、SPハンバーガー全画面メニュー | 検証OK | verify-v2(b38017b): NG-1〜3 解消。entry/faq SPメニューXアイコン 18×18 表示（_project/evidence/verify-v2/entry-sp-menu-sns.png, faq-sp-menu-sns.png、use href=#i-x）、開いた直後フォーカス=メニュー先頭ABOUT（main.js:49-57）、Tab/Shift+Tab 各20回で外へ出ず・main/footer inert（_project/evidence/verify-v2/faq-sp-menu-tab.png）、Esc で閉じ menu-btn へ復帰、ヘッダーCTA 131×44。_project/evidence/verify-v2/playwright-log.txt。残: ヘッダーロゴ 122×24（軽, N-2） |
| B-02 | 共通: フッター（公式X/YouTube/主催者リンク・ページリンク・©） | 検証OK | index.html:539-568、URL SPEC§6一致。_project/evidence/verify-v1/index-sp-footer.png, index-pc-footer.png。run.mjs B-02a/b PASS |
| B-03 | 共通: デザイントークン・フォント・reduced-motion・横スクロールなし | 検証OK | style.css:10-26 トークン一致、3フォントloaded、scrollWidth=clientWidth(3頁×2幅)、reduce時アニメ0件(通常12件)・reveal opacity1（_project/evidence/verify-v1/playwright-log.txt [motion]） |
| B-04 | index: HERO（カーテン・ネオンh1・コピー・日付ピル2・ボタン2） | 検証OK | index.html:91-145。_project/evidence/verify-v1/index-pc-fv.png, index-sp-fv.png |
| B-05 | index: ABOUT（コンセプト文・不問・実績数字カード） | 検証OK | index.html:148-191（208/432・654/791 は brief 一致）。_project/evidence/verify-v1/index-sp-sec-about.png |
| B-06 | index: SCHEDULE（4段タイムライン、曜日・時刻つき） | 検証OK | index.html:201-231。曜日を暦計算で照合済（12/26土,1/1金,1/3日,1/9土,1/10日）。_project/evidence/verify-v1/index-pc-sec-schedule.png |
| B-07 | index: POINT（審査5本柱＋審査の流れ） | 検証OK | index.html:249-297、5柱文言 brief 一致。_project/evidence/verify-v1/index-pc-sec-point.png（合算の確定表現は B-16 F-8 で指揮役判断） |
| B-08 | index: JUDGES（カード構造＋「近日発表」プレースホルダ、クロスフェード枠） | 検証OK | index.html:310-360 data-tbd=Q-006×4、xfade枠、main.js:18 JUDGES配列→102-119で差替え描画。_project/evidence/verify-v1/index-pc-sec-judges.png |
| B-09 | index: AWARD（GP/審査員特別賞/オーディエンス賞＋過去の例） | 検証OK | verify-v2: SPEC v0.3 §3-7 どおり。index.html:376-382 第3回=決まり次第(data-tbd=Q-006)、384-404 第1回/第2回実績を research/images/gp2023_entry_3.jpg・gp2025_entry_2.jpg と照合一致。_project/evidence/verify-v2/index-pc-sec-award.png, index-sp-sec-award.png。改善提案 N-1（第1回『審査員賞』は実際は結城碧賞・プレコ賞・ogi-賞の3賞） |
| B-10 | index: LIVE（配信日時・MC・公式チャンネルボタン） | 検証OK | index.html:419-459。_project/evidence/verify-v1/index-sp-sec-live.png（「ON AIR」表示は B-16 F-5） |
| B-11 | index: ARCHIVE（第1回・第2回カード＋アーカイブリンク） | 検証OK | index.html:469-508、日付曜日・URL 照合済。_project/evidence/verify-v1/index-sp-sec-archive.png |
| B-12 | index: SHARE（ハッシュタグマーキー＋X共有） | 検証OK | verify-v2: マーキー=コンセプト語のみ(index.html:508-517)、intent text=「ネットに埋もれた「魂、震わす歌ってみた」を発掘する🔥\n歌魂GP2027」で # なし(524)、ハッシュタグは決まり次第(522 data-tbd)。_project/evidence/verify-v2/index-sp-sec-share.png。checks V2-01/02 追加 |
| B-13 | entry.html（応募方法・条件・注意・スケジュール表） | 検証OK | verify-v2: 応募方法=決まり次第＋第2回方式を参考(entry.html:120-135)、条件は過去回の事実として表記、時期の約束なし、締切時刻は公式X、チップ/パンくず 44px。_project/evidence/verify-v2/entry-sp-full.png, entry-pc-full.png |
| B-14 | faq.html（details アコーディオン＋カテゴリ絞り込み） | 検証OK | verify-v2: F-3/F-4 の約束文言なし(faq.html:119,126,132)、絞り込み judge→3件のみ、details 開閉OK。_project/evidence/verify-v2/faq-sp-filter-judge-open.png |
| B-15 | OGP・favicon・相対パスのみ・JSエラー/404なし | 検証OK | 3頁とも og/twitter 11タグ、favicon.svg、ogp.jpg 1200×630、/始まり絶対パス0件、JSエラー/404 0件（PC/SP）。run.mjs exists型追加は差分確認し妥当 |
| B-16 | 未確定箇所に data-tbd を付け、出典のない事実を書かない | 検証OK | verify-v2: data-tbd 21箇所(Q-006×18, D-005×3)。全ページの日付・曜日・数字・人名・URL・賞を brief/past-events【確認】と照合し不一致なし（REPORT.md §4） |
| B-17 | verify-v1 の NG-1〜4・F-1〜F-7・表記ゆれ・コントラストを全件修正（evidence/verify-v1/REPORT.md） | 検証OK | verify-v2: 全15件消化を実ブラウザで確認（_project/evidence/verify-v2/REPORT.md §2）。run.mjs 114/114 PASS（検証担当がV2-xx 27件追加） |

| B-18 | verify-v2 の N-1/N-2/N-4/N-5 修正（第1回審査員賞を3賞表記、ロゴ44px、未使用CSS削除・「〜」前後スペース統一、主ボタンのコントラスト） | 検証OK | verify-v3（対象 0fafca5）: N-1 index.html:389-393 で 結城碧賞／プレコ賞／ogi-賞 を別 li 表記、副賞は past-events.md:71 と一致（表現の言い換えのみ）。N-2 SP/PC とも .logo 実測 121.5×44px（style.css:343 min-height:44px）。N-4 rec-blink は style.css・全 styleSheets で0件、3ページ×2幅で「 〜」「〜 」（半角/全角/NBSP）0件。N-5 グラデ #e01d44→#c5133a→#9e0c2b（各チャンネル単調減少）で白文字コントラスト最小 4.74:1（明端）、hover も同グラデ。checks V3-01〜V3-04 追加、run.mjs 135/135 PASS。証拠 _project/evidence/verify-v3/（index-*-award.png, *-fv.png, playwright-log.txt） |
| B-19 | SPEC.md の不整合修正（N-3） | 検証OK | verify-v3 再判定: 初回NG（§5 に「近日発表」残存）→指揮役修正後に SPEC.md 全文を再読。§5 文言ルール＝「決まり次第、公式Xでお知らせします」（審査員カードのみ「決まり次第発表」）で §5.1・§7 Q-006 と整合、§3-10 は定型文に統一、§3-7 版注記 v0.4、版表記 v0.4・変更履歴 v0.1→v0.4 の順・§3-8「〜」も維持。SPEC 内に「近日」0件、他の内部矛盾なし。別件（新規・軽）: サイトの締切時刻 index.html:207／entry.html:116 と D-005 注記 entry.html:154／faq.html:156 が短縮形「決まり次第お知らせ」で、厳密化した §5 と不一致 → 別 R 番号で扱うこと |

| R-003-a | 歌魂GPサイトを singer-diagnosis から新しいリポジトリ（新しいフォルダー）へ引っ越す | 検証OK | verify-move（対象 utadama-gp 5ec1dfb）: 旧 singer-diagnosis/utadama-gp/ と diff → 差分は index/entry/faq の og:url・og:image（index.html:15-16, entry.html:14-15, faq.html:14-15）と X共有URL（index.html:526）のホスト・パスのみ、assets/ は完全一致。_project/ 差分は SPEC v0.6（§12行・変更履歴）、DECISIONS D-012 追加、checks.json の page パス `/utadama-gp/`→`/` のみ。公開ファイル（html/assets）に旧URL 0件（残りは D-003/D-004/D-007、R-003 行、CLAUDE.md:6、evidence 過去ログのみ）。/home/user を python http.server で配信し /utadama-gp/ サブパスで3頁×PC1280/SP390 を Playwright 確認: CSS/JS/画像/favicon/Google Fonts 全て 200、4xx・requestfailed・JSエラー 0、横スクロールなし、SPメニュー開閉OK（aria-expanded true→false）、FAQ 審査→3件/すべて→12件、内部リンク4件 200。git status クリーン・追跡41ファイル（最大 156KB、research/screenshots と evidence の png は .gitignore で除外）。checks M-01〜M-07（新URLの og:url/og:image/X共有）追加、run.mjs 142/142 PASS。証拠 _project/evidence/verify-move/（*-pc.png, *-sp.png, *-sp-menu.png, faq-*-filter-judge.png, playwright-log.json）。注: 新リポジトリは remote 未設定＝GitHub 作成・push・Pages 有効化は未実施（公開は別作業） |
| R-003-b | singer-diagnosis（既存の診断サイト）は使用中なので影響を与えない | 検証OK | verify-move: `git -C singer-diagnosis diff 4608794 --stat -- index.html app.js data.js images` 空。4608794 以降の変更は _project/・utadama-gp/・.claude/・.gitignore のみ。origin/main は 4608794 のまま（作業は claude/kaasoul-gp-official-site-2evuvl ブランチ）。注: 同ブランチにはまだ utadama-gp/ が残るため、main にマージすると旧URLにも公開される点に注意 |

| R-004-a | ロゴ・背景画像などから整える | 対応中 | Canva から素材取得中（_project/source/canva/README.md）。作業用コピー2件の保存承認待ち |
| R-004-b | Canva と連携できるか確認 | 検証OK | Canva コネクタは存在（未接続）。claude.ai のコネクタ設定から接続が必要 |

| B-20 | HERO 背景を Canva の背景写真に差し替え（CSSカーテン・SVGマイク廃止、SPでもマイク中央） | 検証OK（verify-canva, 849bb0f）: .hero__bg=bg-curtain(webp/jpg image-set) style.css:527-540、.curtain/.spotlight/.hero-mic/.stage-floor/SVG を HTML・CSS とも grep 0件。SPでマイク x≈200/390 で中央（_project/evidence/verify-canva/hero-bgonly-sp.png）。文字背景の平均コントラスト 16〜18.6:1（実測）。※2027 はマイク頭部と重なり局所的に低いが発光シャドウで判読可（_project/evidence/verify-canva/hero-sp.png）。チェック B-20b/c | SPEC §4.1 |
| B-21 | h1・ヘッダー・フッターのロゴをネオンロゴ画像に差し替え（alt=歌魂GP） | 検証OK（verify-canva）: h1 picture(webp1000/png760) alt=歌魂GP、ヘッダー・フッター3ページとも logo-neon-sm.png alt=歌魂GP、naturalWidth>0 全件、webp/png/sm とも 200。a.logo タップ領域 108×44（ヘッダー）/153×48（フッター）。_project/evidence/verify-canva/index-pc-fv.png, index-sp-footer.png。チェック B-21f〜j | SPEC §4.1 |
| B-22 | 他セクション（LIVE 等）の CSS カーテンを背景写真に置き換え | 検証OK（verify-canva）: .live::after・.page-hero__bg(entry/faq)・.judge-ph 基本形が bg-curtain に置換（style.css:1052,1233,1486）。旧 curtain/spotlight/neon-flicker/curtain-sheen/spot-breathe/fire-flicker は CSS に残骸なし、表示崩れなし（_project/evidence/verify-canva/live-sp.png, judge-ph-base-sp.png, entry-sp-fv.png, faq-pc-fv.png）。※SPメニューのボタンに「ひだ」模様（style.css:455-458、既存）は背景ではないため対象外と判断。チェック B-22a〜e | SPEC §4.1 |
| B-23 | ファビコン・apple-touch-icon を赤×黄ロゴから作成、favicon.svg 削除 | 検証OK（verify-canva）: assets/favicon.png 64×64、apple-touch-icon.png 180×180、3ページの head から参照。favicon.svg はファイル無し（サブパスで 404）・参照0件。目視「魂🔥」（_project/evidence/verify-canva/favicon-x.png, apple-touch-icon-x.png, favicon-16px.png）。チェック B-23d〜h | SPEC §4.1, D-014 |
| B-24 | OGP 画像を背景写真＋ネオンロゴで作り直し | 検証OK（verify-canva）: assets/ogp.jpg 1200×630 58KB。目視: 歌魂🔥GP／2027／エントリー期間 2026.12.26(土)〜2027.1.1(金)／結果発表配信 2027.1.10(日) 21:00〜 → brief.md:9,16 と一致（曜日含む）。og:image は3ページとも絶対URL＋1200/630 | SPEC §4.1 |
| B-25 | 画像の重さ（背景≤300KB、ロゴ≤150KB）と表示速度 | 検証OK（verify-canva）: bg-curtain.webp 14KB/jpg 54KB（≤300KB）、logo-neon.webp 80KB/png 147KB/sm 41KB（≤150KB、D-017）。hero ロゴ表示 560px に対し 1000/760px。全 img に width/height（index/entry/faq）、ファーストビュー(h1・ヘッダー)は lazy なし＋fetchpriority=high、フッター・アーカイブは lazy で実際に読み込まれる（_project/evidence/verify-canva/archives-sp.png）。チェック B-25a〜e | SPEC §4.1 |

### R-005（2026-12-05 原文ログ #7）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-005-a | 「ページに反映されていない」の調査と対策 | 検証OK | 調査済: 公開サーバーは新版を配信中（2026-12-05 05:14 更新、logo-neon 参照あり、x-cache MISS）。原因はブラウザのキャッシュ（GitHub Pages は max-age=600＝最大10分）と判断。対策: 3ページの CSS/JS 参照に `?v=20261205` を付与（D-019）。チェック R5-a1〜a6 【実装】index.html:28,546 / entry.html:27,253 / faq.html:27,247 を `?v=20261205` に（6か所）。R5-a1〜a6 PASS 【検証OK verify-r005】実ファイル index.html:28,553 / entry.html:27,253 / faq.html:27,247 の6か所すべて `?v=20261205`（git diff c92b976 HEAD で確認、文言差分なし）。Playwright 3ページ×PC/SP で style.css?v= / main.js?v= とも 200、header position:fixed・html.is-ready（JS実行）を確認、SPメニュー開閉（is-open/aria-expanded true→false）3ページOK、FAQ「配信」で 12→3件・aria-pressed=true。JSエラー/404 0件、横スクロールなし。証拠 _project/evidence/verify-r005/verify-log.json（a）、_project/evidence/verify-r005/a-spmenu-open_*.png、_project/evidence/verify-r005/a-faq-filter-live-pc.png | SPEC §2 |
| R-005-b | 背景が暗いので明るくする（暗い重ねを弱める） | 検証OK | HERO・LIVE・page-hero（entry/faq）・審査員プレースホルダの暗い重ねを弱める。文字の可読性は維持（D-020）。目視確認（数値化しにくいため検証担当がスクショ比較） 【実装】assets/style.css: HERO :533/:537 を .45 0%→.05 18%→0 45%→.08 78%→.4 91%→var(--bg)（旧 .7/.15/.1/.55@78%）、judge-ph :1057/:1062 を .35→.15、LIVE :1240/:1243 中間 .4/.45→.15/.2、page-hero :1492/:1496 を .35 0%→.05 40%→.15 75%→var(--bg)（旧 .6/.3@45%）＋写真位置 50% 60%→50% 80%（元写真の上半分がほぼ黒のため、重ねを弱めるだけでは赤が出ない。指示外の調整 → 指揮役が採用 D-022）。文言・text-shadow は変更なし（既存の影で可読と判断）。前後比較スクショ _project/evidence/impl-r005/{before,after}-*.png（crop 平均R: entry PC 22.5→30.9、SP 39.5→46.0、index PC 32.0→35.3、SP 53.1→57.6）。390px 横スクロールなし 【検証OK verify-r005】旧版 c92b976 を worktree で別起動し同条件でセクション撮影・並列比較（_project/evidence/verify-r005/cmp-{hero,live,judges,entryhero,faqhero}-{pc,sp}.png）。HERO 下半分・entry/faq page-hero のカーテンの赤がはっきり見えるようになった（平均R: entry PC 22.8→28.7、faq PC 22.5→28.4、HERO PC 29.8→32.7、SP 50.2→54.1）。LIVE・審査員は差が小さい（R +0.4〜0.7、目視で側面がやや明るい程度）。コピー・日付ピル・ボタン・eyebrow・2027・ヘッダーとも可読。最下端は page-hero で R 30→11（bg）へ約60pxで滑らかに移行、HERO も var(--bg) で次セクションに馴染む。【参考】HERO 上部は写真自体が暗く大きくは変わらない。ユーザーがさらに明るさを求めたら LIVE の中間値・写真位置を再検討 | SPEC §4.1 |
| R-005-c | ロゴの「魂」の炎の部分をアニメーションで動かす | 検証OK | Canva で文字だけ（DAHc1SjRQRE）・炎だけ（DAHc1XdvMro）の作業用コピーを作り書き出し、既存ロゴと同じ位置で透過化（assets/img/logo-text.*, logo-flame.*。重ねた差は平均1.4/255）。HERO の h1 で2枚を重ね、炎だけ CSS で揺らす。reduced-motion で停止（D-021）。チェック R5-c1〜c5 【停止→再開】B-21a 矛盾で一時停止 → 指揮役が D-022 で B-21a を logo-text に更新（8e81f0c）後に実装。【実装】index.html:98-108 h1 を span.hero-logo（relative）内に 文字 picture（logo-text, alt=歌魂GP, fetchpriority=high）＋炎 picture.hero-logo__flame（absolute inset:0, aria-hidden, img alt="" aria-hidden）の重ねに。assets/style.css:575-628 .hero-logo（margin-bottom: calc(min(100%,560px)*-.06) で従来の -6% 寄せを再現）、炎 keyframes 3本（picture=flame-sway 2.7s skewX ±3deg / img=flame-flicker 1.3s scale .96〜1.08 / img=flame-glow 1.9s brightness .95〜1.18＋オレンジ drop-shadow）、transform-origin 49.7% 75%。:1983-1984 reduced-motion ブロックで animation/transform/filter を none。【確認】getBoundingClientRect で logo/2027/h1 の位置・サイズが変更前と PC・SP とも完全一致。animationName=flame-sway / "flame-flicker, flame-glow"、transformOrigin=278.32px 150.35px（560×200.5 の 49.7%/75%）。370ms 間隔の h1 スクショ差分: PC 1368/1063px・SP 606/361px が変化、差分範囲は炎の位置のみ（h1 内 x46〜54% y34〜68%）。reducedMotion=reduce では animationName=none、差分 0px。証拠 _project/evidence/impl-r005/flame-*.png（flame-pc-frames-zoom.png は3フレーム拡大比較）。logo-neon.webp/png は残置 【検証OK verify-r005】index.html:98-108 文字 picture（img alt=歌魂GP）＋炎 picture[aria-hidden]（img alt="" aria-hidden）。アクセシビリティツリー: heading「歌魂GP 2027」> img「歌魂GP」のみ（炎は出ない）。h1/ロゴ/2027/コピーの位置・サイズは旧版と PC・SP 完全一致（getBoundingClientRect）。静止状態で旧 logo-neon と重ねた差分 平均0.8〜1.1/255（webp・png フォールバックとも、png は高さ -0.06px で旧 neon.png と同じ）。370ms 間隔4フレームの差分は PC h1 内 x45.3〜54.3% y33.9〜71.0%、SP x43.3〜56.1% y33.8〜73.2% のみ（炎＋グローの範囲）、reduce では 0px・getAnimations()=[]。文字レイヤーの炎の下は「魂」の字画が描かれており、揺れても穴は出ない（_project/evidence/verify-r005/c-layers-text-flame-composite.png）。動きは skew±3deg/scale .96〜1.08 で目視で自然・過剰でない（_project/evidence/verify-r005/c-flame-zoom-compare.png）。チェック R5-c6〜c10 追加（旧版では c6〜c9 FAIL を確認）。【参考・軽】旧ロゴの炎にあった暗い縁取り影が炎レイヤーでは薄い（拡大でのみ判別） | SPEC §4.1 |

### R-006（2026-12-12 原文ログ #8）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-006-a | 審査員プロフィールの格納場所を用意（原文のまま保存するルール付き） | 実装済(未検証) | _project/source/judges/README.md（非公開フォルダ） | D-023 |
| R-006-b | 届いた審査員プロフィールを1人ずつ原文のまま格納する（継続受付） | 対応中（受付待ち） | 届くたびに受領一覧へ追記 | D-023 |
| R-006-d | 動画（Discord 画面録画）から審査員の提出プロフィールを原文のまま文字起こしして格納 | 検証OK | 5名: 2997 / よそぷ / かわうそ子 / MaCky: / Bolanteen → _project/source/judges/01〜05。YouTube URL 3件は oEmbed で実在確認。動画・スクショは公開リポジトリのためコミットしない 【検証NG verify-judges（fddab58、動画フレーム照合）】01/02/03/05 は一致、04-macky.md:10 の本文1行目は動画では大文字 K の「MaCKy: \| Singer / Lyricist / Producer」（約17秒付近、表示名・リンクカードは小文字 k の MaCky: で正しい）→ 10行目の「MaCky:」を「MaCKy:」に直す。【参考・判別不能】01:12,24,25 行末の閉じ括弧の全角/半角、各「etc...」と「…」の別、04 の絵文字 🙆 と 🙆‍♀️ の別は動画の解像度では確定できない 【再検証OK verify-judges（4ebeb4d）】04-macky.md:10 が「MaCKy: \| Singer / Lyricist / Producer」になったことを確認。git diff 11eb3f3 4ebeb4d で原文部分の変更はこの1行だけ（ほかは 01/04 末尾の確認メモ追記のみ）。01/02/03/05 は前回一致済み | D-023 |
| R-006-e | miyakan。も審査員として扱う | 検証OK | 06-miyakan.md。本人提出の原文は動画に無く、主催の「記入例」のみ（要本人確認）。サイト掲載は R-006-c で 【検証NG verify-judges（fddab58）】06-miyakan.md:14「みたいなイメージです！」は動画（0〜3秒付近）では「みたいな感じのイメージです！」→「感じの」を補う。:12「部門␣第1位」の空白は折返し位置のため動画では有無を確認できない。投稿者は主催＋5名のみ（動画末尾まで確認） 【再検証OK verify-judges（4ebeb4d）】06-miyakan.md:14 が「みたいな感じのイメージです！」になり、動画（0〜3秒）と一致。原文部分のほかの変更なし | D-023 |
| R-006-c | 長さ・形式をそろえる整形（後で） | 対応中（R-007-b に移行） | 整形版は _formatted.md に分けて作り、ユーザー確認後にサイトへ | D-023 |

### R-007（2026-12-12 原文ログ #10）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-007-a | 審査員素材は発表まで GitHub に上げない（B）。整形文をユーザーが確認してから push | 対応中（push 保留中） | ローカルのみ（main が origin より先行）。D-024 | D-024 |
| R-007-b | 審査員6名の紹介文（整形版）を先に作る | 検証OK | _project/source/judges/_formatted.md v1（ユーザー確認待ち） ／ verify-judges2（検証担当、対象 2f2f04a）: 事実は全件、原文01〜06／past-events.md:25,53,76,100／Canva DAFtHZozi2k／names-and-links.md に出典あり（出典なし事実0件、人名・社名・曲名・賞名は一字一句一致）。NG理由: ①紹介文の字数ルール（80〜110字）違反3件＝よそぷ61字(_formatted.md:27)・MaCky: 111字(:46)・miyakan。58字(:66)（他は2997 84／かわうそ子 94／Bolanteen 90）。②表記ゆれ未指摘: 同じ大会が「歌ってみたCollection」(:29,:58)／「歌踊コレ」(:68)／「歌コレ」(:70)の3通り → 統一か⚠追加。軽: MaCky:「トータルプロデューサーとしても活動」→「…トータルプロデューサー」(:46)、Bolanteen「賞レースでの活躍などを通して」→「賞レースを通して」(:55) は意味が少し変わる。Bolanteen 2位は本人申告のみ（past-events.md:96 は2位同率2組・氏名なし）で⚠(:61)は適切。D-005/D-009 抵触なし ／ verify-judges2 再判定（対象 6f8033f、git diff 3738036..6f8033f）: 指摘1〜8 解消。紹介文実測 2997 84／よそぷ 104／かわうそ子 94／MaCky: 109／Bolanteen 96／miyakan。83 字、全員2文で 80〜110字内。追加された事実はすべて出典あり（よそぷ=02原文＋Canva DAFtHZozi2k、miyakan。=past-events.md:54＋Canva＋MC は brief.md:17・SPEC §3-8、MaCky:「としても活動」・Bolanteen「賞レースでの活躍など」は原文どおり）。表記ゆれ ⚠ は _formatted.md:10 に追加。names-and-links.md:9,12 の動画IDは検証時に確認済みのもの。軽（判定に影響なし）: _formatted.md:50「楽曲プロデュース（VTuberへの楽曲提供など）: RK Music、IMI…」は、原文で別々の文にあったVTuber提供と実績リストを結び付けており、相手先がVTuberだと読める → 原文どおり実績は「楽曲プロデュース: …」に戻すのが無難 | D-024 |
| R-007-c | miyakan。の紹介文は、X の歌魂GP第2回ツイートか Canva の審査員動画にある原型を参考にする | 検証OK | Canva DAFtHZozi2k の miyakan。ページ原文を使用（names-and-links.md）。X の第2回ツイートはタイムライン取得不可で未確認 ／ verify-judges2: Canva MCP read-design（DAFtHZozi2k, design_content）で names-and-links.md:26 の引用「大会受賞歴多数ハイトーンと繊細な感情表現を得意とする実力派歌い手歌コレ2024春 NRC賞 優秀賞歌コレ2024秋 TOP100 11位」が原文と一字一句一致。_formatted.md:66,70 はこの原型と記入例(06-miyakan.md)に基づく。X 第2回ツイート未確認の旨も明記済み。紹介文の字数不足は R-007-b 側の NG | |
| R-007-d | X で各審査員の正式名称（表記）を確認する。特にマッキー（MaCky: / MaCKy:） | 検証OK | X プロフィールはログイン必須で表示名は読めず。本人 YouTube の概要欄から X ハンドル6件を特定、表記は本人 YouTube/MV/クレジットで確認 → names-and-links.md ／ verify-judges2（X表示名は取得不可の限界の範囲で判定）: resolve_url＋browse で6チャンネル名を再確認＝2997_p／よそぷ / Yosopu／かわうそ子 kawausoko／MaCky:／BolanteenCHANNEL（説明「Bolanteen(ぼらんてぃーん)と申します。」）／miyakan.、すべて表と一致。概要欄: thulmcTX7-E（タイトル・【作詞・作曲】MaCky:・【Prod】MaCky:・x/_mackyyade）、UVGS7rjJjpg（https://x.com/nameiskawausoko）、sTdCg_mFu-M（https://x.com/bol9949396）、6M6jJm2YU98（よそぷ（歌い手・サウンドエンジニア）X: yosopu_nico／miyakan。X: orega_miyakan）すべて記載どおり。2997「Music/Movie : 2997（@ pkom2997）」は mqdJ-A9r9Xw 等で確認。軽: names-and-links.md:12 の「MC MaCky: https://twitter.com/_Mackyyade」は動画ID未記載で最新30本に見当たらず（ハンドル自体は QrcPv5feOrs・u-IBbiEStqU の https://x.com/_Mackyyade で確認済）→ 動画IDを付けるか引用を差し替え。:9 も動画ID（mqdJ-A9r9Xw）を追記推奨 | |

### R-008（2026-12-12 原文ログ #11）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-008-a | MaCky: の表記は「MaCky:」（小文字k）でOK | 検証OK | _formatted.md v3 ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: _formatted.md:67-74 は「MaCky:」、⚠ は出典メモ（:74、D-025）に置き換え。実績行は原文どおり「楽曲プロデュース: …」(:72) | D-025 |
| R-008-b | Bolanteen の「歌魂GP2025 第2位」を掲載OK | 検証OK | _formatted.md v3 ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: Bolanteen 実績「歌魂GP2025 第2位」(:61) を残し、⚠ を出典メモ（:65、D-026）に変更。D-026 で Q-004 の例外として記録済み | D-026 |
| R-008-c | 2997 の曲名は YouTube の表記が正 | 検証OK | 代表曲を YouTube タイトルどおり追加（tettou ／ 知りたい（lovesong）／ 傷痕に触れる（yoursong）） ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: innertube で再取得したタイトル＝「tettou / 2997 feat.重音テトSV」(_I46BNXIHjo)、「知りたい（lovesong）/ 2997 feat.重音テトSV」(W8BM4YIszx4)、「傷痕に触れる（yoursong）/ 2997 feat.重音テトSV」(mqdJ-A9r9Xw)。:52 の表記と一字一句一致 | |
| R-008-d | miyakan。の本人確認はしない | 検証OK | ⚠ を外し出典メモに変更 ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: miyakan。の ⚠ は外れ、出典メモ（:23）に「本人確認は不要（R-008-d）」と記載 | |
| R-008-e | 並び順: miyakan。、よそぷ、かわうそ子、2997、Bolanteen、MaCky: | 検証OK | _formatted.md v3 ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: 見出し順 :14 miyakan。→:25 よそぷ→:35 かわうそ子→:44 2997→:56 Bolanteen→:67 MaCky:→:78 主催、ユーザー原文 #11 どおり | |
| R-008-f | 主催 笹かにかまも簡単に入れる | 検証OK | past-events.md:51-52,67 と brief.md:17 から ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: _formatted.md:78-85 の事実はすべて出典あり。紹介文1文目と「ボカロ社歌 歌ってみたコンテスト サンテレビ賞」＝past-events.md:52（原文と一字一句一致）、主催＝:51・:67、メインMC＝brief.md:17、X/YouTube @SASAKANIKAMA＝:51。紹介文70字・2文（審査員の80〜110字ルールの対象外＝「簡単に」の指示）。軽: brief.md:17 は miyakan。もメインMCなので、miyakan。側（:15「結果発表配信 MC」、:17「MCも務める」）と主催側（:79,:81「メインMC」）の書き方をそろえるとよい | |
| R-008-g | 大会名（歌ってみたCollection／歌コレ／歌踊コレ）の正式名称を調べてそろえる | 検証OK | 歌踊コレ公式サイトで確認 → names-and-links.md「大会名」 ／ verify-judges3（対象 f5617e7、diff 90792f6..f5617e7）: utaodo-collection.jp を取得して照合: トップの「「歌ってみた Collection」の単独化…」、/2026-autumn/about/utattemita/ の「歌ってみたコレクション」「「歌コレ」は、歌を愛するすべての人のための、最大級の動画投稿祭。」、記事見出し「【歌ってみた Collection ~2025 Autumn~】…歌コレ2025秋“二冠”の…」、ページタイトル「歌踊コレ 2025秋／2026春／2026秋」「歌コレTOP100 ランキング」「歌コレグループ ランキング」、ARCHIVE 欄「歌踊コレ 2026Spring 2025Autumn／歌コレ 2025Spring 2024Autumn 2024Spring…」（リンク先 utattemita-collection.jp）、NRC賞は /2026-autumn/award/（特別賞）にあり、ニュース「歌コレ／NRC賞の優勝作品が決定しました！」。names-and-links.md「大会名」はすべて一致。整形版の書き換え3件も意味は変わらない。さらに公式ランキングで事実を裏付けた: uta-top100 で「4 ELECT -Rearrange cover-【Bolanteen】」、uta-group の先頭（1位）が「main dishが足りてない 歌ってみた / あられ × あれふぜろ × 柘榴 × miyakan。」。参考: about ページのナビは「TOP100部門」「ルーキー部門」とも書いており「部門」も公式の言い方（「ランキング」表記は誤りではない） | D-027 |

### R-009（2026-12-12 原文ログ #12）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-009-a | かわうそ子の実績に「第2回 歌魂GP 優勝」を入れる | 検証OK | 出典: ユーザー（主催）の発言。表記は Bolanteen と同じ「歌魂GP2025 優勝」。検証 verify-judges4（22e710a）: _formatted.md:40「歌魂GP2025 優勝」・:44 出典メモ、DECISIONS.md:34 D-028。Bolanteen「歌魂GP2025 第2位」（_formatted.md:63, D-026）と表記一致。プレビュー SP/PC（scratchpad/judges-preview/judges-preview-sp.png・-pc.png）のかわうそ子カードに表示確認。run.mjs 226/226 PASS | D-028 |
| R-009-b | 審査員（と主催）のアイコンを、それぞれの X のプロフィール画像から持ってくる | 検証OK（Bolanteen のみ未取得＝names-and-links.md に明記） | 検証 verify-judges4（6cff04c）: icons/ に miyakan・yosopu・kawausoko・macky・2997（400×400）・sasakanikama（250×250）の JPEG 6件、file で正常。tweet-result 6件（1892817515027583375 nameiskawausoko/かわうそ子、2086809778375008336 _Mackyyade/MaCky:、2079852522878222724 pkom2997/2997、1947528365403213920 yosopu_nico/よそぷ、2105612282403475632 orega_miyakan/miyakan。、2066495820443353100 SASAKANIKAMA/笹かにかま）を再取得し screen_name・name が記録と一致、profile_image_url_https の _400x400 版を再ダウンロードして保存ファイルと6件ともバイト一致（取り違えなし）。Bolanteen @Bol99493962 は _formatted.md:66 と names-and-links.md で一致、未取得の旨も記載。プレビュー SP/PC でアイコンが各本人カードに付いていることを目視確認。未push（origin/main..main にローカルのみ、D-024） | |

### R-010（2026-12-12 原文ログ #13）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-010-a | ユーザーへの返答は日本語で出す | 実装済(未検証) | 指揮役の返答が英語になっていた。以後すべて日本語 | D-029 |
| R-010-b | Bolanteen のアイコンを X（https://x.com/Bol99493962）から取得する | 検証OK | 実装 7c5c91b。検証(verify-r010b): x.com 再取得で <title>「Bolanteen🐄 (@Bol99493962) / X」、og:image=profile_images/1854128408894296064/fGZolOtn_400x400.jpg。再DLと icons/bolanteen.jpg がバイト一致(sha256 4e28914c…14b0)、file で 400x400 JPEG、目視で牛キャラ。除外画像 2131193841382486016 は tweet-result 2131197960956567712 の user=@tales_ofconsole で確認。names-and-links.md:50,57 は事実どおり。プレビュー judges-preview-pc/sp.png 目視で Bolanteen に牛アイコン、他6人は R-009-b 時から変更なし(cmp 一致・git diff で bolanteen.jpg のみ追加)で取り違えなし。run.mjs 226/226 PASS。未push(7c5c91b はリモート未包含) | |

### R-011（2026-12-12 原文ログ #14）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-011-a | ローカルに保留していた審査員素材（_project/source/judges/ 一式・アイコン）を GitHub に push する | 実装済(未検証) | R-010-b・R-011-b/c 検証OK 後に push。D-024 の「ユーザー確認後」条件を満たした。R-010-b の検証OK後、サイト実装の検証OKとまとめて push | D-030 |
| R-011-b | サイトの JUDGES 欄を、承認済みの整形版（_formatted.md v3.1）6人＋Xアイコンで実装（プレースホルダ「決まり次第発表」を置き換え） | 検証OK | 実装 6bb607e。検証(verify-r011): ①文言: index.html #judges(:294-412) と _formatted.md を Python で項目別(肩書き/名前/紹介文/実績/代表曲/リンク表記)に機械 diff → 差分0（改変を入れた陰性テストで3件検出を確認）。出典メモ・R番号・Canva 等の内部語なし。並び miyakan。(:300)→よそぷ(:319)→かわうそ子(:339)→2997(:359)→Bolanteen(:380)→MaCky:(:399)。②アイコン: assets/img/judges/*.jpg(160x160) と source/judges/icons/ 同名を並べて目視（icons-compare.png）、7枚とも同一画像・取り違えなし、alt=名前。③リンク: X 6人は curl x.com/<handle> の <title> が「miyakan。/よそぷ/かわうそ子/2997/Bolanteen🐄/MaCky:」(@一致)、names-and-links.md の tweet ID 5件も tweet-result の screen_name 一致。YouTube は innertube resolve_url→browse で @orega_miyakan=UCGhnXboj773anSyF_maPN_w「miyakan.」、@yosopu_nico=UCnUnnjbmkRPUVC0-iELA_sg「よそぷ / Yosopu」、@kawausoko-utauyo=UCXmaDQRCgEeiZw9ql86Lumg「かわうそ子 kawausoko」、@pkom2997=UC3l_w1RKewlKNDln7GVY5ag「2997_p」、@bolanteenchannel=UC8UYxf0y1PPvs4wrRyno1fw「BolanteenCHANNEL」、@_Mackyyade=UChmLKrYStro4qQGYOBgW9pA「MaCky:」→ names-and-links.md の記録と全一致、別人・不存在なし。HP 4件(yosopu.netlify.app/kawausoko.com/pkom2997.com/www.mackyyade.com)は本人提出文(01/02/03/04-*.md)どおり、到達は環境のネットワーク設定で遮断のため未確認。④実ブラウザ: /singer-diagnosis/utadama-gp/ サブパス構成のローカルサーバ＋Playwright で PC1280/SP390、index/entry/faq/ルート とも横スクロールなし(scrollWidth=clientWidth)、JSエラー0・4xx 0、アイコン7枚 naturalWidth=160、カードのはみ出しなし、PC3列/SP1列。スクショ(リポジトリ外) /tmp/claude-0/-home-user-singer-diagnosis/d2d48540-af39-5e06-a591-d95c6c7a6b9d/scratchpad/verify-r011/judges-pc.png / judges-sp.png / entry-*-full.png / faq-*-full.png。⑤checks.json: 既存チェックの削除なし(125→143件、変更は B-08a のみ)。B-08a はプレースホルダ存在確認→審査員カード確認への差し替えで D-030 による正当な仕様変更（プレースホルダ不在は R11-b2/b9 で担保）。検証担当が R11-v1(18リンクの href 全一致、陰性テストで FAIL を確認)・R11-v2〜v8(7人の紹介文全文)を追加。run.mjs 271/271 PASS。⑥main.js の JUDGES 配列描画・esc()、style.css の xfade/judge-ph/judge-card--tbd/__media/__body/__x/judges-note は grep で他ページ参照0、node --check OK。⑦SPEC §3-6/§5/§7 Q-006 は実装と一致、賞品・フォームURL等は未確定のまま。指摘(非ブロッカー・要修正): SPEC.md:82 のキャッシュ対策が `?v=20261205` のまま（実装と v0.9 変更履歴は 20261212）、:80 に「審査員プレースホルダ」の旧記述 | D-030 |
| R-011-c | 主催 笹かにかまの紹介も同欄に載せる（プレビューと同じ扱い） | 検証OK | 実装 6bb607e。検証(verify-r011): index.html:414-436「ORGANIZER／主催」下に1枚(h4 :425)。文言は _formatted.md 主催セクションと機械 diff 差分0。アイコン sasakanikama.jpg は icons/ と同一。X @SASAKANIKAMA は x.com <title>「笹かにかま」・tweet 2066495820443353100 で一致、YouTube @SASAKANIKAMA=UCSxB3mQ52THf2TnY1kpCzRg「笹かにかま」。PC/SP スクショ judges-pc.png/judges-sp.png で金色枠カード表示・崩れなし。R11-c1〜c3・R11-v1・R11-v8 PASS（run.mjs 271/271） | D-030 |

### R-012（2026-12-12 原文ログ #15）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-012-a | ARCHIVE 第2回カードの「（前回の3倍以上）」の補足を削除（「応募総数 654作品」だけにする） | 実装済(未検証) | index.html:574。R-011 検証完了後に着手（同ファイルを検証中のため） | D-031 |
| R-012-b | POINT のリード文「数字では測れない「熱」を、5つの視点で見つけ出します。」を削除 | 実装済(未検証) | index.html:232 | D-031 |
| R-012-c | POINT 審査の流れ下の「※オーディエンス投票の形式は検討中です。決まり次第お知らせします。」を削除 | 実装済(未検証) | index.html:281。entry.html:154・faq.html:156 の同文は指示範囲外のため残し、ユーザーに確認 | D-031 |
| R-012-d | 審査の流れ「順位決定」の「上位作品には講評コメント（140字程度）が付きます。」を削除 | 実装済(未検証) | index.html:278 | D-031 |
| R-012-e | 質問: 前回の募集ツイートのフライヤーで審査ポイントをどう見せていたか（POINT が文字ばかりで見づらい） | 回答済 → 見せ方変更は R-015-a | research/images/gp2025_entry_3.jpg・gp2023_entry_2.jpg: 見出し「審査項目」ネオン、🔥＋項目名（太字）、1〜2行の短い説明、2列、カーテン＋マイク背景、番号なし。見せ方の変更はユーザーの選択待ち | |

### R-013（2026-12-12 原文ログ #16）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-013-a | JUDGES 欄末尾のボタン「公式Xをフォローして待つ」を「公式Xをフォローする」に変更（審査員発表済みのため） | 実装済(未検証) | R-011 検証完了後、R-012 と一緒に着手 | D-032 |

### R-014（2026-12-12 原文ログ #17）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-014-a | AWARD 欄から過去大会の賞（リード「これまでの歌魂GPでは…」、第1回・第2回カード、注記「※過去大会の実績です…」）を削除し、第3回の賞だけにする | 実装済(未検証) | R-011 検証完了後、R-012/R-013 と一緒に着手。第3回の賞は brief.md に記載なし → 「決まり次第、公式Xでお知らせします」のまま（Q-006） | D-033 |

### R-015（2026-12-12 原文ログ #18）
| ID | 項目 | ステータス | 証拠 / メモ | 仕様 |
|---|---|---|---|---|
| R-015-a | POINT（審査の5つの柱）をフライヤー寄せ（A案）に作り直す: 番号 01〜05 とカード枠をやめ、炎アイコン＋大きめ太字の項目名＋短い説明、PC 2列（SP 1列）、カーテン背景、見出しネオン。説明文の文言は現行（brief.md）のまま | 実装済(未検証) | 参考 research/images/gp2025_entry_3.jpg・gp2023_entry_2.jpg | D-034 |
| R-015-b | 「オーディエンス投票の形式は検討中です。決まり次第お知らせします。」を entry.html:154 と faq.html:156 からも削除（3か所とも削除。index は R-012-c） | 実装済(未検証) | FAQ「順位はどうやって決まりますか？」は合算の説明文が残るので質問ごとは消さない | D-031 |

## 原文ログ
- 2026-11-29 #1: 「歌魂GPの公式サイトを作りたい。歌踊コレや歌動画、送ってもいいですか？みたいなwebページを作りたい。オーケストレーションしながら作って欲しい。…①やり取りが長くなって、過去の修正案を忘れてしまう ②複数箇所の修正があった際、一部しか直してない ③直しました、と言って、本当は直してない これがないように。」
- 2026-11-29 #2: 「1. YouTubeとXで過去内容は調べて / 今回の概要はこちら（スプレッドシートURL） 2. 調べてわかることは聞かないで 3. リポジトリとは? おすすめでいいけど 4. GitHub Pagesでいいよ」
- 2026-11-29 検証 verify-v1（検証担当）: run.mjs 59/59 PASS → 検証担当がチェック5件追加して 65/67（B-01c/d FAIL＝NG-1検出）。B-01/B-13/B-14/B-16 NG、他 PASS。証拠 _project/evidence/verify-v1/
- 2026-11-29 検証 verify-v2（検証担当、対象 b38017b）: run.mjs 87/87 PASS → チェック27件追加で 114/114 PASS。B-01/09/12/13/14/16/17 検証OK、回帰なし。新規指摘は軽/参考のみ（N-1〜N-5）。証拠 _project/evidence/verify-v2/
- 2026-11-29 検証 verify-v3（検証担当、対象 0fafca5）: run.mjs 114/114 PASS → チェック11件追加（V3-01〜V3-04）で 135/135 PASS。B-18 検証OK、B-19 検証NG（SPEC §5 に「近日発表」が残存）。回帰なし。証拠 _project/evidence/verify-v3/
- 2026-11-29 検証 verify-v3 再判定（検証担当）: 指揮役の SPEC 修正後、B-19 検証OK。新規（軽）: サイトの短縮形「決まり次第お知らせ」4か所が SPEC §5 と不一致

- 2026-12-05 #3: 「singer-diagnosis は以下で使っていると思うが、新しいフォルダーを作ってそっちにお引越しして」
- 2026-12-05 検証 verify-move（検証担当、対象 utadama-gp 5ec1dfb）: R-003-a / R-003-b 検証OK。checks M-01〜M-07 追加で run.mjs 142/142 PASS。証拠 _project/evidence/verify-move/
- 2026-12-05 #4: 「まず、ロゴや背景画像などから整えますか / Canvaと連携って出来る？」
- 2026-12-05 #5: 「歌魂GPというワードが入っているページに諸々素材があるよ」
- 2026-12-05 #6: 「1はOK、2はA」（Canva 作業用コピーの保存OK／ロゴはネオンで統一し赤×黄は小さい場所だけ）
- 2026-12-05 検証 verify-canva（検証担当、対象 849bb0f 未push）: run.mjs 155/155 PASS → チェック22件追加（run.mjs に not-exists/css-includes/img-loaded/attr-all 型を追加）で 194/194 PASS。B-20〜B-25 検証OK。3ページ×PC/SP 横スクロールなし・JSエラー/404 0件・SPメニュー開閉・FAQ絞り込み OK、HTML 文言差分なし（画像・属性のみ）。Pages サブパス（python http.server /utadama-gp/）で画像全件 200。証拠 _project/evidence/verify-canva/
- 2026-12-05 #7: 「ページに反映されてないようですが。あと確かに暗いかもね。魂の炎の部分アニメーションで動かしてもいいんじゃない？」
- 2026-12-05 検証 verify-r005（検証担当、対象 5e58986/8e81f0c/b44b6fa 未push）: run.mjs 216/216 PASS → チェック R5-c6〜c10 追加（run.mjs に reducedMotion オプション追加）で 226/226 PASS。R-005-a/b/c 検証OK。旧版 c92b976 を worktree で並列比較。B-21a 更新（D-022）は対象差し替えのみで弱体化なしと判断。3ページ×PC/SP 横スクロールなし・JSエラー/404 0件、HTML 文言差分なし。証拠 _project/evidence/verify-r005/
- 2026-12-12 #8: 「審査員の名前とプロフィールを入れていきます。ただし、それぞれ長さや形式が違うから後で整える必要あり。まずは審査員のプロフィールを上げていくから、それを素材として格納して」
- 2026-12-12 #9: 「（動画）この動画に各審査員から提出のプロフィール素材あります。miyakan。さんも審査員です。」
- 2026-12-12 #10: 「1. B 先に文章を作って、僕が確認してからアップロード 2. Xの歌魂GPの第２回のツイートかcanvaの審査員動画にプロフィール文の原型があったはず。それも参考に / あと、Xを見に行って正式名称確認してよ。特にマッキーさん」
- 2026-12-12 #11: 「１．OK ２．OK ３．YouTubeの表記が正 ４．いいえ ５．miyakan。、よそぷ、かわうそ子、2997、Bolanteen、MaCky:かな。主催：笹かにかま　も簡単に入れたいね。」／追加「6. これは正式名称調べて」
- 2026-12-12 #12: 「かわうそ子さんは第2回歌魂GP優勝をいれてあげよう／あと、アイコンはXからそれぞれ画像持ってきて」
- 2026-12-12 #13: 「何で英語なの？日本語で出力して / Bolanteenこれです https://x.com/Bol99493962」
- 2026-12-12 #14: 「上げてOK」（審査員プレビュー v3.2 のアップロードとサイト審査員欄の作成を承認）
- 2026-12-12 #15: （スクショ2枚）「1枚目：このへんの（前回の3倍以上）とかの補足鼻につくからいらない ２枚目：・数字では測れない「熱」を、5つの視点で見つけ出します。・※オーディエンス投票の形式は検討中です。決まり次第お知らせします。・上位作品には講評コメント（140字程度）が付きます。これ不要です。 あと審査ポイントが文字ばっかで見づらいんだけど、前回の募集ツイートのフライヤーとかどういう見せ方してたっけ？」
- 2026-12-12 #16: 「「公式Xをフォローする」などに変えて」（JUDGES 欄のボタン文言）
- 2026-12-12 #17: （AWARD 欄のスクショ）「過去大会の賞は不要。今回の賞が分かればいい。」
- 2026-12-12 #18: 「1. 審査ポイントの見せ方は、フライヤーに寄せるA案 2. 「※オーディエンス投票の形式は検討中です」は、それともエントリー要項ページとFAQページも含めた3か所とも消しますか？」（2は「3か所とも消す」を選んだと解釈）
