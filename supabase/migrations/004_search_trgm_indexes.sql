-- =====================================================================
-- 004 — Chỉ mục trigram để tìm kiếm ilike '%...%' nhanh (khắc phục lỗi
-- "canceling statement due to statement timeout" ở /api/search).
-- Chỉ THÊM chỉ mục, KHÔNG thay đổi nội dung 14 cột dữ liệu. An toàn khi chạy lại.
-- =====================================================================
create extension if not exists pg_trgm;
create index if not exists idioms_meaning_vi_trgm on public.idioms using gin (meaning_vi gin_trgm_ops);
create index if not exists idioms_meaning_cn_trgm on public.idioms using gin (meaning_cn gin_trgm_ops);
create index if not exists idioms_pinyin_trgm     on public.idioms using gin (pinyin gin_trgm_ops);
analyze public.idioms;
