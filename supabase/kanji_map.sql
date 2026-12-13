-- 漢字マップ：小4の漢字（202字。型は5年に登録ずみ、群は id 587）と、問題と漢字の結びつけ
-- ※ 小4の漢字は読み・例文を持たない（word=漢字、reading=''）。マップだけに使う
create table if not exists workbook_problem_kanji (
  problem_id integer not null references workbook_problems(id) on delete cascade,
  kanji_id integer not null references kanji_items(id) on delete cascade,
  primary key (problem_id, kanji_id)
);
alter table workbook_problem_kanji enable row level security;
create policy "workbook_problem_kanji_allow_all" on workbook_problem_kanji for all using (true) with check (true);
-- 問題の答えに含まれる漢字を、kanji_items（小4〜6）へ結びつける（アプリは問題の追加・答えの修正のたびに同じことをする）
insert into workbook_problem_kanji (problem_id, kanji_id)
select p.id, k.id from workbook_problems p join kanji_items k on strpos(p.answer, k.ch) > 0
on conflict do nothing;
