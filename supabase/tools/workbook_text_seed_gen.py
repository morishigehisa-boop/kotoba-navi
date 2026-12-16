# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '暖': [('炭火で室内を','あたためる','。','暖める'),('地球の','オンダン','化が進む。','温暖'),('','ダントウ','で雪が少ない。','暖冬'),('','あたたかな','春の日差し。','暖かな')],
 '値': [('将来','カチ','が上がる品だ。','価値'),('','ねダン','の安い物を選ぶ。','値段'),('','ねうち','がありそうな皿だ。','値打ち'),('得点の','ヘイキンチ','を計算する。','平均値')],
 '宙': [('','チュウ','がえり飛行を見る。','宙返り'),('','ウチュウ','飛行士になる。','宇宙'),('花びらが','チュウ','に舞う。','宙'),('計画が','チュウ','に浮く。','宙')],
 '忠': [('','チュウジツ','に約束を守る。','忠実'),('友人に','チュウコク','する。','忠告'),('主君に','チュウギ','をつくす。','忠義'),('','チュウシン','が国を救った。','忠臣')],
 '著': [('','チョメイ','な画家に会う。','著名'),('本の','チョシャ','を調べる。','著者'),('小説を書き','あらわす','。','著す'),('成績の向上が','いちじるしい','。','著しい')],
 '庁': [('','カンチョウ','に勤める公務員。','官庁'),('','ケンチョウ','所在地を覚える。','県庁'),('市長が八時に','トウチョウ','する。','登庁'),('','コクゼイチョウ','に勤める。','国税庁')],
 '頂': [('富士山の','いただき','に登る。','頂'),('ごちそうを','いただく','。','頂く'),('山の','チョウジョウ','に立つ。','頂上'),('人気','ゼッチョウ','の歌手。','絶頂')],
 '腸': [('','ダイチョウ','の検査をする。','大腸'),('','イチョウ','の薬を飲む。','胃腸'),('','ダンチョウ','の思いを味わう。','断腸'),('','チョウ','づめ作りを習う。','腸詰め')],
 '潮': [('','しおどき','を感じて引退する。','潮時'),('世の','フウチョウ','に流されない。','風潮'),('','マンチョウ','に合わせ船を出す。','満潮'),('人気が','サイコウチョウ','に達す。','最高潮')],
 '賃': [('バスの','ウンチン','が上がる。','運賃'),('労働者の','チン','あげの要求。','賃上げ'),('アパートの','やチン','が高くなる。','家賃'),('社員に','チンギン','を支払う。','賃金')],
}
LESSON=7  # 回ごとに data と LESSON を書き換えて実行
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
