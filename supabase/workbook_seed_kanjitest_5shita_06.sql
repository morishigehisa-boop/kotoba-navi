-- 「漢字テストシリーズ5年下」（早稲田アカデミー）第6回（20問、クラスB、得点65）。写真から登録
-- ⑩は子の答えが「貴賓」で誤り。正答「尊い」を登録し、1回目は不正解
insert into workbooks (name, subject) values ('漢字テストシリーズ5年下','漢字') on conflict (name) do nothing;
insert into workbook_problems (workbook_id, lesson_no, no, before_text, target_text, after_text, answer)
select (select id from workbooks where name='漢字テストシリーズ5年下'), 6, v.no, v.b, v.t, v.a, v.ans
from (values
(1,'','ダンラク','ごとに要点をまとめる。','段落'),
(2,'','ゾウキ','提供の意思を示すカード。','臓器'),
(3,'自転車のかぎをあわてて','さがす','。','探す'),
(4,'次世代を','になう','若者たち。','担う'),
(5,'野球部主将の座を','しりぞく','。','退く'),
(6,'','ゾウショ','数が自慢のライブラリー。','蔵書'),
(7,'冷凍庫で','ホゾン','していた野菜。','保存'),
(8,'妹の','タンジョウビ','会を開く。','誕生日'),
(9,'','タクハイビン','で荷物を送る。','宅配便'),
(10,'','とうとい','仏を拝む。','尊い'),
(11,'','タンニン','の教師と面談する。','担任'),
(12,'長年','オンゾン','していたアイデア。','温存'),
(13,'','シンゾウ','が早鐘を打っている。','心臓'),
(14,'','カクダン','に演奏が上手くなった。','格段'),
(15,'真理を','タンキュウ','する力を育む。','探究'),
(16,'','オタク','におじゃまします。','お宅'),
(17,'災害に備えて食糧を','チョゾウ','する。','貯蔵'),
(18,'仕事を','インタイ','した。','引退'),
(19,'相手の意見を','ソンチョウ','する。','尊重'),
(20,'神の','コウタン','を描いた絵。','降誕')
) as v(no,b,t,a,ans)
on conflict (workbook_id, lesson_no, no) do nothing;
insert into workbook_attempts (problem_id, round, is_correct, attempted_at, source)
select p.id, 1, v.ok, '2026-12-16 14:30:00+00', 'paper'
from (values
(1,true),(2,false),(3,true),(4,true),(5,true),(6,false),(7,true),(8,true),(9,true),(10,false),
(11,true),(12,true),(13,true),(14,true),(15,false),(16,true),(17,false),(18,true),(19,false),(20,false)
) as v(no,ok)
join workbook_problems p on p.workbook_id=(select id from workbooks where name='漢字テストシリーズ5年下') and p.lesson_no=6 and p.no=v.no
on conflict (problem_id, round) do nothing;
insert into workbook_problem_kanji (problem_id, kanji_id)
select p.id, k.id from workbook_problems p join kanji_items k on strpos(p.answer, k.ch) > 0
on conflict do nothing;
