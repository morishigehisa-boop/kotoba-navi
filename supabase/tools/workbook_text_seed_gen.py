# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '納': [('','ノウゼイ','は国民の義務だ。','納税'),('税金を','おさめる','。','納める'),('','ナットク','がいかなかった。','納得'),('おこづかいの','スイトウ','帳。','出納')],
 '脳': [('','ダイノウ','が刺激される。','大脳'),('','ノウ','の指令が手足に届く。','脳'),('各国の','シュノウ','が集まる。','首脳'),('すぐれた','ズノウ','の持ち主。','頭脳')],
 '派': [('新たな問題が','ハセイ','する。','派生'),('多くの','シュウハ','に分かれる。','宗派'),('','ハンタイハ','の意見を聞く。','反対派'),('','トクハイン','が記事を送る。','特派員')],
 '拝': [('神社に','サンパイ','する。','参拝'),('お手紙','ハイケン','しました。','拝見'),('本を','ハイシャク','します。','拝借'),('初日の出を','おがむ','。','拝む')],
 '背': [('祖父の','せなか','を洗う。','背中'),('リュックサックを','せおう','。','背負う'),('親の教えに','そむく','。','背く'),('山を','ハイケイ','にした写真。','背景'),('敵の','ハイゴ','に回りこむ。','背後')],
 '肺': [('','ハイカツリョウ','が多い。','肺活量'),('','ハイ','で呼吸する動物。','肺')],
 '俳': [('祖母は','ハイク','をたしなむ。','俳句'),('芭蕉の名は','ハイゴウ','である。','俳号'),('','ハイ','優が舞台に上がる。','俳'),('','ハイジン','として句作にはげむ。','俳人')],
 '班': [('','ハンチョウ','に立候補する。','班長'),('','ハン','ごとに集団で行動する。','班'),('','キュウゴハン','が到着する。','救護班')],
 '晩': [('弟は','タイキバンセイ','型だ。','大器晩成'),('夏でも','あさバン','は冷えこむ。','朝晩'),('','コンバン','お宅にうかがいます。','今晩'),('引退し故郷で','バンネン','を送る。','晩年'),('','バンシュウ','になると落葉する。','晩秋')],
 '否': [('反対多数で','ヒケツ','された。','否決'),('悪いうわさを','ヒテイ','する。','否定'),('家族の','アンピ','を確かめる。','安否'),('試験の','ゴウヒ','を早く知りたい。','合否'),('制服廃止案の','サンピ','を問う。','賛否')],
}
LESSON=9  # 回ごとに data と LESSON を書き換えて実行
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
