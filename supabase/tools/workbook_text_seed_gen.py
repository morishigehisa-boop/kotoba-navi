# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '痛': [('','ズツウ','と寒気がする。','頭痛'),('練習不足を','ツウカン','する。','痛感'),('','ヒツウ','な顔で話す。','悲痛'),('傷口が','ずきずきいたむ','。','痛む')],
 '敵': [('','テキコク','の情勢を調べる。','敵国'),('','テキイ','を捨てて仲直りする。','敵意'),('','シュクテキ','と対決する。','宿敵'),('','コウテキシュ','同士の対決。','好敵手')],
 '展': [('油絵の','コテン','を開く。','個展'),('山の','テンボウ','台からのながめ。','展望'),('議論を','テンカイ','する。','展開'),('港町として','ハッテン','した都市。','発展')],
 '討': [('主君の敵を','うつ','。','討つ'),('問題点について','ケントウ','する。','検討'),('朝敵を','ツイトウ','する。','追討'),('','トウ','論会を開く。','討')],
 '党': [('政権を','ヤトウ','にゆずる。','野党'),('','トトウ','を組み悪さをする連中。','徒党'),('','トウシュ','が選挙演説をする。','党首'),('新しい','セイトウ','をつくる。','政党')],
 '糖': [('紅茶に','サトウ','を入れて飲む。','砂糖'),('','トウブン','をひかえた食事。','糖分'),('でん粉は','トウルイ','だ。','糖類'),('','セイトウ','工場を見学する。','製糖')],
 '届': [('おじから手紙が','とどく','。','届く'),('約束の品物を','とどける','。','届ける'),('','ケッセキ','とどけをわたす。','欠席届'),('手入れが','ゆきとどく','。','行き届く')],
 '難': [('','むずかしい','漢字を覚える。','難しい'),('','コンナン','にうち勝って進む。','困難'),('他人の失敗を','ヒナン','する。','非難'),('旅先で','サイナン','にあう。','災難')],
 '乳': [('毎朝','ギュウニュウ','を飲む。','牛乳'),('','ボニュウ','で子どもを育てる。','母乳'),('最後の','ニュウシ','がぬけた。','乳歯'),('赤ん坊が','ちち','を飲む。','乳')],
 '認': [('正式に入会を','みとめる','。','認める'),('予算が','ショウニン','される。','承認'),('自らの力不足を','ニンシキ','する。','認識'),('戸締まりを','カクニン','する。','確認')],
}
LESSON=8  # 回ごとに data と LESSON を書き換えて実行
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
