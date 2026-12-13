# 勉強がんばるアプリ

小学5年生向けの学習アプリ。ホームの「今日のやること」から、ことばナビ（国語のことば）・さんすうナビへ移動できる。子ども1人・ログインなし。

| URL | 内容 |
|---|---|
| `/` | ホーム（今日のやること）。下のメニューで ことば／さんすう／きろく／ショップ へ移動 |
| `/sansu` | さんすうナビを直接開く（ブックマーク用） |
| `/`（かんじ） | 下のメニュー「かんじ」：今日の漢字・マップ・にがて・書き取りテストの印刷（5年生193字・6年生191字） |
| `/admin` | 管理画面（ホーム：やること・イベント／ことばナビ） |
| `/admin/sansu` | さんすうナビの問題登録（管理画面とCSSが衝突するため別ページ） |

## 構成

- React 18 + Vite 5（SPA。`vercel.json` で全パスを `index.html` へ）
- Supabase（テーブル定義は `supabase/schema.sql`）
- デプロイ: Vercel（`main` に push すると自動デプロイ）

## セットアップ

1. `npm install`
2. `.env.example` を `.env` にコピーし、Supabase の `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` を設定（Vercel の Environment Variables にも同じものを設定）
3. `npm run dev`

## ソースの構成

```
src/
  lib/                      画面に依存しない処理（ここを先に見る）
    supabase.js / db.js     Supabase の接続、ページ分け取得（fetchAllRows）・エラー処理（run）
    api.js                  ことばナビ・ごほうび（user_progress / point_logs）・ふりがな辞書
    tasks.js                やること（今日の分の計算、くり返し、自動完了）・イベント
    sansuApi.js             さんすうナビ（子ども画面・管理画面）
    today.js                「今日やる問題」の抽出、定着度（箱）の計算
    gamification.js         ポイントのルール（POINTS）、称号・ミッション・すごろく・キャラクター
    shopItems.js            ショップのアイテム（データ）
    questionTypes.js        ことばナビの出題形式（ラベル・要約・絞り込み・CSV取り込み）
    dates.js                日付（ローカル日付の 'YYYY-MM-DD' で扱う）
    storage.js              localStorage（キー名の一覧 STORAGE_KEYS）
    utils.js / sound.js / furigana.js
  components/
    common/                 読み込み中・エラー表示
    kids/                   子ども画面
      KidsApp.jsx           画面の切りかえと、学習 → ごほうびのつなぎ役
      useProgress.js        ごほうびの記録（ポイント・連続日数・ミッション・すごろく・ショップ）
      useRewardChecks.js    問題集の完成・バッジ・「完璧」の判定
      kotoba/               ことばナビ（問題集の選択・出題カード・結果・出題の進み方）
      SansuScreen.jsx       さんすうナビ
      Character.jsx         キャラクター（絵は characterBodies.jsx / characterItems.jsx）
    admin/                  管理画面（kotoba/ にことばナビの各タブ）
    sansu/                  さんすうナビの問題登録（/admin/sansu）
```

- 子ども画面の問題カード（`kids/kotoba/QuizCard.jsx`）は、管理画面のプレビューでも同じものを使う。
- ポイントの値は `lib/gamification.js` の `POINTS`、やることのポイントは `lib/tasks.js` にまとめている。

## 漢字ナビ

- 画面: `components/kids/kanji/KanjiScreen.jsx`（今日の漢字／マップ／にがて／印刷）、手書き欄は `HandwritingPad.jsx`（保存・判定なし）
- 出題・印刷用HTML: `lib/kanji.js`、DBアクセス: `lib/kanjiApi.js`
- テーブルと5年生193字のデータ: `supabase/kanji.sql`、6年生191字: `supabase/kanji_grade6.sql`（`kanji_items.grade`）。画面の上の「5年生／6年生」で切りかえる（`kanji_items` / `kanji_progress` / `kanji_logs`）。復習間隔は 0/2/4/14日、3回連続正解で完璧（ことばナビの「4回連続」とは別）
- 1字につき「読み」「書き取り」の2種類を別々に記録する。マップの色は2つのうち低い方
- 印刷した紙の各問題には `K083W`（漢字番号＋R読み/W書き）のコードが入る。採点した紙の写真から、このコードで正解・不正解を登録する（`kanji_logs.source = 'paper'`）
- 管理画面（`/admin` の「漢字ナビ」）: 漢字の読み・例文の確認と修正／紙の採点の登録（コード＋○×）／進み具合／記録の取り消し・リセット／設定（1日の新しい漢字の数・復習の最大数。`supabase/kanji_admin.sql`）
- ホームの「やること」の開く先に「漢字ナビ」を選べる（`tasks.link_to = 'kanji'`）

## 紙の問題集（管理画面「📘 紙の問題集」）

- 印刷して手書きで解く問題集（例：漢字と言葉5年下）の、問題・答え・採点結果の管理。`/admin` の「紙の問題集」
- テーブル: `workbooks` / `workbook_problems`（回・番号・問題文・答え）/ `workbook_attempts`（問題×回の○×。round 1=最初のテスト、2以降=間違い直し）。定義は `supabase/workbook.sql`、第16回の80問と1・2回目の結果は `supabase/workbook_seed_5shita_16.sql`
- API: `lib/workbookApi.js`、画面: `components/admin/workbook/WorkbookAdmin.jsx`（問題・成績一覧／採点を登録／集計／問題を追加）
- 「採点を登録」は、2回目以降は前の回で×だった問題だけを出す。○・×の回数と連続○（3回で卒業🎓）は一覧に出る。一覧は「すべての回」で回をまたいで抽出できる
- 「出題・印刷」: 条件（いま×／2回以上×／未卒業）で抽出 → 出題（`workbook_sessions` / `workbook_session_items`）を作って、縦書き1枚16問のプリントを印刷（`lib/workbookPrint.js`、最後に答え）。採点は出題ごとに登録し、回は問題ごとの次の回が自動でふられる（`workbook_attempts.session_id`）

## 「今日やる問題」

`src/lib/today.js` に、目標日と学習履歴（`streak_count`）から今日解くべき問題を自動抽出するロジックがある。
締切までの残り日数に応じて3段階（7日/14日/30日）の優先度を設け、緊急度が高いものは独占可、それ以外は問題集ごとに均等割りする。
