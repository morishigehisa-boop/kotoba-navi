# 使い方: python3 gen.py → /home/user/kotoba-navi/supabase/workbook_seed_text_5shita_01.sql を作る
data = {
 '収': [('古い切手を','シュウシュウ','する。','収集'),('作品を詩集に','おさめる','。','収める'),('答案を','カイシュウ','する。','回収'),('混乱を','シュウシュウ','する。','収拾')],
 '宗': [('世界の三大','シュウキョウ','。','宗教'),('仏教の','シュウト','が多い国。','宗徒'),('仏教に','カイシュウ','する。','改宗'),('真言','シュウ','の寺にお参りする。','宗')],
 '就': [('社長に','シュウニン','する。','就任'),('会長の地位に','つく','。','就く'),('願いが','ジョウジュ','する。','成就'),('市役所に','シュウショク','する。','就職')],
 '衆': [('三万人の','カンシュウ','の声援。','観衆'),('','シュウギイン','で可決する。','衆議院'),('','シュウチ','を結集する。','衆知'),('','グンシュウ','が広場に集う。','群衆')],
 '従': [('漁業に','ジュウジ','する。','従事'),('','ジュウライ','のやり方を守る。','従来'),('王の命令に','フクジュウ','する。','服従'),('先生の指示に','したがう','。','従う')],
 '縦': [('','たてがき','のノートを使う。','縦書き'),('日本列島','ジュウダン','の旅。','縦断'),('道路が','ジュウオウ','に走る。','縦横'),('','たてぶえ','の美しい音色。','縦笛')],
 '縮': [('セーターを洗濯すると','ちぢむ','。','縮む'),('所要時間を','タンシュク','する。','短縮'),('事業規模を','シュクショウ','する。','縮小'),('平和のための','グンシュク','会議。','軍縮')],
 '熟': [('心身ともに','セイジュク','した大人。','成熟'),('柿の実がよく','ジュクす','。','熟す'),('赤く','うれた','トマトを好む。','熟れた'),('','ジュクレン','した職人の技。','熟練')],
 '純': [('','ジュンキン','の指輪をする。','純金'),('','ジュンシン','な心を持ち続ける。','純真'),('','フジュン','な考えを捨てる。','不純'),('','タンジュン','な問題である。','単純')],
 '処': [('医師が薬を','ショホウ','する。','処方'),('けがの応急','ショチ','をほどこす。','処置'),('古い衣服を','ショブン','する。','処分'),('ごみ','ショリ','施設をつくる。','処理')],
}
LESSON=1  # 回ごとに data と LESSON を書き換えて実行
rows=[];k=0
for kj,ps in data.items():
    for j,(b,t,a,ans) in enumerate(ps,1):
        no=k*4+j
        q=lambda s:"'"+s.replace("'","''")+"'"
        rows.append(f"({no},{q(b)},{q(t)},{q(a)},{q(ans)},{q(kj)})")
    k+=1
sql=f"""-- 「漢字と言葉5年下テキスト」第{LESSON}回（10字×4問=40問）。練習問題を写真から登録。noは漢字ごとに4問ずつ連番、noteに見出しの漢字。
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
open('/home/user/kotoba-navi/supabase/workbook_seed_text_5shita_01.sql','w').write(sql)
print(sql)
