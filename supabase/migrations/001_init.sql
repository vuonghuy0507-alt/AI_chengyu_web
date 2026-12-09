-- =====================================================================
-- Ứng dụng học thành ngữ tiếng Trung - Schema cho Supabase
-- Chạy toàn bộ file này trong Supabase Dashboard > SQL Editor.
-- Không chứa khóa bí mật nào (không có anon key / service_role key).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. HÀM TIỆN ÍCH: tự cập nhật cột updated_at mỗi khi sửa dòng
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- 1. BẢNG idioms: dữ liệu thành ngữ DÙNG CHUNG cho mọi người dùng
-- ---------------------------------------------------------------------
create table if not exists public.idioms (
  id               uuid primary key default gen_random_uuid(),
  hanzi            text not null unique,          -- 画蛇添足
  pinyin           text not null,                 -- huà shé tiān zú
  meaning_vi       text not null,                 -- nghĩa tiếng Việt
  literal_vi       text,                          -- nghĩa đen
  origin_story     text,                          -- điển tích / nguồn gốc
  example_hanzi    text,                          -- câu ví dụ (chữ Hán)
  example_pinyin   text,                          -- câu ví dụ (pinyin)
  example_vi       text,                          -- câu ví dụ (dịch tiếng Việt)
  hsk_level        smallint check (hsk_level between 1 and 9),
  tags             text[] not null default '{}',  -- ví dụ: {'động vật','điển tích'}
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idioms_hsk_level_idx on public.idioms (hsk_level);
create index if not exists idioms_tags_idx on public.idioms using gin (tags);

create trigger idioms_set_updated_at
  before update on public.idioms
  for each row execute function public.set_updated_at();

-- RLS: ai đã đăng nhập đều ĐỌC được; không ai ghi được qua API.
-- (Việc thêm/sửa thành ngữ làm trong Dashboard hoặc bằng service_role phía server,
--  vì service_role bỏ qua RLS.)
alter table public.idioms enable row level security;

create policy "idioms: người dùng đăng nhập được đọc"
  on public.idioms
  for select
  to authenticated
  using (true);

-- Muốn khách chưa đăng nhập cũng đọc được, đổi "to authenticated" thành "to anon, authenticated".


-- ---------------------------------------------------------------------
-- 2. BẢNG saved_idioms: thành ngữ mỗi người dùng ĐÃ LƯU
-- ---------------------------------------------------------------------
create table if not exists public.saved_idioms (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  idiom_id    uuid not null
              references public.idioms (id) on delete cascade,
  note        text,                                   -- ghi chú cá nhân
  mastery     smallint not null default 0
              check (mastery between 0 and 5),        -- mức độ thuộc: 0 (mới) → 5 (thuộc)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, idiom_id)                          -- mỗi người chỉ lưu 1 thành ngữ 1 lần
);

create index if not exists saved_idioms_user_idx  on public.saved_idioms (user_id);
create index if not exists saved_idioms_idiom_idx on public.saved_idioms (idiom_id);

create trigger saved_idioms_set_updated_at
  before update on public.saved_idioms
  for each row execute function public.set_updated_at();

alter table public.saved_idioms enable row level security;

create policy "saved_idioms: xem của mình"
  on public.saved_idioms
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_idioms: thêm của mình"
  on public.saved_idioms
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saved_idioms: sửa của mình"
  on public.saved_idioms
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "saved_idioms: xóa của mình"
  on public.saved_idioms
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);


-- ---------------------------------------------------------------------
-- 3. BẢNG chat_logs: lịch sử trò chuyện của từng người dùng
-- ---------------------------------------------------------------------
create table if not exists public.chat_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  session_id  uuid not null default gen_random_uuid(),  -- gom các tin nhắn cùng 1 cuộc trò chuyện
  idiom_id    uuid references public.idioms (id) on delete set null, -- thành ngữ đang hỏi (nếu có)
  role        text not null check (role in ('user', 'assistant', 'system')),
  content     text not null,
  created_at  timestamptz not null default now()
);

create index if not exists chat_logs_user_session_idx
  on public.chat_logs (user_id, session_id, created_at);
create index if not exists chat_logs_idiom_idx on public.chat_logs (idiom_id);

alter table public.chat_logs enable row level security;

create policy "chat_logs: xem của mình"
  on public.chat_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "chat_logs: thêm của mình"
  on public.chat_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "chat_logs: xóa của mình"
  on public.chat_logs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Không tạo policy UPDATE cho chat_logs: lịch sử chat chỉ ghi thêm, không sửa.