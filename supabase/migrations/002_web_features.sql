-- =====================================================================
-- 002 — Bổ sung cho web 成语之洋 (chạy 1 lần trong Supabase > SQL Editor)
-- An toàn khi chạy lại: mọi lệnh đều kiểm tra "đã tồn tại chưa".
-- =====================================================================

-- 1) Bảng idioms: cho người dùng ĐÃ ĐĂNG NHẬP được đọc (web bắt buộc đăng nhập)
alter table public.idioms enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='idioms' and policyname='idioms_read_authenticated') then
    create policy idioms_read_authenticated on public.idioms for select to authenticated using (true);
  end if;
end $$;

-- Tăng tốc tìm kiếm ilike trên 30.000+ dòng
create extension if not exists pg_trgm;
create index if not exists idioms_hanzi_trgm  on public.idioms using gin (hanzi gin_trgm_ops);
create index if not exists idioms_pinyin_trgm on public.idioms using gin (pinyin gin_trgm_ops);
-- cột nghĩa tiếng Việt có thể tên meaning_vi hoặc meaning_vn: tạo chỉ mục cho cột đang có
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='idioms' and column_name='meaning_vi') then
    execute 'create index if not exists idioms_meaning_vi_trgm on public.idioms using gin (meaning_vi gin_trgm_ops)';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='idioms' and column_name='meaning_vn') then
    execute 'create index if not exists idioms_meaning_vn_trgm on public.idioms using gin (meaning_vn gin_trgm_ops)';
  end if;
end $$;

-- 2) Bảng saved_idioms (Flashcard) — chỉ tạo nếu chưa có
create table if not exists public.saved_idioms (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idiom_id    uuid not null references public.idioms (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, idiom_id)
);
alter table public.saved_idioms enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='saved_idioms' and policyname='saved_select_own') then
    create policy saved_select_own on public.saved_idioms for select to authenticated using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='saved_idioms' and policyname='saved_insert_own') then
    create policy saved_insert_own on public.saved_idioms for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='saved_idioms' and policyname='saved_delete_own') then
    create policy saved_delete_own on public.saved_idioms for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;

-- 3) Bảng feedback (mục "Báo lỗi" trên trang chi tiết)
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idiom_id    uuid references public.idioms (id) on delete set null,
  content     text not null check (char_length(content) <= 2000),
  created_at  timestamptz not null default now()
);
alter table public.feedback enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='feedback' and policyname='feedback_insert_own') then
    create policy feedback_insert_own on public.feedback for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
end $$;
