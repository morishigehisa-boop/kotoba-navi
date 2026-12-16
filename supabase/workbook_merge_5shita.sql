-- 【記録】2026-12-16 に「漢字と言葉5年下」へ統合ずみ（問題集は1つにまとまり、名前は「漢字と言葉5年下」）。以下は当時の手順で、再実行は不要。
-- 「漢字と言葉5年下統合」：同じ回の「テキスト」→「練習問題」の順に並べたコピーを作る（元の2つの問題集は残す）
-- 使い方: 下の lesson_no（2か所の 1）を統合したい回に変えて実行。何度実行しても重複しない。
-- 問題番号: テキストの問題はそのまま(1〜)、練習問題はテキストの最大番号+元の番号。備考に出どころ（テキスト:漢字 / 練習問題）。
-- 採点(workbook_attempts)は元の問題のものを同じ回・日時でコピーする（出題 session は引き継がない）。漢字への結びつけもコピー。
insert into workbooks (name, subject) values ('漢字と言葉5年下統合','漢字') on conflict (name) do nothing;
with params as (select 1 as l),
tb as (select id from workbooks where name='漢字と言葉5年下テキスト'),
pb as (select id from workbooks where name='漢字と言葉5年下練習問題'),
tmax as (select coalesce(max(no),0) m from workbook_problems, params where workbook_id=(select id from tb) and lesson_no=params.l),
src as (
  select p.id src_id, p.no new_no, p.before_text, p.target_text, p.after_text, p.answer, 'テキスト:' || coalesce(p.note,'') note
  from workbook_problems p, params where p.workbook_id=(select id from tb) and p.lesson_no=params.l
  union all
  select p.id, p.no + (select m from tmax), p.before_text, p.target_text, p.after_text, p.answer, '練習問題' || coalesce(':' || p.note,'')
  from workbook_problems p, params where p.workbook_id=(select id from pb) and p.lesson_no=params.l
)
insert into workbook_problems (workbook_id, lesson_no, no, before_text, target_text, after_text, answer, note)
select (select id from workbooks where name='漢字と言葉5年下統合'), (select l from params), new_no, before_text, target_text, after_text, answer, note
from src
on conflict (workbook_id, lesson_no, no) do nothing;
-- 採点履歴のコピー（元の問題と、統合側の問題を 回・答え・本文 で対応づける）
insert into workbook_attempts (problem_id, round, is_correct, attempted_at, source)
select np.id, a.round, a.is_correct, a.attempted_at, a.source
from workbook_attempts a
join workbook_problems op on op.id=a.problem_id and op.workbook_id in (select id from workbooks where name in ('漢字と言葉5年下テキスト','漢字と言葉5年下練習問題'))
join workbook_problems np on np.workbook_id=(select id from workbooks where name='漢字と言葉5年下統合')
  and np.lesson_no=op.lesson_no and np.answer=op.answer and np.before_text=op.before_text and np.target_text=op.target_text and np.after_text=op.after_text
  and np.note like (case when op.workbook_id=(select id from workbooks where name='漢字と言葉5年下テキスト') then 'テキスト:%' else '練習問題%' end)
on conflict (problem_id, round) do nothing;
insert into workbook_problem_kanji (problem_id, kanji_id)
select p.id, k.id from workbook_problems p join kanji_items k on strpos(p.answer, k.ch) > 0
on conflict do nothing;
