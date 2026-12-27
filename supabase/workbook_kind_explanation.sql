-- 紙の問題集：問題の種類（kind）と解説（explanation）の追加（2026-12-27、本番に適用ずみ）
-- kind: term=語句（既定。漢字の問題集はすべてこれ） / choice=選択 / order=並べ替え / essay=記述（練習用プリントに入れない）
-- explanation_source: paper=紙の解説 / ai=AIが補った説明 / ''=解説なし
alter table workbook_problems
  add column if not exists kind text not null default 'term',
  add column if not exists explanation text not null default '',
  add column if not exists explanation_source text not null default '';

-- 区分（2026-12-27、本番に適用ずみ）：出題・集計の絞り込み用。''=区分なし（漢字はすべてこれ）
-- basic=トレーニング＋基本問題 / practice=練習問題
alter table workbook_problems add column if not exists section text not null default '';
