# 使い方: data と LESSON を書き換えて python3 -I workbook_text_seed_gen.py → supabase/workbook_seed_text_5shita_XX.sql を作る
data = {
 '垂': [('柱を','スイチョク','に立てる。','垂直'),('底辺に','スイセン','を引く。','垂線'),('庭に','あまだれ','が落ちる。','雨垂れ'),('川につり糸を','たらす','。','垂らす')],
 '推': [('鉱山開発計画を','スイシン','する。','推進'),('山田さんを委員に','おす','。','推す'),('','スイリ','小説を読む。','推理'),('平均点を','スイソク','する。','推測')],
 '寸': [('','イッスン','の虫にも五分の魂。','一寸'),('体の','スンポウ','に合った服。','寸法'),('発車','スンゼン','にとび乗る。','寸前'),('台風で道路が','スンダン','される。','寸断')],
 '盛': [('皿に料理を','もる','。','盛る'),('','やまもり','二はいのご飯。','山盛り'),('米づくりが','さかん','な村。','盛ん'),('','セイダイ','な祝賀会をもよおす。','盛大')],
 '聖': [('教会の','セイカ','隊が合唱する。','聖歌'),('','シンセイ','な儀式をとり行う。','神聖'),('競技場に','セイカ','をともす。','聖火'),('','セイジン','君子の教え。','聖人')],
 '誠': [('','セイジツ','な人がらにひかれる。','誠実'),('王に忠','セイ','をちかう。','誠'),('','セイシンセイイ','主君につくす。','誠心誠意'),('親友に','まこと','をつくす。','誠')],
 '舌': [('かれは','した','が肥えている。','舌'),('敵の強さに','した','を巻く。','舌'),('見事な','ベンゼツ','を振るう。','弁舌'),('','ヒツゼツ','に尽くせぬ悲しみ。','筆舌')],
 '宣': [('','センキョウシ','が来日する。','宣教師'),('商品の','センデン','に力を入れる。','宣伝'),('運動会の開会を','センゲン','する。','宣言'),('裁判官が無罪を','センコク','する。','宣告')],
 '専': [('休日は','もっぱら','家で寝ている。','専ら'),('受験勉強に','センネン','する。','専念'),('これは父','センヨウ','の机だ。','専用'),('','センモン','家から知恵を借りる。','専門')],
 '泉': [('美しい','センセキ','で有名な庭園。','泉石'),('祖母が','オンセン','に入浴する。','温泉'),('庭の','センスイ','に鯉を飼う。','泉水'),('','いずみ','の水をすくって飲む。','泉')],
}
LESSON=3  # 回ごとに data と LESSON を書き換えて実行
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
