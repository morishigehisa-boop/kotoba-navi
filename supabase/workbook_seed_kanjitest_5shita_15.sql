-- 「漢字テストシリーズ5年下」第15回(得点欄空白)。ユーザー指示により⑧(答え欄空白)のみ×、他19問は○。写真から登録
insert into workbook_problems (workbook_id, lesson_no, no, before_text, target_text, after_text, answer)
select (select id from workbooks where name='漢字テストシリーズ5年下'), 15, v.no, v.b, v.t, v.a, v.ans
from (values
(1,'読みかけの本を','とじる','。','閉じる'),
(2,'地元商店街に新たに','カメイ','した店。','加盟'),
(3,'','ヨウジ','向けの番組。','幼児'),
(4,'','ロンリ','的な思考力を必要とする。','論理'),
(5,'アカデミー賞の','コウホ','の映画。','候補'),
(6,'四谷先生はいつも','やさしい','。','優しい'),
(7,'友人から、ペットを','あずかる','。','預かる'),
(8,'弟は村一番の','ランボウ','者だ。','乱暴'),
(9,'湖に','のぞむ','城に住む。','臨む'),
(10,'ハプスブルク家の','コウボウ','。','興亡'),
(11,'国際会議後、','ヨク','あさの便で帰る。','翌朝'),
(12,'ウミガメが砂浜で','サンラン','する。','産卵'),
(13,'山の','チュウフク','にひっそりと建つ神社。','中腹'),
(14,'無人島に','くらす','のが夢だ。','暮らす'),
(15,'縞','モヨウ','のシャツに着がえる。','模様'),
(16,'','ヒハン','ばかりでなく、ほめてほしい。','批判'),
(17,'二人だけの','ヒミツ','の話。','秘密'),
(18,'予想を','うらぎる','結果を出した。','裏切る'),
(19,'東南アジアの国々を','レキホウ','する。','歴訪'),
(20,'川岸に桜','なみき','が続く。','並木')
) as v(no,b,t,a,ans)
on conflict (workbook_id, lesson_no, no) do nothing;
insert into workbook_attempts (problem_id, round, is_correct, attempted_at, source)
select p.id, 1, p.no <> 8, '2026-12-16 14:37:00+00', 'paper'
from workbook_problems p
where p.workbook_id=(select id from workbooks where name='漢字テストシリーズ5年下') and p.lesson_no=15
on conflict (problem_id, round) do nothing;
insert into workbook_problem_kanji (problem_id, kanji_id)
select p.id, k.id from workbook_problems p join kanji_items k on strpos(p.answer, k.ch) > 0
on conflict do nothing;
