import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  console.log('🚀 Bắt đầu đồng bộ cột origin từ chinese-xinhua...');

  // 1. Đọc file big_idioms.json gốc của Xinhua
  const filePath = path.join(process.cwd(), 'data', 'big_idioms.json');
  const rawData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

  // Tạo Map: word (hanzi) -> derivation (origin)
  const xinhuaMap = new Map<string, string | null>();
  for (const item of rawData) {
    if (!item.word) continue;
    const deriv = item.derivation?.trim();
    // Nếu derivation là "无" hoặc rỗng thì để null
    const cleanOrigin = (!deriv || deriv === '无') ? null : deriv;
    xinhuaMap.set(item.word, cleanOrigin);
  }
  console.log(`📚 Đã đọc ${xinhuaMap.size} thành ngữ từ Xinhua.`);

  // 2. Lấy toàn bộ hanzi + origin hiện tại trong Supabase (phân trang 1000 dòng)
  let from = 0;
  const pageSize = 1000;
  let updatedCount = 0;
  let checkedCount = 0;

  while (true) {
    const { data, error } = await supabase
      .from('idioms')
      .select('id, hanzi, origin')
      .range(from, from + pageSize - 1);

    if (error) throw new Error(`Lỗi đọc Supabase: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const row of data) {
      checkedCount++;
      // Chỉ xử lý những câu có trong file Xinhua
      if (!xinhuaMap.has(row.hanzi)) continue;

      const newOrigin = xinhuaMap.get(row.hanzi) ?? null;

      // Nếu origin khác với Xinhua thì mới update (tiết kiệm request)
      if (row.origin !== newOrigin) {
        const { error: updateError } = await supabase
          .from('idioms')
          .update({ origin: newOrigin })
          .eq('id', row.id);

        if (updateError) {
          console.error(`❌ Lỗi update ${row.hanzi}: ${updateError.message}`);
        } else {
          updatedCount++;
          if (updatedCount <= 20) {
            console.log(`✅ Đã đồng bộ origin cho: ${row.hanzi}`);
          }
        }
      }
    }

    from += pageSize;
  }

  console.log(`\n🎉 Hoàn tất! Đã kiểm tra ${checkedCount} câu, cập nhật lại origin cho ${updatedCount} câu.`);
}

main().catch((err) => {
  console.error('💥 Lỗi:', err);
  process.exit(1);
});