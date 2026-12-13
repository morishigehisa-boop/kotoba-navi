-- 紙の問題集（例：漢字と言葉5年下）の問題・答え・採点結果の管理
create table if not exists workbooks (
  id integer generated always as identity primary key,
  name text not null unique,
  subject text not null default '漢字',
  created_at timestamptz not null default now()
);
create table if not exists workbook_problems (
  id integer generated always as identity primary key,
  workbook_id integer not null references workbooks(id) on delete cascade,
  lesson_no integer not null,             -- 第○回
  no integer not null,                    -- 回の中の問題番号
  before_text text not null default '',   -- 問題文：目的の語の前
  target_text text not null,              -- 問題文で書き取りにする部分（カタカナ・ひらがな）
  after_text text not null default '',    -- 問題文：目的の語の後
  answer text not null,                   -- 答え（漢字）
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (workbook_id, lesson_no, no)
);
create table if not exists workbook_attempts (
  id integer generated always as identity primary key,
  problem_id integer not null references workbook_problems(id) on delete cascade,
  round integer not null check (round >= 1),   -- 1=最初のテスト、2=1回目の間違い直し…
  is_correct boolean not null,
  attempted_at timestamptz not null default now(),
  source text not null default 'paper',
  unique (problem_id, round)
);
alter table workbooks enable row level security;
alter table workbook_problems enable row level security;
alter table workbook_attempts enable row level security;
create policy "workbooks_allow_all" on workbooks for all using (true) with check (true);
create policy "workbook_problems_allow_all" on workbook_problems for all using (true) with check (true);
create policy "workbook_attempts_allow_all" on workbook_attempts for all using (true) with check (true);
