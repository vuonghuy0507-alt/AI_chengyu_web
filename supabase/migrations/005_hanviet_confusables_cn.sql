-- 005: thêm 2 cột "tự enrich" cho bảng idioms (không đụng tới dữ liệu 14 cột gốc)
--  - hanviet        : âm Hán Việt của cả thành ngữ (vd. "họa xà thiêm túc"), tính 1 lần rồi lưu
--  - confusables_cn : bản tiếng Trung của mục 注意 / Lưu ý (dịch từ cột confusables tiếng Việt)
-- Quy ước: NULL = chưa có, sẽ được bổ sung khi có người tra; '' = đã xét, không có nội dung.
alter table public.idioms add column if not exists hanviet text;
alter table public.idioms add column if not exists confusables_cn text;
