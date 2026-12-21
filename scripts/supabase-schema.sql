-- 学习记录表：一节课一行，按「学习码 + 课程路径」做主键
-- 在 Supabase Dashboard → SQL Editor 里整段执行一次即可。

create table if not exists public.teach_skill_review_logs (
  profile       text        not null,          -- 学习码，自己定，多端输入同一个就同步
  lesson_id     text        not null,          -- 例 ielts-100-sentences/lessons/0001-s01-sentence.html
  subject       text        not null,          -- 显示用学科名，例 雅思百句
  title         text,                          -- 课标题
  rating        text        check (rating in ('good', 'fuzzy', 'forgot')),
  level         int         not null default 0,-- 0..4，对应 1/3/7/15/30 天
  next_review   date        not null,
  quiz_correct  int,
  quiz_total    int,
  updated_at    timestamptz not null default now(),
  primary key (profile, lesson_id)
);

create index if not exists teach_skill_review_logs_due_idx
  on public.teach_skill_review_logs (profile, next_review);

alter table public.teach_skill_review_logs enable row level security;

-- anon 角色可直接读写（站点没有登录体系；数据只是学习进度，不含隐私内容）
drop policy if exists "teach_skill_review_logs anon select" on public.teach_skill_review_logs;
create policy "teach_skill_review_logs anon select" on public.teach_skill_review_logs
  for select to anon using (true);

drop policy if exists "teach_skill_review_logs anon insert" on public.teach_skill_review_logs;
create policy "teach_skill_review_logs anon insert" on public.teach_skill_review_logs
  for insert to anon with check (true);

drop policy if exists "teach_skill_review_logs anon update" on public.teach_skill_review_logs;
create policy "teach_skill_review_logs anon update" on public.teach_skill_review_logs
  for update to anon using (true) with check (true);
