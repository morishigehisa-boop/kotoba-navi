-- 問題に付ける図・写真・資料の画像（公開URLの配列）。画像本体はバケット sansu-images の workbook/ 以下
alter table workbook_problems add column if not exists images text[] not null default '{}';
