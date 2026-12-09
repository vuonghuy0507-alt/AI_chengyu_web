/**
 * scripts/seed.ts
 * Đọc data/idioms.csv và upsert vào bảng public.idioms trên Supabase.
 *
 * Chạy:  npx tsx --env-file=.env.local scripts/seed.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------
// BƯỚC 1: CẤU HÌNH - ĐỐI CHIẾU PHẦN NÀY VỚI FILE SQL CỦA BẠN
// ---------------------------------------------------------------------
const TABLE = "idioms";

// Cột dùng để nhận biết "đã tồn tại" khi upsert.
// Giả định: bảng có ràng buộc UNIQUE trên cột này (trong SQL trước: hanzi text not null unique).
const CONFLICT_COLUMN = "hanzi";

// Ánh xạ: tên cột trong CSV  ->  tên cột trong bảng Supabase.
// Đây là GIẢ ĐỊNH dựa trên SQL đã viết ở lượt đầu. Nếu bảng của bạn khác, chỉ sửa vế phải.
const COLUMN_MAP = {
  word: "hanzi",
  pinyin: "pinyin",
  explanation: "meaning_vi",
  derivation: "origin_story",
  example: "example_vi",
} as const;

// Các cột bắt buộc phải có giá trị (khớp "not null" trong SQL).
const REQUIRED_CSV_COLUMNS = ["word", "pinyin", "explanation"] as const;

const CSV_PATH = resolve(process.cwd(), "data/idioms.csv");
const BATCH_SIZE = 100;

// ---------------------------------------------------------------------
// BƯỚC 2: ĐỌC BIẾN MÔI TRƯỜNG (không ghi khóa vào mã)
// ---------------------------------------------------------------------
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Thiếu biến môi trường SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY. " +
      "Hãy đặt chúng trong .env.local (xem hướng dẫn)."
  );
  process.exit(1);
}

// Dùng service_role vì bảng idioms chỉ cho đọc qua RLS; service_role bỏ qua RLS để ghi.
// Chỉ chạy script này trên máy bạn / server, tuyệt đối không đưa khóa này vào code chạy ở trình duyệt.
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------------------------------------------------------------------
// BƯỚC 3: ĐỌC VÀ KIỂM TRA FILE CSV
// ---------------------------------------------------------------------
type CsvKey = keyof typeof COLUMN_MAP;
type CsvRow = Record<CsvKey, string>;

function readCsv(): CsvRow[] {
  const raw = readFileSync(CSV_PATH, "utf8");
  const rows = parse(raw, {
    columns: true, // dòng đầu là tiêu đề
    bom: true, // bỏ ký tự BOM nếu file lưu từ Excel
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  // Kiểm tra tiêu đề có đủ các cột mong đợi không.
  const header = Object.keys(rows[0] ?? {});
  const missing = (Object.keys(COLUMN_MAP) as CsvKey[]).filter(
    (c) => !header.includes(c)
  );
  if (missing.length > 0) {
    throw new Error(`CSV thiếu cột: ${missing.join(", ")}. Tiêu đề hiện có: ${header.join(", ")}`);
  }
  return rows as CsvRow[];
}

// ---------------------------------------------------------------------
// BƯỚC 4: CHUYỂN DÒNG CSV -> ĐỐI TƯỢNG GHI VÀO BẢNG
// ---------------------------------------------------------------------
function toRecord(row: CsvRow, lineNo: number): Record<string, string | null> {
  for (const col of REQUIRED_CSV_COLUMNS) {
    if (!row[col]) {
      throw new Error(`Dòng dữ liệu thứ ${lineNo}: cột "${col}" đang trống.`);
    }
  }
  const record: Record<string, string | null> = {};
  for (const [csvKey, dbKey] of Object.entries(COLUMN_MAP)) {
    const value = row[csvKey as CsvKey];
    record[dbKey] = value === "" ? null : value; // ô trống -> NULL
  }
  return record;
}

// ---------------------------------------------------------------------
// BƯỚC 5: UPSERT THEO LÔ
// ---------------------------------------------------------------------
async function main() {
  const rows = readCsv();
  console.log(`Đã đọc ${rows.length} dòng từ ${CSV_PATH}`);

  // Loại trùng theo cột khóa: nếu 1 lô chứa 2 dòng cùng khóa, Postgres sẽ báo lỗi.
  const byKey = new Map<string, Record<string, string | null>>();
  rows.forEach((row, i) => {
    const record = toRecord(row, i + 1);
    const key = record[CONFLICT_COLUMN] as string;
    if (byKey.has(key)) {
      console.warn(`Cảnh báo: "${key}" bị trùng trong CSV, giữ dòng cuối.`);
    }
    byKey.set(key, record);
  });
  const records = [...byKey.values()];

  let done = 0;
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from(TABLE)
      .upsert(batch, { onConflict: CONFLICT_COLUMN });

    if (error) {
      console.error(`Lỗi ở lô bắt đầu từ dòng ${i + 1}:`, error.message);
      process.exit(1);
    }
    done += batch.length;
    console.log(`Đã upsert ${done}/${records.length}`);
  }

  console.log("Hoàn tất.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});