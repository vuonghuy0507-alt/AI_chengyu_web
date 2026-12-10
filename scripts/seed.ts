import 'dotenv/config'; // Tự động nạp biến môi trường (mặc định đọc file .env)
import { config } from 'dotenv';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'csv-parse/sync';
import { createClient } from '@supabase/supabase-js';

/**
 * scripts/seed.ts
 * Đọc data/idioms.csv và upsert vào bảng public.idioms trên Supabase.
 *
 * Cài đặt:
 *   npm install @supabase/supabase-js csv-parse dotenv
 *   npm install -D typescript tsx @types/node
 *
 * Chạy:
 *   npx tsx scripts/seed.ts
 */

// ---------------------------------------------------------------------
// 1. CẤU HÌNH
// ---------------------------------------------------------------------

// Nạp thêm file .env.local (dotenv/config ở trên chỉ đọc file .env mặc định).
config({ path: resolve(process.cwd(), '.env.local') });

const TABLE = 'idioms';
const CONFLICT_COLUMN = 'hanzi'; // Cột dùng để nhận biết bản ghi đã tồn tại (UNIQUE)
const BATCH_SIZE = 100; // Số dòng mỗi lần upsert
const CSV_PATH = resolve(process.cwd(), 'data/idioms.csv');

// Danh sách cột của bảng (đều kiểu TEXT), đúng thứ tự trong CSV.
const COLUMNS = [
  'hanzi',
  'pinyin',
  'hsk_level',
  'meaning_cn',
  'meaning_vi',
  'char_breakdown',
  'example_hanzi',
  'example_vi',
  'origin',
  'synonyms',
  'antonyms',
  'confusables',
] as const;

type Column = (typeof COLUMNS)[number];
type IdiomRow = Record<Column, string | null>;

// Các cột bắt buộc phải có giá trị.
const REQUIRED_COLUMNS: Column[] = ['hanzi', 'pinyin', 'meaning_vi'];

// ---------------------------------------------------------------------
// 2. ĐỌC BIẾN MÔI TRƯỜNG
// ---------------------------------------------------------------------

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const missingEnv: string[] = [];
if (!supabaseUrl) missingEnv.push('SUPABASE_URL');
if (!serviceRoleKey) missingEnv.push('SUPABASE_SERVICE_ROLE_KEY');

if (missingEnv.length > 0 || !supabaseUrl || !serviceRoleKey) {
  console.error(
    `❌ Thiếu biến môi trường: ${missingEnv.join(', ')}.\n` +
      '   Hãy khai báo trong file .env.local ở thư mục gốc dự án, ví dụ:\n' +
      '   SUPABASE_URL=https://<project-ref>.supabase.co\n' +
      '   SUPABASE_SERVICE_ROLE_KEY=<service role key>'
  );
  process.exit(1);
}

// Dùng service_role để bỏ qua RLS khi ghi dữ liệu.
// CHỈ chạy script này ở máy local hoặc server, không đưa khóa này vào code phía client.
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------------------------------------------------------------------
// 3. ĐỌC VÀ KIỂM TRA FILE CSV
// ---------------------------------------------------------------------

function readCsv(): Record<string, string>[] {
  if (!existsSync(CSV_PATH)) {
    throw new Error(`Không tìm thấy file CSV tại: ${CSV_PATH}`);
  }

  const raw = readFileSync(CSV_PATH, 'utf8');

  const records = parse(raw, {
    columns: true, // Dòng đầu tiên là tiêu đề
    bom: true, // Bỏ ký tự BOM nếu file lưu từ Excel
    skip_empty_lines: true,
    trim: true, // Cắt khoảng trắng thừa ở đầu/cuối mỗi ô
  }) as Record<string, string>[];

  if (records.length === 0) {
    throw new Error('File CSV không có dòng dữ liệu nào.');
  }

  // Kiểm tra hàng tiêu đề có đủ các cột cần thiết không.
  const header = Object.keys(records[0]);
  const missingColumns = COLUMNS.filter((c) => !header.includes(c));
  if (missingColumns.length > 0) {
    throw new Error(
      `CSV thiếu cột: ${missingColumns.join(', ')}.\n` +
        `Tiêu đề hiện có: ${header.join(', ')}`
    );
  }

  return records;
}

// ---------------------------------------------------------------------
// 4. CHUẨN HÓA TỪNG DÒNG VÀ KIỂM TRA CỘT BẮT BUỘC
// ---------------------------------------------------------------------

function toRow(record: Record<string, string>, index: number): IdiomRow {
  const row = {} as IdiomRow;

  for (const col of COLUMNS) {
    const value = (record[col] ?? '').trim();
    row[col] = value === '' ? null : value; // Ô trống -> NULL (ví dụ hsk_level để trống)
  }

  // Kiểm tra các cột bắt buộc (index + 1 = số thứ tự dòng dữ liệu, không tính tiêu đề).
  for (const col of REQUIRED_COLUMNS) {
    if (!row[col]) {
      throw new Error(`Dòng dữ liệu thứ ${index + 1}: cột "${col}" không được để trống.`);
    }
  }

  return row;
}

// ---------------------------------------------------------------------
// 5. CHẠY CHÍNH: ĐỌC -> LOẠI TRÙNG -> UPSERT THEO LÔ
// ---------------------------------------------------------------------

async function main() {
  // Bước 1: đọc CSV
  const records = readCsv();
  console.log(`📄 Đã đọc ${records.length} dòng từ ${CSV_PATH}`);

  // Bước 2: chuẩn hóa và loại trùng.
  // Nếu một lô có 2 dòng cùng khóa, Postgres sẽ báo lỗi khi upsert,
  // nên ta gom theo hanzi: dòng sau ghi đè dòng trước (giữ dòng cuối cùng).
  const unique = new Map<string, IdiomRow>();
  records.forEach((record, index) => {
    const row = toRow(record, index);
    const key = row[CONFLICT_COLUMN] as string;

    if (unique.has(key)) {
      console.warn(
        `⚠️  Thành ngữ "${key}" bị trùng trong CSV (dòng dữ liệu thứ ${index + 1}). Giữ lại dòng cuối cùng.`
      );
    }
    unique.set(key, row);
  });

  const rows = [...unique.values()];
  const duplicates = records.length - rows.length;
  if (duplicates > 0) {
    console.warn(`⚠️  Đã loại ${duplicates} dòng trùng lặp.`);
  }

  // Bước 3: upsert theo từng lô 100 dòng
  let upserted = 0;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);

    // Trùng hanzi thì cập nhật, chưa có thì thêm mới.
    // .select() để Supabase trả về các dòng đã ghi, giúp đếm chính xác số dòng thành công.
    const { data, error } = await supabase
      .from(TABLE)
      .upsert(batch, { onConflict: CONFLICT_COLUMN })
      .select(CONFLICT_COLUMN);

    if (error) {
      console.error(
        `❌ Lỗi upsert ở lô bắt đầu từ dòng ${i + 1}: ${error.message}\n` +
          `   Đã upsert thành công trước đó: ${upserted}/${rows.length} dòng.`
      );
      process.exit(1);
    }

    upserted += data?.length ?? 0;
    console.log(`✅ Đã upsert ${upserted}/${rows.length} dòng`);
  }

  // Bước 4: tổng kết
  console.log('------------------------------------');
  console.log(`Số dòng đã đọc từ CSV   : ${records.length}`);
  console.log(`Số dòng sau khi loại trùng: ${rows.length}`);
  console.log(`Số dòng upsert thành công: ${upserted}`);
}

main().catch((err) => {
  console.error('❌ Lỗi:', err instanceof Error ? err.message : err);
  process.exit(1);
});