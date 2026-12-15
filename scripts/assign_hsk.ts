// scripts/assign_hsk.ts
import 'dotenv/config';
import hsk30 from '@leonsilicon/hsk3.0';
import { createClient } from '@supabase/supabase-js';

// ======================= CẤU HÌNH =======================
const BATCH_SIZE = 100; // Số dòng cập nhật mỗi lô
const PAGE_SIZE = 1000; // Supabase giới hạn mặc định 1000 dòng/lần đọc

// Chỉ giữ các mục thuộc danh sách "chengyu" (thành ngữ) chính thức của HSK 3.0.
// - true : loại bỏ cụm 4 chữ không phải thành ngữ (vd: 公共汽车, 电子邮件)
// - false: giữ mọi từ có đúng 4 chữ Hán
const ONLY_CHENGYU = false;

// Đúng 4 ký tự và toàn bộ là chữ Hán (loại các mục như "…分之…")
const FOUR_HAN_CHARS = /^\p{Script=Han}{4}$/u;

// Danh sách từ vựng theo level, xếp từ thấp lên cao.
// Nếu một từ xuất hiện ở nhiều level thì giữ level thấp nhất (xuất hiện trước).
const WORD_LISTS: Array<[string, Array<string | string[]>]> = [
  ['HSK 1', hsk30.wordsLevel1],
  ['HSK 2', hsk30.wordsLevel2],
  ['HSK 3', hsk30.wordsLevel3],
  ['HSK 4', hsk30.wordsLevel4],
  ['HSK 5', hsk30.wordsLevel5],
  ['HSK 6', hsk30.wordsLevel6],
  ['HSK 7-9', hsk30.wordsLevel7to9], // HSK 3.0 gộp cấp 7, 8, 9
];

// ======================= KẾT NỐI SUPABASE =======================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Thiếu SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong file env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ======================= DỰNG MAP HANZI -> LEVEL =======================

/**
 * Mỗi mục trong package có thể là:
 *  - chuỗi thường:            "一举一动"
 *  - mảng các dạng chấp nhận: ["差点儿", "差一点儿"]
 *  - chuỗi có dấu "|":        "爸爸|爸" (dạng đầy đủ | dạng rút gọn)
 * Hàm này tách tất cả về danh sách các chuỗi đơn.
 */
function expandEntry(entry: string | string[]): string[] {
  const forms = Array.isArray(entry) ? entry : [entry];
  return forms.flatMap((f) => f.split('|')).map((f) => f.trim());
}

/** Dựng Map hanzi -> hsk_level từ package, chỉ giữ từ 4 chữ Hán. */
function buildHskMap(): Map<string, string> {
  const chengyuSet = new Set(hsk30.chengyu);
  const map = new Map<string, string>();
  let total = 0;

  for (const [level, list] of WORD_LISTS) {
    for (const entry of list) {
      for (const word of expandEntry(entry)) {
        total++;
        if (!FOUR_HAN_CHARS.test(word)) continue;          // Lọc đúng 4 chữ Hán
        if (ONLY_CHENGYU && !chengyuSet.has(word)) continue; // Tuỳ chọn: chỉ lấy thành ngữ
        if (!map.has(word)) map.set(word, level);          // Giữ level thấp nhất
      }
    }
  }

  console.log(`📚 Duyệt ${total} mục từ vựng HSK 3.0, giữ lại ${map.size} từ 4 chữ Hán.`);
  return map;
}

/** Chia mảng thành các lô nhỏ. */
function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ======================= ĐỌC DỮ LIỆU TỪ SUPABASE =======================

interface IdiomRow {
  id: string | number;
  hanzi: string;
}

/** Lấy toàn bộ các dòng có hsk_level = NULL (phân trang để vượt giới hạn 1000 dòng). */
async function fetchIdiomsWithoutLevel(): Promise<IdiomRow[]> {
  const all: IdiomRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi')
      .is('hsk_level', null)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(`Lỗi khi đọc bảng idioms: ${error.message}`);
    if (!data || data.length === 0) break;

    all.push(...(data as IdiomRow[]));
    from += PAGE_SIZE;
    if (data.length < PAGE_SIZE) break;
  }
  return all;
}

// ======================= HÀM CHÍNH =======================
async function main() {
  console.log('🚀 Bắt đầu gán nhãn HSK 3.0 cho bảng idioms...');

  // 1. Dựng Map hanzi -> hsk_level
  const hskMap = buildHskMap();

  // 2. Lấy các dòng chưa có hsk_level
  const rows = await fetchIdiomsWithoutLevel();
  console.log(`📥 Có ${rows.length} dòng chưa có hsk_level.`);

  // 3. Tra cứu và gom các id theo từng level
  const idsByLevel = new Map<string, Array<string | number>>();
  let matched = 0;
  for (const row of rows) {
    const level = hskMap.get(row.hanzi?.trim());
    if (!level) continue; // Không thuộc HSK 3.0 -> giữ NULL
    matched++;
    if (!idsByLevel.has(level)) idsByLevel.set(level, []);
    idsByLevel.get(level)!.push(row.id);
  }
  console.log(`🔎 Khớp được ${matched}/${rows.length} dòng. Các dòng còn lại giữ nguyên NULL.`);

  // 4. Cập nhật theo lô 100 dòng, mỗi level một lượt
  let updated = 0;
  let failed = 0;

  for (const [level, ids] of idsByLevel) {
    for (const batchIds of chunk(ids, BATCH_SIZE)) {
      const { error } = await supabase
        .from('idioms')
        .update({ hsk_level: level })
        .in('id', batchIds)
        .is('hsk_level', null); // Chốt chặn: không ghi đè dòng đã có nhãn

      if (error) {
        failed += batchIds.length;
        console.error(`❌ Lỗi cập nhật lô ${level} (${batchIds.length} dòng): ${error.message}`);
      } else {
        updated += batchIds.length;
        console.log(`✅ [${level}] Tiến độ: ${updated}/${matched} dòng`);
      }
    }
  }

  console.log('🎉 Hoàn tất!');
  console.log(`📊 Đã gán nhãn: ${updated} | Lỗi: ${failed} | Không thuộc HSK 3.0: ${rows.length - matched}`);
}

main().catch((err) => {
  console.error('💥 Lỗi không mong muốn:', err instanceof Error ? err.message : err);
  process.exit(1);
});