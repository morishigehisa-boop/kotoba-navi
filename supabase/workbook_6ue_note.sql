-- 「漢字と言葉6年上」(workbooks.id=5)
-- 第1〜18回(計 約780問)は、写真から読み取って 2026-12-26 に本番DBへ直接登録した。
-- 問題文(before_text/target_text/after_text)・答え(answer)は workbook_problems(workbook_id=5) を参照。
-- 答えの漢字への結びつけは kanji_items.ch の strpos で自動作成(表にない字を含む問題は未結合)。
insert into workbooks(name, subject) values ('漢字と言葉6年上','漢字');
