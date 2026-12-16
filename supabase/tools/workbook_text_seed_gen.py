# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '蔵': [('冬に備え野菜を','チョゾウ','する。','貯蔵'),('','レイゾウコ','で食物を保存する。','冷蔵庫'),('図書館の','ゾウショ','を数える。','蔵書'),('道ばたのお','ジゾウ','様を拝む。','地蔵')],
 '臓': [('','ナイゾウ','の異常を検査する。','内臓'),('牛の','ゾウモツ','を調理する。','臓物'),('','シンゾウ','がドキドキする。','心臓'),('','ゾウキ','移植の手術を行う。','臓器')],
 '存': [('学校の','ソンゾク','に力をつくす。','存続'),('試合前は体力を','オンゾン','する。','温存'),('休日は','ソンブン','に遊ぶ。','存分'),('','ホゾン','のきく食品を買う。','保存')],
 '尊': [('少数意見を','ソンチョウ','する。','尊重'),('師とあおいで','ソンケイ','する。','尊敬'),('','ソンダイ','な態度がきらわれる。','尊大'),('','とうとい','神々を敬う。','尊い')],
 '退': [('桃太郎が鬼を','タイジ','する。','退治'),('市長の職を','しりぞく','。','退く'),('野球選手が','インタイ','する。','引退'),('前進と','コウタイ','をくり返す。','後退')],
 '宅': [('','タクハイビン','で荷物が届く。','宅配便'),('父は毎日七時に','キタク','する。','帰宅'),('','ジタク','の周辺の地図を描く。','自宅'),('先生のお','タク','にうかがいます。','宅')],
 '担': [('仕事の','タントウ','を決める。','担当'),('費用を各自が','フタン','する。','負担'),('クラス','タンニン','の先生。','担任'),('重い責任を','になう','。','担う')],
 '探': [('真理を','タンキュウ','する。','探究'),('事故の原因を','タンキュウ','する。','探究'),('南極を','タンケン','する。','探検'),('宝物を','さがす','。','探す'),('魚群を','タンチ','する。','探知')],
 '誕': [('キリストの','コウタン','を祝う。','降誕'),('バッハの','セイタン','百年を祝う。','生誕'),('','タンジョウビ','のおくり物。','誕生日')],
 '段': [('ビルの','カイダン','をかけのぼる。','階段'),('実力に','カクダン','の差がある。','格段'),('長い文章を','ダンラク','に分ける。','段落'),('有効な','シュダン','を考える。','手段')],
}
LESSON=6  # 回ごとに data と LESSON を書き換えて実行
rows=[];no=0
for kj,ps in data.items():
    for j,(b,t,a,ans) in enumerate(ps,1):
        no+=1
        q=lambda s:"'"+s.replace("'","''")+"'"
        rows.append(f"({no},{q(b)},{q(t)},{q(a)},{q(ans)},{q(kj)})")
sql=f"""-- 「漢字と言葉5年下テキスト」第{LESSON}回（10字・40問）。練習問題を写真から登録。noは通し番号（漢字ごとに3〜5問）、noteに見出しの漢字。
-- 採点(workbook_attempts)は入れない（答えが先に分かるテキストのため）
insert into workbooks (name, subject) values ('漢字と言葉5年下テキスト','漢字') on conflict (name) do nothing;
insert into workbook_problems (workbook_id, lesson_no, no, before_text, target_text, after_text, answer, note)
select (select id from workbooks where name='漢字と言葉5年下テキスト'), {LESSON}, v.no, v.b, v.t, v.a, v.ans, v.n
from (values
""" + ",\n".join(rows) + """
) as v(no,b,t,a,ans,n)
on conflict (workbook_id, lesson_no, no) do nothing;
insert into workbook_problem_kanji (problem_id, kanji_id)
select p.id, k.id from workbook_problems p join kanji_items k on strpos(p.answer, k.ch) > 0
on conflict do nothing;
"""
open('/home/user/kotoba-navi/supabase/workbook_seed_text_5shita_%02d.sql'%LESSON,'w').write(sql)
print(sql)
