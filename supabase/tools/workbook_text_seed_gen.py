# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '署': [('消防','ショチョウ','の話を聞く。','署長'),('増税に反対する','ショメイ','運動。','署名'),('職場の','ブショ','を異動する。','部署'),('税務','ショイン','として働く。','署員')],
 '諸': [('アジア','ショコク','の首脳会議。','諸国'),('','ショアク','の根源を絶つ。','諸悪'),('','ショセツ','入りみだれる。','諸説'),('六年生の','ショクン','に話す。','諸君')],
 '除': [('不要な物を取り','のぞく','。','除く'),('不純物を','ジョキョ','する。','除去'),('欠席者を','ジョガイ','して数える。','除外'),('自動ロックを','カイジョ','する。','解除')],
 '承': [('民間の','デンショウ','を調べる。','伝承'),('はい、','ショウチ','しました。','承知'),('','ショウフク','しかねる意見。','承服'),('ご意見を','うけたまわる','。','承る')],
 '将': [('','ショウグン','が兵を率いる。','将軍'),('野球部の','シュショウ','となる。','主将'),('彼はお山の','タイショウ','だ。','大将'),('','ショウライ','の夢を語り合う。','将来')],
 '傷': [('','きずついた','小鳥を助ける。','傷ついた'),('交通事故で','フショウ','者が出る。','負傷'),('台風で家屋が','いたむ','。','傷む'),('車体が','ソンショウ','する。','損傷')],
 '障': [('山道で自動車が','コショウ','する。','故障'),('和室の','ショウジ','を張りかえる。','障子'),('国民の権利を','ホショウ','する。','保障'),('授業に','シショウ','をきたす。','支障'),('夜ふかしは体に','さわる','。','障る')],
 '蒸': [('','スイジョウキ','が立ちのぼる。','水蒸気'),('水分が熱で','ジョウハツ','する。','蒸発'),('','むしあつい','夏の夜が続く。','蒸し暑い'),('くつをはくと足が','むれる','。','蒸れる')],
 '針': [('姉は','はりシ','ごとが得意だ。','針仕事'),('時計の','ビョウシン','を合わせる。','秒針'),('船の','シンロ','を東にとる。','針路'),('会の今後の','ホウシン','を決める。','方針')],
 '仁': [('','ジンアイ','の精神で政治を行う。','仁愛'),('','ジンギ','にはずれた行い。','仁義'),('医は','ジンジュツ','といわれる。','仁術')],
}
LESSON=2  # 回ごとに data と LESSON を書き換えて実行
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
