# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '洗': [('朝起きて','センメンジョ','に行く。','洗面所'),('都会風で','センレン','された服装。','洗練'),('教会で','センレイ','を受ける。','洗礼'),('食事の前に手を','あらう','。','洗う')],
 '染': [('','そめもの','の技術を学ぶ。','染め物'),('シャツの','しみぬき','をする。','染み抜き'),('','デンセンビョウ','が流行する。','伝染病'),('外国でコレラに','カンセン','する。','感染')],
 '銭': [('','キンセン','の管理が厳しい。','金銭'),('','アクセン','は身につかない。','悪銭'),('十円のつり','セン','をもらう。','銭'),('近所の','セントウ','で入浴する。','銭湯')],
 '善': [('','ゼンアク','を見きわめる。','善悪'),('','ゼンセン','むなしく敗れる。','善戦'),('','よい','行いを心がける。','善い'),('食生活を','カイゼン','する。','改善')],
 '奏': [('大臣が天皇に','ソウジョウ','する。','奏上'),('ピアノの','エンソウ','をきく。','演奏'),('ピアノと笛の','ガッソウ','をする。','合奏'),('楽器を','かなでる','。','奏でる')],
 '窓': [('バスの','シャソウ','からの景色。','車窓'),('小学校の','ドウソウカイ','。','同窓会'),('病院の受付の','まどぐち','。','窓口'),('','まどべ','に立って外を見る。','窓辺')],
 '創': [('','ソウサク','意欲がわく。','創作'),('','ドクソウ','的な作品。','独創'),('小学校の','ソウリツ','記念日。','創立'),('','ソウイ','工夫をこらす。','創意')],
 '装': [('車に安全','ソウチ','を付ける。','装置'),('おくり物を','ホウソウ','する。','包装'),('花嫁','イショウ','をまとう。','衣装'),('美しく身を','よそおう','。','装う')],
 '層': [('','コウソウ','建築が林立する都会。','高層'),('がけの','チソウ','を調査する。','地層'),('選手の','ソウ','が厚いチーム。','層'),('年齢','カイソウ','別に分ける。','階層')],
 '操': [('準備','タイソウ','を行う。','体操'),('飛行機を','ソウジュウ','する。','操縦'),('糸で人形を','あやつる','。','操る'),('','セッソウ','がない人。','節操')],
}
LESSON=4  # 回ごとに data と LESSON を書き換えて実行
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
