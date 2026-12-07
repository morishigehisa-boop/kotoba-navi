-- 漢字ナビの設定（1行だけ）。管理画面の「設定」で変える
create table if not exists kanji_settings (
  id smallint primary key default 1 constraint kanji_settings_single_row check (id = 1),
  new_per_day integer not null default 3 check (new_per_day between 0 and 20),   -- 1日に新しく出す漢字の数
  review_limit integer not null default 12 check (review_limit between 0 and 60), -- 1日にくり返す復習の最大数
  updated_at timestamptz not null default now()
);
alter table kanji_settings enable row level security;
create policy "kanji_settings_allow_all" on kanji_settings for all using (true) with check (true);
insert into kanji_settings (id) values (1) on conflict (id) do nothing;
