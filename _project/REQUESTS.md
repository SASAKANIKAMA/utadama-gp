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
| R-006-c | 長さ・形式をそろえる整形（後で） | 保留(全員分そろってから) | 整形版は _formatted.md に分けて作り、ユーザー確認後にサイトへ | D-023 |

### R-007（2026-12-12 エントリーフォーム）
| ID | 依頼内容（要約） | ステータス | 証拠 / メモ |
|---|---|---|---|
| R-007-a | エントリーフォームの項目案を作る（第2回フォームの項目をもとに） | 検証OK | research/entry-form-2027-draft.md（設問案と作り方）。元は research/entry-form-2025.md（第2回回答シートの見出し行、2026-12-05 取得）。応募条件は D-026/D-027。Googleフォーム本体はユーザーが作成 【検証OK verify-r007】research/entry-form-2027-draft.md の設問1〜9を entry-form-2025.md 列C〜J と突き合わせ：C/D/E/F/G/H/I は全て対応（J の謝辞は送信後メッセージへ、A/B はシート自動列）、新規は5（曲名）・8（紹介同意）のみで、いずれも事実ではなく提案。設問4「自薦のみ／1人1作品まで／過去作OK」= D-026、設問7 引用リポストを応募条件に残し投票の数え方の一文を削除 = D-027（投票形式検討中）。日程 draft:4,19 の 2026.12.26(土)〜2027.1.1(金)・draft:20,36 の 2027.1.10(日) 21:00〜22:30 = brief.md:9,16、コンセプト draft:17,32「魂、震わす歌ってみた」= brief.md:11、@utaite_damashii = SPEC §6、締切時刻は【 】で未記入（Q-006）。【参考・軽】作り方1の第2回フォーム名「歌魂GP エントリーフォーム」は出典なし（出典はシート名「歌魂GP2025 エントリーフォーム （回答）」）。ユーザー向け手順でサイト掲載事実ではないため NG にしない。「公式YouTubeチャンネル」は brief では「公式チャンネル」だがサイト既存表記（index.html meta）と同じ |
| R-007-b | 実装方法（Googleフォーム／サイト内フォーム）を提案し、ユーザーに選んでもらう | 検証OK | ユーザーが「Googleフォーム＋ボタン」を選択（2026-12-12、D-028）。提案と選択のみで実装物なし |
| R-007-c | サイト（entry.html 等）にエントリーフォームへの導線を入れる | 検証OK | 【実装】entry.html #how 内に div#form（受付開始前は押せない span.btn--disabled「エントリーフォーム 12.26(土) 受付開始」＋注記「フォームのURLは、決まり次第、公式Xでお知らせします」、いずれも data-tbd=Q-006）、ページ内リンクに「エントリーフォーム」チップ。URL確定後の差し替え手順は HTML コメントに記載。style.css 末尾に .entry-form/.btn--disabled。CSS/JS 参照を ?v=20261212 に（D-019）。チェック R7-c1〜c4 追加、run.mjs 234/234 PASS 【検証OK verify-r007】git diff 2346991..64e2d24: サイト側は entry.html（チップ1行・div#form・?v）、faq/index（?v のみ）、style.css 末尾7行のみで既存文言の変更なし。entry.html:106 チップ、:129-132 div#form（span.btn--disabled aria-disabled=true data-tbd=Q-006、注記 p.note data-tbd=Q-006）。「12.26(土) 受付開始」= brief.md:16 エントリー募集 2026.12.26(Sat)。注記「決まり次第、公式Xでお知らせします」= SPEC §5/§5.1 定型文。実ブラウザ（python http.server:8790、Playwright）PC1280/SP390: ボタンは SPAN（href なし、#form 内 a 0件、tabIndex -1）、cursor not-allowed、背景 #22101a に点線枠 #f8b3bb・文字 #fbeff1・「受付開始」#febc5c（概算コントラスト 10:1 以上）で通常の赤ボタンと区別でき押せない表示と読める。scrollWidth=clientWidth（1280/390）、JSエラー・4xx/失敗リクエスト 0件。チップクリックで hash=#form、#form 上端 PC 84px/SP 76px でヘッダーに隠れない。スクショ _project/evidence/verify-r007/{how,form,full,after-chip}-{pc,sp}.png。チェック R7-c5（受付前=span[aria-disabled] か forms.gle の a）・R7-c6（#form に forms.gle 以外のリンク禁止）・R7-c7（受付前ボタン/注記に data-tbd）追加（DOM 改変で FAIL 化を確認）、run.mjs 240/240 PASS |
| R-007-d | コード・設定を変える前と PR 作成前にユーザーに確認する | 運用ルール | スレッド開始時の指示 |
| R-007-e | 第3回の応募条件は「自薦のみ・1人1作品・過去作OK」 | 対応中 | D-026（ユーザー回答 2026-12-12） |
| R-007-f | 引用リポストを応募条件に残す | 対応中 | D-027（ユーザー回答 2026-12-12） |
| R-007-g | Googleフォーム本体を作成し、リンクを渡す | 実装済(未検証) | 2026-12-12 第2回フォームを Drive でコピー →「歌魂GP2027 エントリーフォーム」。説明文（期間・締切は公式X・配信日時）、作品URL設問に「過去作OK」、応募条件②の投票集計の一文を削除（D-027）、設問「曲名／原曲のアーティスト名」「紹介への同意」を追加（必須）、注意文を「魂、震わす歌ってみた」に。回答シート「歌魂GP2027 エントリーフォーム（回答）」を新規リンク。フォームは非公開（回答受付なし）のまま。プレビューで全設問を確認。公開は 12/26 にユーザーが行う |
| R-007-h | フォームのエントリー期間を 2026.12.26(土) 0:00〜2027.1.1(金) 23:59:59 にする | 実装済(未検証) | D-029。フォーム説明文を更新（2026-12-13、エディタで確認）。サイトの「締切時刻：決まり次第お知らせ」(entry.html/index.html) は未変更＝ユーザー確認待ち |
| R-007-i | 期間になったら自動でフォームを閉じる GAS を作る | 実装済(未検証) | _project/gas/entry-form-auto-open-close.gs。フォームに紐づく Apps Script「歌魂GP2027 エントリー自動オープン／クローズ」に保存済み。開始5分前から1分ごとのチェック→期間内は公開・受付、期間後は受付終了（終了メッセージ設定）しトリガー削除。setup の実行と権限の許可はユーザー待ち。トリガーは最大1分程度遅れ得る→締切後の回答はシートのタイムスタンプで判断 |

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
- 2026-12-05 R-007 原文（スレッド「エントリーフォームを作る」）: 公式サイトの要項・FAQに合わせてエントリーフォームを作る。項目案と実装方法をまず提案し、コード・設定変更前と PR 前に確認する。
- 2026-12-12 R-007 回答: 「今回も「自薦のみ、1人1作品、過去作OK」でよい / 引用リポストを応募条件に残します」
- 2026-12-12 R-007 選択: 実装方法カードで「Googleフォーム＋ボタン」を選択
- 2026-12-12 検証 verify-r007（検証担当、対象 64e2d24 未push）: run.mjs 234/234 → チェック R7-c5〜c7 追加で 240/240 PASS。R-007-a / R-007-c 検証OK。entry.html PC/SP 横スクロールなし・JSエラー/404 0件・チップ→#form OK・ボタンは span（リンクなし）、HTML 既存文言の変更なし。証拠 _project/evidence/verify-r007/
- 2026-12-12 R-007 追加: 「Google フォーム作成終わってないんですか？作成した後リンクも欲しいです。」
- 2026-12-13 R-007 追加: 「フォームについて、フォームエントリー期間を2026.12.26(土)0:00~2027.1.1(金)の23:59:59までとします。期間になったら自動でフォーム閉じるようなGASを汲んでください」
