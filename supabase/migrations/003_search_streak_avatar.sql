-- =====================================================================
-- 003 — Tìm kiếm pinyin không dấu/không khoảng trắng, streak, ảnh đại diện
-- Chạy 1 lần trong Supabase > SQL Editor. An toàn khi chạy lại.
-- KHÔNG thay đổi nội dung 14 cột dữ liệu: chỉ THÊM 1 cột sinh tự động (pinyin_key).
-- =====================================================================

-- 1) pinyin_key: "wáng yáng bǔ láo" -> "wangyangbulao" (tự sinh từ cột pinyin, tự cập nhật)
create extension if not exists pg_trgm;
do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='idioms' and column_name='pinyin_key') then
    alter table public.idioms add column pinyin_key text generated always as (
      regexp_replace(
        translate(lower(coalesce(pinyin, '')),
                  'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿ',
                  'aaaaeeeeiiiioooouuuuvvvvvnnnm'),
        '[^a-z]', '', 'g')
    ) stored;
  end if;
end $$;
create index if not exists idioms_pinyin_key_trgm on public.idioms using gin (pinyin_key gin_trgm_ops);
create index if not exists idioms_hanzi_trgm on public.idioms using gin (hanzi gin_trgm_ops);

-- 2) Streak "ra khơi" kiểu Duolingo
create table if not exists public.user_streaks (
  user_id          uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  streak_count     integer not null default 1,
  best_streak      integer not null default 1,
  last_active_date date not null default current_date,
  updated_at       timestamptz not null default now()
);
alter table public.user_streaks enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_streaks' and policyname='streak_select_own') then
    create policy streak_select_own on public.user_streaks for select to authenticated using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_streaks' and policyname='streak_insert_own') then
    create policy streak_insert_own on public.user_streaks for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='user_streaks' and policyname='streak_update_own') then
    create policy streak_update_own on public.user_streaks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
end $$;

-- 3) Ảnh đại diện: bucket "avatars" (công khai để hiển thị), mỗi người chỉ ghi vào thư mục của mình
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_read') then
    create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_insert_own') then
    create policy avatars_insert_own on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_update_own') then
    create policy avatars_update_own on storage.objects for update to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
